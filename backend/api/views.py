from django.db import connection
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.generics import ListAPIView, ListCreateAPIView, UpdateAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .models import JobDrive
from .permissions import IsPlacementCoordinator, IsStudent
from .serializers import JobDriveSerializer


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