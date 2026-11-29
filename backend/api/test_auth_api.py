from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.utils import timezone
from datetime import timedelta
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from .models import StudentProfile


class TokenAuthApiTests(APITestCase):
    def setUp(self):
        student_group = Group.objects.create(name="Student")
        self.user = get_user_model().objects.create_user(
            username="demo_student",
            password="test-only-password",
        )
        self.user.groups.add(student_group)

        StudentProfile.objects.create(
            user=self.user,
            branch="Computer Science",
            graduation_year=2027,
            cgpa=Decimal("8.50"),
            active_backlogs=0,
            is_verified=True,
        )

    def test_login_returns_token(self):
        response = self.client.post(
            "/api/auth/token/",
            {
                "username": "demo_student",
                "password": "test-only-password",
            },
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("token", response.data)
        self.assertTrue(Token.objects.filter(user=self.user).exists())

    def test_current_user_returns_student_role(self):
        token = Token.objects.create(user=self.user)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {token.key}"
        )

        response = self.client.get("/api/auth/me/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["role"], "student")
        self.assertEqual(
            response.data["student_profile"]["branch"],
            "Computer Science",
        )
        self.assertTrue(response.data["student_profile"]["is_verified"])

    def test_current_user_requires_token(self):
        response = self.client.get("/api/auth/me/")

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_logout_revokes_token(self):
        token = Token.objects.create(user=self.user)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {token.key}"
        )

        response = self.client.post("/api/auth/logout/")

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertFalse(Token.objects.filter(user=self.user).exists())

        self.client.credentials()
        response = self.client.get("/api/auth/me/")
        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_current_user_reports_pending_profile(self):
        self.user.student_profile.is_verified = False
        self.user.student_profile.save(update_fields=["is_verified"])

        token = Token.objects.create(user=self.user)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Token {token.key}"
        )

        response = self.client.get("/api/auth/me/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data["student_profile"]["is_verified"])