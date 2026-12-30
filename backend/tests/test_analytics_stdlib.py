"""Stdlib-only tests for server-side public club analytics endpoints."""

from __future__ import annotations

import ast
import sys
import types
import unittest
from pathlib import Path
from unittest import mock
import uuid

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


def _ensure_django_db_stub() -> types.ModuleType:
    django_mod = sys.modules.get("django")
    if django_mod is None:
        django_mod = types.ModuleType("django")
        sys.modules["django"] = django_mod

    db_mod = sys.modules.get("django.db")
    if db_mod is None:
        db_mod = types.ModuleType("django.db")
        db_mod.DatabaseError = Exception
        db_mod.connection = types.SimpleNamespace(cursor=lambda: None)
        sys.modules["django.db"] = db_mod
        django_mod.db = db_mod
    return db_mod


_ensure_django_db_stub()

from apps.accounts.rate_limit import AUTH_RATE_LIMITS  # noqa: E402
from apps.core import analytics_services  # noqa: E402
from apps.core.catalog import InvalidIdentifier  # noqa: E402


class FakeCursor:
    def __init__(self, *, fetchone_value=None, fetchall_value=None) -> None:
        self.executed: list[tuple[str, tuple[object, ...]]] = []
        self._fetchone_value = fetchone_value
        self._fetchall_value = fetchall_value if fetchall_value is not None else []

    def __enter__(self) -> "FakeCursor":
        return self

    def __exit__(self, *_args: object) -> bool:
        return False

    def execute(self, sql: str, params: tuple[object, ...] = ()) -> None:
        self.executed.append((sql, tuple(params)))

    def fetchone(self):
        return self._fetchone_value

    def fetchall(self):
        return list(self._fetchall_value)


class AnalyticsServiceTests(unittest.TestCase):
    def test_record_club_view_by_uuid_updates_published_club_and_tehran_daily_metrics(self) -> None:
        club_uuid = uuid.uuid4()
        cursor = FakeCursor(fetchone_value=(club_uuid,))
        with mock.patch.object(analytics_services.connection, "cursor", return_value=cursor):
            matched = analytics_services.record_club_metric(str(club_uuid), "view")

        self.assertTrue(matched)
        self.assertEqual(len(cursor.executed), 1)
        sql, params = cursor.executed[0]
        self.assertIn("SET views_count = c.views_count + 1", sql)
        self.assertIn("c.status = 'published' AND c.deleted_at IS NULL", sql)
        self.assertIn("INSERT INTO club_daily_metrics", sql)
        self.assertIn("AT TIME ZONE 'Asia/Tehran'", sql)
        self.assertIn("ON CONFLICT (club_id, metric_date)", sql)
        self.assertNotIn("SELECT *", sql)
        self.assertEqual(params, (club_uuid,))

    def test_record_phone_click_by_slug_or_legacy_key_returns_false_when_missing(self) -> None:
        cursor = FakeCursor(fetchone_value=None)
        with mock.patch.object(analytics_services.connection, "cursor", return_value=cursor):
            matched = analytics_services.record_club_metric("club-1", "phone_click")

        self.assertFalse(matched)
        sql, params = cursor.executed[0]
        self.assertIn("SET phone_clicks = c.phone_clicks + 1", sql)
        self.assertIn("(c.legacy_key = %s OR c.slug = %s)", sql)
        self.assertEqual(params, ("club-1", "club-1"))

    def test_rejects_invalid_and_oversized_identifiers(self) -> None:
        for bad in ("", "   ", 123, "a" * 201):
            with self.assertRaises(InvalidIdentifier):
                analytics_services.normalize_club_identifier(bad)

        with self.assertRaises(ValueError):
            analytics_services.record_club_metric("club-1", "views_count; DROP TABLE clubs")

    def test_search_impressions_deduplicates_handles_mixed_ids_and_caps_batch(self) -> None:
        club_uuid = uuid.uuid4()
        cursor = FakeCursor(fetchall_value=[(club_uuid,), (uuid.uuid4(),)])
        with mock.patch.object(analytics_services.connection, "cursor", return_value=cursor):
            count = analytics_services.record_search_impressions(
                [str(club_uuid), "club-1", "club-1", "  club-2  "]
            )

        self.assertEqual(count, 2)
        sql, params = cursor.executed[0]
        self.assertIn("SET search_impressions = c.search_impressions + 1", sql)
        self.assertIn("c.id = ANY(%s)", sql)
        self.assertIn("(c.legacy_key = ANY(%s) OR c.slug = ANY(%s))", sql)
        self.assertIn("c.status = 'published' AND c.deleted_at IS NULL", sql)
        self.assertIn("AT TIME ZONE 'Asia/Tehran'", sql)
        self.assertEqual(params, ([club_uuid], ["club-1", "club-2"], ["club-1", "club-2"]))

        empty_cursor = FakeCursor()
        with mock.patch.object(analytics_services.connection, "cursor", return_value=empty_cursor):
            self.assertEqual(analytics_services.record_search_impressions([]), 0)
        self.assertEqual(empty_cursor.executed, [])

        with self.assertRaises(InvalidIdentifier):
            analytics_services.normalize_impression_identifiers("club-1")

        too_many = [f"club-{i}" for i in range(analytics_services.MAX_IMPRESSION_BATCH + 1)]
        with self.assertRaises(InvalidIdentifier):
            analytics_services.normalize_impression_identifiers(too_many)


class AnalyticsRoutingAndSecurityTests(unittest.TestCase):
    def test_rate_limit_rule_and_routes_are_wired(self) -> None:
        self.assertIn("club_metric", AUTH_RATE_LIMITS)

        urls_src = (BACKEND_DIR / "apps" / "core" / "analytics_urls.py").read_text(encoding="utf-8")
        tree = ast.parse(urls_src)
        routes = [
            str(node.args[0].value)
            for node in ast.walk(tree)
            if isinstance(node, ast.Call)
            and isinstance(node.func, ast.Name)
            and node.func.id == "path"
            and node.args
            and isinstance(node.args[0], ast.Constant)
        ]
        self.assertEqual(
            routes,
            [
                "clubs/<str:identifier>/view/",
                "clubs/<str:identifier>/phone-click/",
                "search-impressions/",
            ],
        )

    def test_views_are_post_only_allow_any_and_rate_limited(self) -> None:
        views_src = (BACKEND_DIR / "apps" / "core" / "analytics_views.py").read_text(encoding="utf-8")
        self.assertIn('action="club_metric"', views_src)
        self.assertIn("HTTP_429_TOO_MANY_REQUESTS", views_src)
        self.assertIn('response["Retry-After"]', views_src)

        tree = ast.parse(views_src)
        target_views = {
            "analytics_club_view",
            "analytics_club_phone_click",
            "analytics_search_impressions",
        }
        seen: set[str] = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.FunctionDef) and node.name in target_views:
                seen.add(node.name)
                decorator_dump = ast.dump(ast.Module(body=node.decorator_list, type_ignores=[]))
                self.assertIn("api_view", decorator_dump)
                self.assertIn("'POST'", decorator_dump)
                self.assertIn("AllowAny", decorator_dump)
        self.assertEqual(seen, target_views)


if __name__ == "__main__":
    unittest.main()
