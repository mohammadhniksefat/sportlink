"""URL routing for SPORTLINK public analytics endpoints."""

from django.urls import path

from apps.core.analytics_views import (
    analytics_club_phone_click,
    analytics_club_view,
    analytics_search_impressions,
)

urlpatterns = [
    path("clubs/<str:identifier>/view/", analytics_club_view, name="analytics-club-view"),
    path(
        "clubs/<str:identifier>/phone-click/",
        analytics_club_phone_click,
        name="analytics-club-phone-click",
    ),
    path(
        "search-impressions/",
        analytics_search_impressions,
        name="analytics-search-impressions",
    ),
]
