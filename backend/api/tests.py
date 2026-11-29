from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase
from django.utils import timezone

from .eligibility import check_drive_eligibility
from .models import JobDrive, StudentProfile


class StudentProfileValidationTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="demo_student"
        )

    def make_profile(self, cgpa=Decimal("8.50"), active_backlogs=0):
        return StudentProfile(
            user=self.user,
            branch="Computer Science",
            graduation_year=2027,
            cgpa=cgpa,
            active_backlogs=active_backlogs,
            is_verified=True,
        )

    def test_accepts_cgpa_boundaries(self):
        for score in [Decimal("0.00"), Decimal("10.00")]:
            with self.subTest(cgpa=score):
                self.make_profile(cgpa=score).full_clean()

    def test_rejects_cgpa_above_ten(self):
        with self.assertRaises(ValidationError):
            self.make_profile(cgpa=Decimal("10.01")).full_clean()

    def test_rejects_negative_backlogs(self):
        with self.assertRaises(ValidationError):
            self.make_profile(active_backlogs=-1).full_clean()


class DriveEligibilityTests(TestCase):
    def setUp(self):
        User = get_user_model()
        student_user = User.objects.create_user(username="demo_student")
        coordinator = User.objects.create_user(username="demo_coordinator")

        self.student = StudentProfile.objects.create(
            user=student_user,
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
            created_by=coordinator,
        )

    def test_matching_student_is_eligible(self):
        result = check_drive_eligibility(self.student, self.drive)

        self.assertTrue(result["eligible"])
        self.assertEqual(result["reasons"], [])

    def test_ineligible_student_gets_all_reasons(self):
        self.student.branch = "Mechanical"
        self.student.graduation_year = 2028
        self.student.cgpa = Decimal("6.50")
        self.student.active_backlogs = 1

        result = check_drive_eligibility(self.student, self.drive)

        self.assertFalse(result["eligible"])
        self.assertEqual(len(result["reasons"]), 4)
        self.assertIn("Minimum CGPA required", result["reasons"][0])
        self.assertIn("branch", result["reasons"][1])
        self.assertIn("graduation year", result["reasons"][2])
        self.assertIn("backlogs", result["reasons"][3])