from django.db import connection
from rest_framework import status
from rest_framework.views import APIView 
from rest_framework.decorators import api_view, permission_classes
from rest_framework.generics import ListAPIView, ListCreateAPIView, UpdateAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import JobDrive, StudentProfile
from .permissions import IsPlacementCoordinator, IsStudent  
from .serializers import (
    CoordinatorStudentProfileSerializer,
    JobDriveSerializer,
    StudentProfileVerificationUpdateSerializer,
)

from django.shortcuts import get_object_or_404
from django.utils import timezone


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        return Response({"api": "ok", "database": "ok"})
    except Exception:
        return Response(
            {"api": "ok", "database": "unavailable"},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )


class StudentDriveListView(ListAPIView):
    queryset = JobDrive.objects.order_by("application_deadline")
    serializer_class = JobDriveSerializer
    permission_classes = [IsStudent]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["student_profile"] = self.request.user.student_profile
        return context


class CoordinatorDriveListCreateView(ListCreateAPIView):
    queryset = JobDrive.objects.order_by("application_deadline")
    serializer_class = JobDriveSerializer
    permission_classes = [IsPlacementCoordinator]

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

class CoordinatorDriveUpdateView(UpdateAPIView):
    queryset = JobDrive.objects.all()
    serializer_class = JobDriveSerializer
    permission_classes = [IsPlacementCoordinator]
    lookup_url_kwarg = "drive_id"

class CoordinatorStudentProfileListView(ListAPIView):
    serializer_class = CoordinatorStudentProfileSerializer
    permission_classes = [IsPlacementCoordinator]

    def get_queryset(self):
        return (
            StudentProfile.objects
            .select_related("user", "verified_by")
            .order_by("is_verified", "user__username")
        )


class CoordinatorStudentProfileVerificationView(APIView):
    permission_classes = [IsPlacementCoordinator]

    def patch(self, request, profile_id):
        serializer = StudentProfileVerificationUpdateSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        profile = get_object_or_404(StudentProfile, pk=profile_id)
        is_verified = serializer.validated_data["is_verified"]

        profile.is_verified = is_verified
        profile.verified_by = request.user if is_verified else None
        profile.verified_at = timezone.now() if is_verified else None
        profile.save(
            update_fields=[
                "is_verified",
                "verified_by",
                "verified_at",
                "updated_at",
            ]
        )

        return Response(CoordinatorStudentProfileSerializer(profile).data)