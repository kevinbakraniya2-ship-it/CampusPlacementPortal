from rest_framework.permissions import BasePermission

from .models import StudentProfile


class IsStudent(BasePermission):
    message = "A student account with a student profile is required."

    def has_permission(self, request, view):
        user = request.user

        return bool(
            user
            and user.is_authenticated
            and user.groups.filter(name="Student").exists()
            and StudentProfile.objects.filter(user=user).exists()
        )


class IsPlacementCoordinator(BasePermission):
    message = "A placement coordinator account is required."

    def has_permission(self, request, view):
        user = request.user

        return bool(
            user
            and user.is_authenticated
            and (
                user.is_superuser
                or user.groups.filter(name="Placement Coordinator").exists()
            )
        )