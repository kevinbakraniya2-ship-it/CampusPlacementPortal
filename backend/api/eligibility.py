from django.utils import timezone


def check_drive_eligibility(student_profile, drive):
    reasons = []

    if not student_profile.is_verified:
        reasons.append(
            "Your academic profile is waiting for coordinator verification."
        )

    if not drive.is_open:
        reasons.append("This drive is closed.")

    if drive.application_deadline <= timezone.now():
        reasons.append("The application deadline has passed.")

    if student_profile.cgpa < drive.minimum_cgpa:
        reasons.append(
            f"Minimum CGPA required is {drive.minimum_cgpa}; "
            f"your CGPA is {student_profile.cgpa}."
        )

    if (
        drive.eligible_branches
        and student_profile.branch not in drive.eligible_branches
    ):
        reasons.append(
            f"Your branch ({student_profile.branch}) is not eligible."
        )

    if (
        drive.eligible_graduation_years
        and student_profile.graduation_year
        not in drive.eligible_graduation_years
    ):
        reasons.append(
            f"Your graduation year ({student_profile.graduation_year}) "
            "is not eligible."
        )

    if student_profile.active_backlogs > drive.max_active_backlogs:
        reasons.append(
            f"Allowed active backlogs: {drive.max_active_backlogs}; "
            f"you have {student_profile.active_backlogs}."
        )

    return {
        "eligible": len(reasons) == 0,
        "reasons": reasons,
    }