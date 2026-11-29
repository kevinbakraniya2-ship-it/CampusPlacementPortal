from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import JobDrive, StudentProfile


class DriveApiTests(APITestCase):
    def setUp(self):
        User = get_user_model()

        student_group = Group.objects.create(name="Student")
        coordinator_group = Group.objects.create(name="Placement Coordinator")

        self.student_user = User.objects.create_user(username="demo_student")
        self.student_user.groups.add(student_group)

        self.coordinator = User.objects.create_user(username="demo_coordinator")
        self.coordinator.groups.add(coordinator_group)

        self.student = StudentProfile.objects.create(
            user=self.student_user,
            branch="Computer Science",
            graduation_year=2027,
            cgpa=Decimal("8.50"),
            active_backlogs=0,
            is_verified=True,
        )
        self.drive = JobDrive.objects.create(
            company_name="Example Systems",
            role_title="Software Intern",
            minimum_cgpa=Decimal("7.00"),
            eligible_branches=["Computer Science"],
            eligible_graduation_years=[2027],
            max_active_backlogs=0,
            application_deadline=timezone.now() + timedelta(days=1),
            created_by=self.coordinator,
        )

    def test_student_sees_drive_with_eligibility(self):
        self.client.force_authenticate(user=self.student_user)

        response = self.client.get("/api/student/drives/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data[0]["eligibility"]["eligible"])
        self.assertEqual(response.data[0]["eligibility"]["reasons"], [])

    def test_student_sees_reasons_when_ineligible(self):
        self.student.branch = "Mechanical"
        self.student.cgpa = Decimal("6.50")
        self.student.graduation_year = 2028
        self.student.active_backlogs = 1
        self.student.save()
        self.client.force_authenticate(user=self.student_user)

        response = self.client.get("/api/student/drives/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data[0]["eligibility"]["eligible"])
        self.assertEqual(len(response.data[0]["eligibility"]["reasons"]), 4)

    def test_student_cannot_open_coordinator_drive_endpoint(self):
        self.client.force_authenticate(user=self.student_user)

        response = self.client.get("/api/coordinator/drives/")

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_coordinator_can_create_drive(self):
        self.client.force_authenticate(user=self.coordinator)

        response = self.client.post(
            "/api/coordinator/drives/",
            {
                "company_name": "Sample Tech",
                "role_title": "QA Intern",
                "description": "Fictional test drive",
                "minimum_cgpa": "6.50",
                "eligible_branches": [],
                "eligible_graduation_years": [2027],
                "max_active_backlogs": 1,
                "application_deadline": (
                    timezone.now() + timedelta(days=2)
                ).isoformat(),
                "is_open": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        drive = JobDrive.objects.get(pk=response.data["id"])
        self.assertEqual(drive.created_by, self.coordinator)

    def test_coordinator_can_close_and_reopen_drive(self):
        self.client.force_authenticate(user=self.coordinator)

        closed_response = self.client.patch(
            f"/api/coordinator/drives/{self.drive.pk}/",
            {"is_open": False},
            format="json",
        )

        self.assertEqual(closed_response.status_code, status.HTTP_200_OK)
        self.assertFalse(closed_response.data["is_open"])

        reopened_response = self.client.patch(
            f"/api/coordinator/drives/{self.drive.pk}/",
            {"is_open": True},
            format="json",
        )

        self.assertEqual(reopened_response.status_code, status.HTTP_200_OK)
        self.assertTrue(reopened_response.data["is_open"])

    def test_student_cannot_close_a_drive(self):
        self.client.force_authenticate(user=self.student_user)

        response = self.client.patch(
            f"/api/coordinator/drives/{self.drive.pk}/",
            {"is_open": False},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_coordinator_can_edit_drive_details(self):
        self.client.force_authenticate(user=self.coordinator)

        response = self.client.patch(
            f"/api/coordinator/drives/{self.drive.pk}/",
            {
                "company_name": "Updated Systems",
                "role_title": "Backend Intern",
                "minimum_cgpa": "8.00",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["company_name"], "Updated Systems")
        self.assertEqual(response.data["role_title"], "Backend Intern")
        self.assertEqual(response.data["minimum_cgpa"], "8.00")

    def test_student_cannot_edit_drive_details(self):
        self.client.force_authenticate(user=self.student_user)

        response = self.client.patch(
            f"/api/coordinator/drives/{self.drive.pk}/",
            {"company_name": "Changed by student"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_coordinator_can_list_and_verify_student_profile(self):
        self.student.is_verified = False
        self.student.save(update_fields=["is_verified"])

        self.client.force_authenticate(user=self.coordinator)

        list_response = self.client.get("/api/coordinator/students/")

        self.assertEqual(list_response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_response.data), 1)
        self.assertFalse(list_response.data[0]["is_verified"])

        profile_id = list_response.data[0]["id"]
        verify_response = self.client.patch(
            f"/api/coordinator/students/{profile_id}/verification/",
            {"is_verified": True},
            format="json",
        )

        self.assertEqual(verify_response.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_response.data["is_verified"])
        self.assertEqual(
            verify_response.data["verified_by"],
            self.coordinator.username,
        )
        self.assertIsNotNone(verify_response.data["verified_at"])

    def test_student_cannot_list_or_verify_profiles(self):
        self.client.force_authenticate(user=self.student_user)

        list_response = self.client.get("/api/coordinator/students/")
        verify_response = self.client.patch(
            f"/api/coordinator/students/{self.student.pk}/verification/",
            {"is_verified": True},
            format="json",
        )

        self.assertEqual(list_response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(
            verify_response.status_code,
            status.HTTP_403_FORBIDDEN,
        )