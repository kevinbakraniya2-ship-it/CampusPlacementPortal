from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase
from django.utils import timezone

from .models import Application, ApplicationStatusHistory, JobDrive, StudentProfile
from .workflows import change_application_status, submit_application


class ApplicationWorkflowTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.student_user = User.objects.create_user(username="demo_student")
        self.coordinator = User.objects.create_user(username="demo_coordinator")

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

    def submit_as_student(self):
        return submit_application(
            self.student,
            self.drive,
            self.student_user,
        )

    def test_submission_starts_as_applied_and_creates_history(self):
        application = self.submit_as_student()

        self.assertEqual(application.status, Application.Status.APPLIED)
        self.assertEqual(application.status_history.count(), 1)

        history = application.status_history.get()
        self.assertEqual(history.from_status, "")
        self.assertEqual(history.to_status, Application.Status.APPLIED)
        self.assertEqual(history.changed_by, self.student_user)

    def test_ineligible_student_cannot_apply(self):
        self.student.cgpa = Decimal("6.50")
        self.student.save()

        with self.assertRaises(ValidationError):
            self.submit_as_student()

        self.assertEqual(Application.objects.count(), 0)

    def test_student_cannot_apply_as_someone_else(self):
        with self.assertRaises(ValidationError):
            submit_application(self.student, self.drive, self.coordinator)

        self.assertEqual(Application.objects.count(), 0)

    def test_student_cannot_apply_twice_to_same_drive(self):
        self.submit_as_student()

        with self.assertRaises(ValidationError):
            self.submit_as_student()

        self.assertEqual(Application.objects.count(), 1)

    def test_allowed_status_change_creates_history(self):
        application = self.submit_as_student()

        change_application_status(
            application.pk,
            Application.Status.SHORTLISTED,
            self.coordinator,
            note="Passed initial review.",
        )

        application.refresh_from_db()
        self.assertEqual(application.status, Application.Status.SHORTLISTED)

        history = ApplicationStatusHistory.objects.get(
            application=application,
            to_status=Application.Status.SHORTLISTED,
        )
        self.assertEqual(history.from_status, Application.Status.APPLIED)
        self.assertEqual(history.changed_by, self.coordinator)
        self.assertEqual(history.note, "Passed initial review.")

    def test_forbidden_status_change_keeps_status_and_history(self):
        application = self.submit_as_student()

        with self.assertRaises(ValidationError):
            change_application_status(
                application.pk,
                Application.Status.OFFER,
                self.coordinator,
            )

        application.refresh_from_db()
        self.assertEqual(application.status, Application.Status.APPLIED)
        self.assertEqual(application.status_history.count(), 1)