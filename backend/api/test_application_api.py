from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Application, JobDrive, StudentProfile


class ApplicationApiTests(APITestCase):
    def setUp(self):
        User = get_user_model()

        self.student_group = Group.objects.create(name="Student")
        coordinator_group = Group.objects.create(
            name="Placement Coordinator"
        )

        self.student_user = User.objects.create_user(
            username="demo_student"
        )
        self.student_user.groups.add(self.student_group)

        self.coordinator = User.objects.create_user(
            username="demo_coordinator"
        )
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

    def apply_as_student(self):
        self.client.force_authenticate(user=self.student_user)
        return self.client.post(
            f"/api/student/drives/{self.drive.pk}/apply/"
        )

    def test_student_application_creates_initial_history(self):
        response = self.apply_as_student()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["status"], "applied")
        self.assertEqual(len(response.data["status_history"]), 1)
        self.assertEqual(
            response.data["status_history"][0]["to_status"],
            "applied",
        )

    def test_ineligible_student_gets_reasons_and_cannot_apply(self):
        self.student.cgpa = Decimal("6.50")
        self.student.save()

        response = self.apply_as_student()

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("eligibility", response.data)
        self.assertEqual(Application.objects.count(), 0)

    def test_coordinator_change_updates_status_and_history(self):
        apply_response = self.apply_as_student()
        application_id = apply_response.data["id"]
        self.client.force_authenticate(user=self.coordinator)

        response = self.client.patch(
            f"/api/coordinator/applications/{application_id}/status/",
            {"status": "shortlisted", "note": "Passed initial review."},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], "shortlisted")
        self.assertEqual(len(response.data["status_history"]), 2)

    def test_invalid_status_change_is_rejected(self):
        apply_response = self.apply_as_student()
        application_id = apply_response.data["id"]
        self.client.force_authenticate(user=self.coordinator)

        response = self.client.patch(
            f"/api/coordinator/applications/{application_id}/status/",
            {"status": "offer"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        application = Application.objects.get(pk=application_id)
        self.assertEqual(application.status, "applied")
        self.assertEqual(application.status_history.count(), 1)

    def test_student_cannot_change_application_status(self):
        apply_response = self.apply_as_student()
        application_id = apply_response.data["id"]

        response = self.client.patch(
            f"/api/coordinator/applications/{application_id}/status/",
            {"status": "shortlisted"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_student_sees_only_their_own_applications(self):
        first_response = self.apply_as_student()

        other_user = get_user_model().objects.create_user(
            username="another_demo_student"
        )
        other_user.groups.add(self.student_group)
        other_student = StudentProfile.objects.create(
            user=other_user,
            branch="Computer Science",
            graduation_year=2027,
            cgpa=Decimal("8.00"),
            active_backlogs=0,
            is_verified=True,
        )
        self.client.force_authenticate(user=other_user)
        self.client.post(f"/api/student/drives/{self.drive.pk}/apply/")

        self.client.force_authenticate(user=self.student_user)
        response = self.client.get("/api/student/applications/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [item["id"] for item in response.data],
            [first_response.data["id"]],
        )

    def test_coordinator_can_list_applications_with_student_username(self):
        self.apply_as_student()
        self.client.force_authenticate(user=self.coordinator)

        response = self.client.get("/api/coordinator/applications/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(
            response.data[0]["student_username"],
            "demo_student",
        )
        self.assertEqual(
            response.data[0]["student_branch"],
            "Computer Science",
        )
        self.assertEqual(response.data[0]["student_graduation_year"], 2027)
        self.assertEqual(str(response.data[0]["student_cgpa"]), "8.50")
        self.assertEqual(response.data[0]["student_active_backlogs"], 0)
        self.assertTrue(response.data[0]["drive_eligibility"]["eligible"])
        self.assertEqual(response.data[0]["drive_eligibility"]["reasons"], [])
        self.assertEqual(
            response.data[0]["status"],
            Application.Status.APPLIED,
        )

    def test_student_cannot_open_coordinator_applications_list(self):
        self.apply_as_student()
        self.client.force_authenticate(user=self.student_user)

        response = self.client.get("/api/coordinator/applications/")

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_student_can_withdraw_own_application_and_history_is_saved(self):
        application_response = self.apply_as_student()
        application_id = application_response.data["id"]

        response = self.client.post(
            f"/api/student/applications/{application_id}/withdraw/"
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], "withdrawn")
        self.assertEqual(len(response.data["status_history"]), 2)
        self.assertEqual(
            response.data["status_history"][-1]["changed_by"],
            self.student_user.username,
        )
        self.assertEqual(
            response.data["status_history"][-1]["note"],
            "Withdrawn by student.",
        )
    def test_student_cannot_withdraw_another_students_application(self):
        other_user = get_user_model().objects.create_user(
            username="another_demo_student"
        )
        other_user.groups.add(self.student_group)
        StudentProfile.objects.create(
            user=other_user,
            branch="Computer Science",
            graduation_year=2027,
            cgpa=Decimal("8.00"),
            active_backlogs=0,
            is_verified=True,
        )

        self.client.force_authenticate(user=other_user)
        other_response = self.client.post(
            f"/api/student/drives/{self.drive.pk}/apply/"
        )
        other_application_id = other_response.data["id"]

        self.client.force_authenticate(user=self.student_user)
        response = self.client.post(
            f"/api/student/applications/{other_application_id}/withdraw/"
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_student_cannot_withdraw_terminal_application(self):
        application_response = self.apply_as_student()
        application_id = application_response.data["id"]
        application = Application.objects.get(pk=application_id)
        application.status = Application.Status.OFFER
        application.save(update_fields=["status"])

        response = self.client.post(
            f"/api/student/applications/{application_id}/withdraw/"
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            Application.objects.get(pk=application_id).status,
            Application.Status.OFFER,
        )

    def test_coordinator_sees_candidate_eligibility_reasons(self):
        self.apply_as_student()

        self.student.branch = "Mechanical"
        self.student.graduation_year = 2028
        self.student.cgpa = Decimal("6.50")
        self.student.active_backlogs = 1
        self.student.save()

        self.client.force_authenticate(user=self.coordinator)
        response = self.client.get("/api/coordinator/applications/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        eligibility = response.data[0]["drive_eligibility"]
        self.assertFalse(eligibility["eligible"])
        self.assertEqual(len(eligibility["reasons"]), 4)

    def test_unverified_student_cannot_apply(self):
        self.student.is_verified = False
        self.student.save(update_fields=["is_verified"])

        response = self.apply_as_student()

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("eligibility", response.data)
        self.assertIn(
            "verification",
            " ".join(response.data["eligibility"]).lower(),
        )
        self.assertEqual(Application.objects.count(), 0)