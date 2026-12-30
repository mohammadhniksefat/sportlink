"""Server-side analytics counters for published public clubs.

Updates both aggregate columns on ``clubs`` and daily rollups in
``club_daily_metrics`` using Asia/Tehran dates. All queries are parameterized,
column names come strictly from an internal allowlist, and only published,
non-deleted clubs are updated.
"""

from __future__ import annotations

from typing import Any
import uuid

from django.db import connection

from apps.core.catalog import (
    InvalidIdentifier,
    MAX_IDENTIFIER_LENGTH,
    _parse_uuid_identifier,
)

METRIC_COLUMN_MAP: dict[str, str] = {
    "view": "views_count",
    "phone_click": "phone_clicks",
    "search_impression": "search_impressions",
}
MAX_IMPRESSION_BATCH = 50
TEHRAN_TODAY_SQL = "(NOW() AT TIME ZONE 'Asia/Tehran')::date"


def normalize_club_identifier(raw: object) -> str:
    """Validate and trim a single club identifier (UUID, legacy_key, or slug)."""
    if not isinstance(raw, str):
        raise InvalidIdentifier("identifier", "identifier must be a string")
    clean = raw.strip()
    if not clean:
        raise InvalidIdentifier("identifier", "identifier is required")
    if len(clean) > MAX_IDENTIFIER_LENGTH:
        raise InvalidIdentifier(
            "identifier",
            f"must be at most {MAX_IDENTIFIER_LENGTH} characters",
        )
    return clean


def normalize_impression_identifiers(raw_list: object) -> list[str]:
    """Validate, deduplicate, and bound a batch of club identifiers."""
    if not isinstance(raw_list, (list, tuple)):
        raise InvalidIdentifier("club_ids", "club_ids must be a list of identifiers")

    seen: set[str] = set()
    result: list[str] = []
    for item in raw_list:
        clean = normalize_club_identifier(item)
        if clean in seen:
            continue
        seen.add(clean)
        result.append(clean)
        if len(result) > MAX_IMPRESSION_BATCH:
            raise InvalidIdentifier(
                "club_ids",
                f"must contain at most {MAX_IMPRESSION_BATCH} unique identifiers",
            )
    return result


def _resolve_metric_column(metric: str) -> str:
    column = METRIC_COLUMN_MAP.get(metric)
    if column is None:
        raise ValueError(f"Unsupported metric: {metric!r}")
    return column


def _build_single_match_clause(identifier: str) -> tuple[str, tuple[Any, ...]]:
    parsed_uuid = _parse_uuid_identifier(identifier)
    if parsed_uuid is not None:
        return "c.id = %s", (parsed_uuid,)
    return "(c.legacy_key = %s OR c.slug = %s)", (identifier, identifier)


def _build_single_metric_sql(column: str, match_clause: str) -> str:
    return (
        "WITH updated AS ("
        f"UPDATE clubs c SET {column} = c.{column} + 1 "
        f"WHERE c.status = 'published' AND c.deleted_at IS NULL AND {match_clause} "
        "RETURNING c.id"
        ") "
        f"INSERT INTO club_daily_metrics (club_id, metric_date, {column}) "
        f"SELECT u.id, {TEHRAN_TODAY_SQL}, 1 FROM updated u "
        "ON CONFLICT (club_id, metric_date) "
        f"DO UPDATE SET {column} = club_daily_metrics.{column} + 1, updated_at = NOW() "
        "RETURNING club_id"
    )


def _build_batch_match_clause(identifiers: list[str]) -> tuple[str, tuple[Any, ...]]:
    uuid_ids: list[uuid.UUID] = []
    text_ids: list[str] = []
    for item in identifiers:
        parsed_uuid = _parse_uuid_identifier(item)
        if parsed_uuid is not None:
            uuid_ids.append(parsed_uuid)
        else:
            text_ids.append(item)

    clauses: list[str] = []
    params: list[Any] = []
    if uuid_ids:
        clauses.append("c.id = ANY(%s)")
        params.append(uuid_ids)
    if text_ids:
        clauses.append("(c.legacy_key = ANY(%s) OR c.slug = ANY(%s))")
        params.extend([text_ids, text_ids])

    if not clauses:
        raise InvalidIdentifier("club_ids", "at least one valid identifier is required")

    return f"({' OR '.join(clauses)})", tuple(params)


def _build_batch_impression_sql(match_clause: str) -> str:
    return (
        "WITH updated AS ("
        "UPDATE clubs c SET search_impressions = c.search_impressions + 1 "
        f"WHERE c.status = 'published' AND c.deleted_at IS NULL AND {match_clause} "
        "RETURNING c.id"
        ") "
        "INSERT INTO club_daily_metrics (club_id, metric_date, search_impressions) "
        f"SELECT u.id, {TEHRAN_TODAY_SQL}, 1 FROM updated u "
        "ON CONFLICT (club_id, metric_date) "
        "DO UPDATE SET "
        "search_impressions = club_daily_metrics.search_impressions + 1, "
        "updated_at = NOW() "
        "RETURNING club_id"
    )


def record_club_metric(identifier: str, metric: str) -> bool:
    """Increment one aggregate + daily metric counter for a published club.

    Returns ``True`` if a published, non-deleted club matched, else ``False``.
    """
    column = _resolve_metric_column(metric)
    clean_id = normalize_club_identifier(identifier)
    match_clause, params = _build_single_match_clause(clean_id)
    sql = _build_single_metric_sql(column, match_clause)

    with connection.cursor() as cursor:
        cursor.execute(sql, params)
        return cursor.fetchone() is not None


def record_search_impressions(raw_identifiers: object) -> int:
    """Increment ``search_impressions`` for matching published clubs in one query.

    Returns the number of published, non-deleted clubs updated.
    """
    identifiers = normalize_impression_identifiers(raw_identifiers)
    if not identifiers:
        return 0

    match_clause, params = _build_batch_match_clause(identifiers)
    sql = _build_batch_impression_sql(match_clause)

    with connection.cursor() as cursor:
        cursor.execute(sql, params)
        rows = cursor.fetchall()
        return len(rows)
