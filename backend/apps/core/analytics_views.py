"""Public rate-limited analytics endpoints for club views, phone clicks, and search impressions."""

from __future__ import annotations

from django.db import DatabaseError
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response

from apps.accounts.permissions import get_client_ip
from apps.accounts.rate_limit import enforce_auth_rate_limit
from apps.core.analytics_services import (
    normalize_club_identifier,
    record_club_metric,
    record_search_impressions,
)
from apps.core.catalog import InvalidIdentifier


def _rate_limited_response(retry_after_seconds: int, *, unavailable: bool = False) -> Response:
    wait = max(1, int(retry_after_seconds))
    if unavailable:
        response = Response(
            {
                "detail": "سرویس کنترل درخواست‌ها موقتاً در دسترس نیست. لطفاً کمی بعد دوباره تلاش کنید.",
                "code": "rate_limit_unavailable",
                "retry_after_seconds": wait,
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
        response["Retry-After"] = str(wait)
        return response

    response = Response(
        {
            "detail": f"تعداد درخواست‌ها بیش از حد مجاز است. لطفاً {wait} ثانیه دیگر دوباره تلاش کنید.",
            "code": "rate_limited",
            "retry_after_seconds": wait,
        },
        status=status.HTTP_429_TOO_MANY_REQUESTS,
    )
    response["Retry-After"] = str(wait)
    return response


def _record_single_metric(request: Request, identifier: str, metric: str) -> Response:
    try:
        clean_id = normalize_club_identifier(identifier)
    except InvalidIdentifier as exc:
        return Response(
            {
                "detail": exc.message,
                "code": "invalid_identifier",
                "parameter": exc.parameter,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    client_ip = get_client_ip(request)
    limit = enforce_auth_rate_limit(
        action="club_metric",
        ip_address=client_ip,
        subject=f"{client_ip or 'unknown'}:{clean_id.lower()}",
    )
    if not limit.allowed:
        return _rate_limited_response(limit.retry_after_seconds, unavailable=limit.unavailable)

    try:
        matched = record_club_metric(clean_id, metric)
    except InvalidIdentifier as exc:
        return Response(
            {
                "detail": exc.message,
                "code": "invalid_identifier",
                "parameter": exc.parameter,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )
    except DatabaseError:
        return Response(
            {
                "detail": "ثبت آمار موقتاً ممکن نیست.",
                "code": "analytics_unavailable",
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    if not matched:
        return Response(
            {
                "detail": "باشگاه یافت نشد.",
                "code": "not_found",
            },
            status=status.HTTP_404_NOT_FOUND,
        )

    return Response({"recorded": True}, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([AllowAny])
def analytics_club_view(request: Request, identifier: str) -> Response:
    """Record one aggregate + daily view for a published club."""
    return _record_single_metric(request, identifier, "view")


@api_view(["POST"])
@permission_classes([AllowAny])
def analytics_club_phone_click(request: Request, identifier: str) -> Response:
    """Record one aggregate + daily phone click for a published club."""
    return _record_single_metric(request, identifier, "phone_click")


@api_view(["POST"])
@permission_classes([AllowAny])
def analytics_search_impressions(request: Request) -> Response:
    """Record one search impression per matching published club in a batch."""
    client_ip = get_client_ip(request)
    limit = enforce_auth_rate_limit(
        action="club_metric",
        ip_address=client_ip,
        subject=None,
    )
    if not limit.allowed:
        return _rate_limited_response(limit.retry_after_seconds, unavailable=limit.unavailable)

    raw_ids = request.data.get("club_ids") if isinstance(request.data, dict) else None
    try:
        updated_count = record_search_impressions(raw_ids)
    except InvalidIdentifier as exc:
        return Response(
            {
                "detail": exc.message,
                "code": "invalid_identifier",
                "parameter": exc.parameter,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )
    except DatabaseError:
        return Response(
            {
                "detail": "ثبت آمار جست‌وجو موقتاً ممکن نیست.",
                "code": "analytics_unavailable",
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    return Response({"recorded": updated_count}, status=status.HTTP_200_OK)
