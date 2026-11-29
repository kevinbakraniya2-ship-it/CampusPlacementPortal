from rest_framework import serializers

from .eligibility import check_drive_eligibility
from .models import (
    Application,
    ApplicationStatusHistory,
    JobDrive,
    StudentProfile,
)


class JobDriveSerializer(serializers.ModelSerializer):
    eligible_branches = serializers.ListField(
        child=serializers.CharField(max_length=100),
        required=False,
        default=list,
    )
    eligible_graduation_years = serializers.ListField(
        child=serializers.IntegerField(),
        required=False,
        default=list,
    )
    created_by = serializers.CharField(
        source="created_by.username",
        read_only=True,
    )
    eligibility = serializers.SerializerMethodField()

    class Meta:
        model = JobDrive
        fields = [
            "id",
            "company_name",
            "role_title",
            "description",
            "minimum_cgpa",
            "eligible_branches",
            "eligible_graduation_years",
            "max_active_backlogs",
            "application_deadline",
            "is_open",
            "created_by",
            "eligibility",
        ]
        read_only_fields = ["id", "created_by", "eligibility"]

    def get_eligibility(self, drive):
        student_profile = self.context.get("student_profile")
        if student_profile is None:
            return None
        return check_drive_eligibility(student_profile, drive)


class ApplicationStatusHistorySerializer(serializers.ModelSerializer):
    changed_by = serializers.CharField(
        source="changed_by.username",
        read_only=True,
    )

    class Meta:
        model = ApplicationStatusHistory
        fields = [
            "from_status",
            "to_status",
            "changed_by",
            "note",
            "changed_at",
        ]
        read_only_fields = fields


class ApplicationSerializer(serializers.ModelSerializer):
    drive_company = serializers.CharField(
        source="drive.company_name",
        read_only=True,
    )
    student_username = serializers.CharField(
        source="student.user.username",
        read_only=True,
    )
    student_branch = serializers.CharField(
        source="student.branch",
        read_only=True,
    )
    student_graduation_year = serializers.IntegerField(
        source="student.graduation_year",
        read_only=True,
    )
    student_cgpa = serializers.ReadOnlyField(source="student.cgpa")
    student_active_backlogs = serializers.IntegerField(
        source="student.active_backlogs",
        read_only=True,
    )
    drive_eligibility = serializers.SerializerMethodField()
    role_title = serializers.CharField(
        source="drive.role_title",
        read_only=True,
    )
    status_display = serializers.CharField(
        source="get_status_display",
        read_only=True,
    )
    status_history = ApplicationStatusHistorySerializer(
        many=True,
        read_only=True,
    )

    def get_drive_eligibility(self, application):
        return check_drive_eligibility(application.student, application.drive)

    class Meta:
        model = Application
        fields = [
            "id",
            "drive",
            "student_username",
            "student_branch",
            "student_graduation_year",
            "student_cgpa",
            "student_active_backlogs",
            "drive_eligibility",
            "drive_company",
            "role_title",
            "status",
            "status_display",
            "applied_at",
            "updated_at",
            "status_history",
        ]
        read_only_fields = fields


class ApplicationStatusChangeSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Application.Status.choices)
    note = serializers.CharField(required=False, allow_blank=True)

class CoordinatorStudentProfileSerializer(serializers.ModelSerializer):
    student_username = serializers.CharField(
        source="user.username",
        read_only=True,
    )
    verified_by = serializers.CharField(
        source="verified_by.username",
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = StudentProfile
        fields = [
            "id",
            "student_username",
            "branch",
            "graduation_year",
            "cgpa",
            "active_backlogs",
            "is_verified",
            "verified_by",
            "verified_at",
        ]
        read_only_fields = fields


class StudentProfileVerificationUpdateSerializer(serializers.Serializer):
    is_verified = serializers.BooleanField()