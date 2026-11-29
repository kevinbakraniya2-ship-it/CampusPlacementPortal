from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response


def user_role(user):
    if (
        user.is_superuser
        or user.groups.filter(name="Placement Coordinator").exists()
    ):
        return "coordinator"

    if (
        user.groups.filter(name="Student").exists()
        and hasattr(user, "student_profile")
    ):
        return "student"

    return "unassigned"


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def current_user(request):
    data = {
        "username": request.user.username,
        "role": user_role(request.user),
    }

    if data["role"] == "student":
        profile = request.user.student_profile
        data["student_profile"] = {
            "branch": profile.branch,
            "graduation_year": profile.graduation_year,
            "cgpa": str(profile.cgpa),
            "active_backlogs": profile.active_backlogs,
            "is_verified": profile.is_verified,
        }

    return Response(data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout_token(request):
    token = getattr(request.user, "auth_token", None)

    if token is not None:
        token.delete()

    return Response(status=status.HTTP_204_NO_CONTENT)