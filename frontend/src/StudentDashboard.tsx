import { useEffect, useState } from "react";
import {
    applyToDrive,
    getMyApplications,
    getStudentDrives,
    type CurrentUser,
    type JobDrive,
    type StudentApplication,
    withdrawApplication,
} from "./api";

type StudentDashboardProps = {
    user: CurrentUser;
};

export function StudentDashboard({ user }: StudentDashboardProps) {
    const [drives, setDrives] = useState<JobDrive[]>([]);
    const [applications, setApplications] = useState<StudentApplication[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [applyingTo, setApplyingTo] = useState<number | null>(null);
    const [error, setError] = useState("");
    const [actionMessage, setActionMessage] = useState("");
    const [withdrawingApplication, setWithdrawingApplication] = useState<number | null>(null);

    useEffect(() => {
        let active = true;

        Promise.all([getStudentDrives(), getMyApplications()])
            .then(([driveResults, applicationResults]) => {
                if (active) {
                    setDrives(driveResults);
                    setApplications(applicationResults);
                }
            })
            .catch((loadError: unknown) => {
                if (active) {
                    setError(
                        loadError instanceof Error
                            ? loadError.message
                            : "Could not load dashboard.",
                    );
                }
            })
            .finally(() => {
                if (active) setIsLoading(false);
            });

        return () => {
            active = false;
        };
    }, []);

    async function handleApply(drive: JobDrive) {
        setApplyingTo(drive.id);
        setError("");
        setActionMessage("");

        try {
            await applyToDrive(drive.id);
            const updatedApplications = await getMyApplications();
            setApplications(updatedApplications);
            setActionMessage(`Application sent for ${drive.role_title}.`);
        } catch (applyError: unknown) {
            setError(
                applyError instanceof Error
                    ? applyError.message
                    : "Could not submit application.",
            );
        } finally {
            setApplyingTo(null);
        }
    }

    async function handleWithdraw(application: StudentApplication) {
        const confirmed = window.confirm(
            `Withdraw your application for ${application.role_title}?`,
        );
        if (!confirmed) return;

        setWithdrawingApplication(application.id);
        setError("");
        setActionMessage("");

        try {
            const updatedApplication = await withdrawApplication(application.id);
            setApplications((current) =>
                current.map((item) =>
                    item.id === application.id ? updatedApplication : item,
                ),
            );
            setActionMessage(`Application withdrawn for ${application.role_title}.`);
        } catch (withdrawError: unknown) {
            setError(
                withdrawError instanceof Error
                    ? withdrawError.message
                    : "Could not withdraw application.",
            );
        } finally {
            setWithdrawingApplication(null);
        }
    }

    return (
        <section className="student-dashboard">
            <div className="section-heading">
                <div>
                    <p className="eyebrow">Student workspace</p>
                    <h2>Placement drives</h2>
                    <p>Eligibility is checked from your saved profile.</p>
                </div>
            </div>

            {user.student_profile && (
                <div className="profile-summary">
                    <strong>Your profile</strong>
                    <span>
                        {user.student_profile.branch} · Class of{" "}
                        {user.student_profile.graduation_year} · CGPA{" "}
                        {user.student_profile.cgpa} · Backlogs{" "}
                        {user.student_profile.active_backlogs}
                    </span>
                </div>
            )}

            {user.student_profile && (
                <p
                    className={
                        user.student_profile.is_verified
                            ? "eligible-message"
                            : "pending-verification"
                    }
                    role="status"
                >
                    {user.student_profile.is_verified
                        ? "Your academic profile has been verified by the coordinator."
                        : "Your academic profile is pending coordinator verification. You can browse drives, but you cannot apply until it is verified."}
                </p>
            )}

            {isLoading && <p>Loading your dashboard…</p>}

            {error && (
                <p className="error-message" role="alert">
                    {error}
                </p>
            )}

            {actionMessage && (
                <p className="eligible-message" role="status">
                    {actionMessage}
                </p>
            )}

            {!isLoading && !error && drives.length === 0 && (
                <p>No drives have been added yet.</p>
            )}

            <div className="drive-grid">
                {drives.map((drive) => {
                    const reasons = drive.eligibility?.reasons ?? [];
                    const existingApplication = applications.find(
                        (application) => application.drive === drive.id,
                    );
                    const isEligible = drive.eligibility?.eligible === true;

                    return (
                        <article className="drive-card" key={drive.id}>
                            <div className="drive-card-heading">
                                <div>
                                    <p className="eyebrow">{drive.company_name}</p>
                                    <h3>{drive.role_title}</h3>
                                </div>

                                <span
                                    className={
                                        isEligible
                                            ? "eligibility-badge eligible"
                                            : "eligibility-badge not-eligible"
                                    }
                                >
                                    {isEligible ? "Eligible" : "Not eligible"}
                                </span>
                            </div>

                            {drive.description && <p>{drive.description}</p>}

                            <p className="drive-criteria">
                                Minimum CGPA {drive.minimum_cgpa} · Up to{" "}
                                {drive.max_active_backlogs} backlogs
                            </p>

                            <p className="drive-criteria">
                                Branches:{" "}
                                {drive.eligible_branches.length
                                    ? drive.eligible_branches.join(", ")
                                    : "All"}
                                {" · "}Graduation years:{" "}
                                {drive.eligible_graduation_years.length
                                    ? drive.eligible_graduation_years.join(", ")
                                    : "All"}
                            </p>

                            {reasons.length > 0 ? (
                                <ul className="eligibility-reasons">
                                    {reasons.map((reason) => (
                                        <li key={reason}>{reason}</li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="eligible-message">
                                    Your profile meets this drive’s listed rules.
                                </p>
                            )}

                            <p className="deadline">
                                Deadline:{" "}
                                {new Date(
                                    drive.application_deadline,
                                ).toLocaleString()}
                            </p>

                            {existingApplication ? (
                                <p className="application-status">
                                    Application status:{" "}
                                    <strong>{existingApplication.status_display}</strong>
                                </p>
                            ) : (
                                <button
                                    type="button"
                                    className="apply-button"
                                    disabled={!isEligible || applyingTo === drive.id}
                                    onClick={() => void handleApply(drive)}
                                >
                                    {applyingTo === drive.id
                                        ? "Applying…"
                                        : isEligible
                                            ? "Apply"
                                            : "Not eligible"}
                                </button>
                            )}
                        </article>
                    );
                })}
            </div>

            <section className="applications-section">
                <p className="eyebrow">Your activity</p>
                <h2>My applications</h2>

                {applications.length === 0 ? (
                    <p>You have not applied to any drives yet.</p>
                ) : (
                    <div className="application-list">
                        {applications.map((application) => (
                            <article
                                className="application-row"
                                key={application.id}
                            >
                                <div>
                                    <strong>{application.drive_company}</strong>
                                    <p>{application.role_title}</p>
                                </div>
                                <span className="application-status">
                                    {application.status_display}
                                </span>

                                {["applied", "shortlisted", "test", "interview"].includes(application.status) && (
                                    <button
                                        type="button"
                                        className="withdraw-button"
                                        disabled={withdrawingApplication === application.id}
                                        onClick={() => void handleWithdraw(application)}
                                    >
                                        {withdrawingApplication === application.id
                                            ? "Withdrawing…"
                                            : "Withdraw"}
                                    </button>
                                )}

                                <details className="status-history">
                                    <summary>
                                        Status history ({application.status_history.length})
                                    </summary>
                                    <ol>
                                        {application.status_history.map((entry, index) => (
                                            <li key={`${entry.changed_at}-${index}`}>
                                                <strong>{entry.to_status.replace("_", " ")}</strong>
                                                <span>
                                                    {" "}· {entry.changed_by} ·{" "}
                                                    {new Date(entry.changed_at).toLocaleString()}
                                                </span>
                                                {entry.note && <p>{entry.note}</p>}
                                            </li>
                                        ))}
                                    </ol>
                                </details>

                            </article>
                        ))}
                    </div>
                )}
            </section>
        </section>
    );
}