from django.contrib import admin

from .models import JobDrive, StudentProfile


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "branch",
        "graduation_year",
        "cgpa",
        "active_backlogs",
        "is_verified",
        "verified_by",
        "verified_at",
    )
    list_filter = ("branch", "graduation_year", "is_verified")
    search_fields = ("user__username", "branch")


@admin.register(JobDrive)
class JobDriveAdmin(admin.ModelAdmin):
    list_display = (
        "company_name",
        "role_title",
        "minimum_cgpa",
        "application_deadline",
        "is_open",
    )
    list_filter = ("is_open",)
    search_fields = ("company_name", "role_title")