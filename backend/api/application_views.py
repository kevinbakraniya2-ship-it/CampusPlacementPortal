from django.core.exceptions import ValidationError
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Application, JobDrive
from .permissions import IsPlacementCoordinator, IsStudent
from .serializers import (
    ApplicationSerializer,
    ApplicationStatusChangeSerializer,
)
from .workflows import change_application_status, submit_application


def validation_error_response(error):
    if hasattr(error, "message_dict"):
        detail = error.message_dict
    else:
        detail = {"detail": error.messages}

    return Response(detail, status=status.HTTP_400_BAD_REQUEST)


class StudentApplyView(APIView):
    permission_classes = [IsStudent]

    def post(self, request, drive_id):
        drive = get_object_or_404(JobDrive, pk=drive_id)

        try:
            application = submit_application(
                request.user.student_profile,
                drive,
                request.user,
            )
        except ValidationError as error:
            return validation_error_response(error)

        return Response(
            ApplicationSerializer(application).data,
            status=status.HTTP_201_CREATED,
        )


class StudentApplicationListView(ListAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsStudent]

    def get_queryset(self):
        return (
            Application.objects
            .filter(student__user=self.request.user)
            .select_related("drive")
            .prefetch_related("status_history__changed_by")
            .order_by("-applied_at")
        )

class StudentWithdrawApplicationView(APIView):
    permission_classes = [IsStudent]

    def post(self, request, application_id):
        application = get_object_or_404(
            Application.objects.filter(student__user=request.user),
            pk=application_id,
        )

        try:
            application = change_application_status(
                application.pk,
                Application.Status.WITHDRAWN,
                request.user,
                "Withdrawn by student.",
            )
        except ValidationError as error:
            return validation_error_response(error)

        return Response(ApplicationSerializer(application).data)
        
class CoordinatorApplicationListView(ListAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsPlacementCoordinator]

    def get_queryset(self):
        return (
            Application.objects
            .select_related("student__user", "drive")
            .prefetch_related("status_history__changed_by")
            .order_by("-applied_at")
        )

class CoordinatorApplicationStatusView(APIView):
    permission_classes = [IsPlacementCoordinator]

    def patch(self, request, application_id):
        serializer = ApplicationStatusChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        application = get_object_or_404(Application, pk=application_id)

        try:
            application = change_application_status(
                application.pk,
                serializer.validated_data["status"],
                request.user,
                serializer.validated_data.get("note", ""),
            )
        except ValidationError as error:
            return validation_error_response(error)

        return Response(ApplicationSerializer(application).data)