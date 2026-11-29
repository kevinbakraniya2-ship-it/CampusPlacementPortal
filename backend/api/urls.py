from django.urls import path
from rest_framework.authtoken.views import obtain_auth_token

from .application_views import (
    CoordinatorApplicationStatusView,
    CoordinatorApplicationListView,
    StudentApplicationListView,
    StudentApplyView,
    StudentWithdrawApplicationView,
)
from .auth_views import current_user, logout_token
from .views import (
    CoordinatorDriveListCreateView,
    StudentDriveListView,
    health,
    CoordinatorDriveUpdateView,
    CoordinatorStudentProfileListView,
    CoordinatorStudentProfileVerificationView,
)

urlpatterns = [
    path("health/", health, name="health"),
    path("auth/token/", obtain_auth_token, name="api-token"),
    path("auth/me/", current_user, name="current-user"),
    path("auth/logout/", logout_token, name="logout"),
    path(
        "student/drives/",
        StudentDriveListView.as_view(),
        name="student-drives",
    ),
    path(
        "student/drives/<int:drive_id>/apply/",
        StudentApplyView.as_view(),
        name="student-apply",
    ),
    path(
        "student/applications/",
        StudentApplicationListView.as_view(),
        name="student-applications",
    ),
        path(
        "student/applications/<int:application_id>/withdraw/",
        StudentWithdrawApplicationView.as_view(),
        name="student-withdraw-application",
    ),
    path(
        "coordinator/drives/",
        CoordinatorDriveListCreateView.as_view(),
        name="coordinator-drives",
    ),
        path(
        "coordinator/drives/<int:drive_id>/",
        CoordinatorDriveUpdateView.as_view(),
        name="coordinator-drive-update",
    ),
    path(
        "coordinator/applications/",
        CoordinatorApplicationListView.as_view(),
        name="coordinator-applications",
    ),
    path(
        "coordinator/applications/<int:application_id>/status/",
        CoordinatorApplicationStatusView.as_view(),
        name="coordinator-application-status",
    ),
        path(
        "coordinator/students/",
        CoordinatorStudentProfileListView.as_view(),
        name="coordinator-students",
    ),
    path(
        "coordinator/students/<int:profile_id>/verification/",
        CoordinatorStudentProfileVerificationView.as_view(),
        name="coordinator-student-verification",
    ),
]