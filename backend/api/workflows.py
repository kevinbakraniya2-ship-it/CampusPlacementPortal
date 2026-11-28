from django.core.exceptions import ValidationError
from django.db import transaction

from .eligibility import check_drive_eligibility
from .models import Application, ApplicationStatusHistory


ALLOWED_TRANSITIONS = {
    Application.Status.APPLIED: {
        Application.Status.SHORTLISTED,
        Application.Status.REJECTED,
        Application.Status.WITHDRAWN,
    },
    Application.Status.SHORTLISTED: {
        Application.Status.TEST,
        Application.Status.INTERVIEW,
        Application.Status.REJECTED,
        Application.Status.WITHDRAWN,
    },
    Application.Status.TEST: {
        Application.Status.INTERVIEW,
        Application.Status.REJECTED,
        Application.Status.WITHDRAWN,
    },
    Application.Status.INTERVIEW: {
        Application.Status.OFFER,
        Application.Status.REJECTED,
        Application.Status.WITHDRAWN,
    },
    Application.Status.OFFER: set(),
    Application.Status.REJECTED: set(),
    Application.Status.WITHDRAWN: set(),
}


@transaction.atomic
def submit_application(student_profile, drive, actor):
    if actor.pk != student_profile.user_id:
        raise ValidationError("Students can only apply for themselves.")

    result = check_drive_eligibility(student_profile, drive)
    if not result["eligible"]:
        raise ValidationError({"eligibility": result["reasons"]})

    if Application.objects.filter(student=student_profile, drive=drive).exists():
        raise ValidationError({"application": "You already applied for this drive."})

    application = Application.objects.create(
        student=student_profile,
        drive=drive,
    )
    ApplicationStatusHistory.objects.create(
        application=application,
        from_status="",
        to_status=Application.Status.APPLIED,
        changed_by=actor,
        note="Application submitted.",
    )
    return application


@transaction.atomic
def change_application_status(application_id, new_status, actor, note=""):
    if new_status not in Application.Status.values:
        raise ValidationError({"status": "Unknown application status."})

    application = Application.objects.select_for_update().get(pk=application_id)
    allowed = ALLOWED_TRANSITIONS[application.status]

    if new_status not in allowed:
        raise ValidationError({
            "status": (
                f"Cannot change status from "
                f"{application.get_status_display()} to "
                f"{Application.Status(new_status).label}."
            )
        })

    old_status = application.status
    application.status = new_status
    application.save(update_fields=["status", "updated_at"])

    ApplicationStatusHistory.objects.create(
        application=application,
        from_status=old_status,
        to_status=new_status,
        changed_by=actor,
        note=note,
    )
    return application