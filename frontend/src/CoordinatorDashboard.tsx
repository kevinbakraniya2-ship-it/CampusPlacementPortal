import { useEffect, useState, type FormEvent } from "react";
import {
    createJobDrive,
    getCoordinatorApplications,
    getCoordinatorDrives,
    updateApplicationStatus,
    type ApplicationStatus,
    type JobDrive,
    type NewJobDrive,
    type StudentApplication,
    setCoordinatorDriveOpen,
    updateJobDrive,
    getCoordinatorStudentProfiles,
    setCoordinatorStudentVerification,
    type CoordinatorStudentProfile,
} from "./api";

function csvCell(value: string | number): string {
    const text = String(value);
    const safeText = /^[\s\u0000-\u001f]*[=+\-@]/.test(text)
        ? `'${text}`
        : text;

    return `"${safeText.replace(/"/g, '""')}"`;
}
export function CoordinatorDashboard() {
    const [drives, setDrives] = useState<JobDrive[]>([]);
    const [applications, setApplications] = useState<StudentApplication[]>([]);
    const [isUpdatingApplication, setIsUpdatingApplication] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const [companyName, setCompanyName] = useState("");
    const [roleTitle, setRoleTitle] = useState("");
    const [description, setDescription] = useState("");
    const [minimumCgpa, setMinimumCgpa] = useState("7.00");
    const [branches, setBranches] = useState("");
    const [graduationYears, setGraduationYears] = useState("");
    const [maxBacklogs, setMaxBacklogs] = useState("0");
    const [deadline, setDeadline] = useState("");
    const [applicationNotes, setApplicationNotes] = useState<Record<number, string>>({});
    const [isUpdatingDrive, setIsUpdatingDrive] = useState<number | null>(null);
    const [editingDriveId, setEditingDriveId] = useState<number | null>(null);
    const [driveFilter, setDriveFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [branchFilter, setBranchFilter] = useState("all");
    const [studentProfiles, setStudentProfiles] = useState<CoordinatorStudentProfile[]>([]);
    const [isUpdatingProfile, setIsUpdatingProfile] = useState<number | null>(null);
    const [isDriveFormOpen, setIsDriveFormOpen] = useState(false);

    function resetDriveForm() {
        setEditingDriveId(null);
        setCompanyName("");
        setRoleTitle("");
        setDescription("");
        setMinimumCgpa("7.00");
        setBranches("");
        setGraduationYears("");
        setMaxBacklogs("0");
        setDeadline("");
    }

    const branchOptions = Array.from(
        new Set(applications.map((application) => application.student_branch)),
    ).sort();

    const filteredApplications = applications.filter((application) => {
        const matchesDrive =
            driveFilter === "all" || application.drive === Number(driveFilter);
        const matchesStatus =
            statusFilter === "all" || application.status === statusFilter;
        const matchesBranch =
            branchFilter === "all" || application.student_branch === branchFilter;

        return matchesDrive && matchesStatus && matchesBranch;
    });

    function handleExportApplicants() {
        const headers = [
            "Company",
            "Role",
            "Student username",
            "Branch",
            "Graduation year",
            "CGPA",
            "Active backlogs",
            "Application status",
            "Drive rule check",
            "Eligibility reasons",
            "Applied at",
        ];

        const rows = filteredApplications.map((application) => [
            application.drive_company,
            application.role_title,
            application.student_username,
            application.student_branch,
            application.student_graduation_year,
            application.student_cgpa,
            application.student_active_backlogs,
            application.status_display,
            application.drive_eligibility.eligible
                ? "Meets listed rules"
                : "Review reasons",
            application.drive_eligibility.reasons.join("; "),
            new Date(application.applied_at).toISOString(),
        ]);

        const csvContent = [headers, ...rows]
            .map((row) => row.map(csvCell).join(","))
            .join("\r\n");

        const file = new Blob(["\uFEFF", csvContent], {
            type: "text/csv;charset=utf-8",
        });
        const fileUrl = URL.createObjectURL(file);
        const downloadLink = document.createElement("a");

        downloadLink.href = fileUrl;
        downloadLink.download =
            `placement-applicants-${new Date().toISOString().slice(0, 10)}.csv`;

        document.body.appendChild(downloadLink);
        downloadLink.click();
        downloadLink.remove();

        window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    }

    useEffect(() => {
        let active = true;

        Promise.all([
            getCoordinatorDrives(),
            getCoordinatorApplications(),
            getCoordinatorStudentProfiles(),
        ])
            .then(([driveResults, applicationResults, profileResults]) => {
                if (active) {
                    setDrives(driveResults);
                    setApplications(applicationResults);
                    setStudentProfiles(profileResults);
                }
            })

            .catch((loadError: unknown) => {
                if (active) {
                    setError(
                        loadError instanceof Error
                            ? loadError.message
                            : "Could not load coordinator dashboard.",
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

    async function handleDriveOpenToggle(drive: JobDrive) {
        setError("");
        setMessage("");
        setIsUpdatingDrive(drive.id);

        try {
            const updatedDrive = await setCoordinatorDriveOpen(
                drive.id,
                !drive.is_open,
            );
            setDrives((current) =>
                current.map((item) =>
                    item.id === drive.id ? updatedDrive : item,
                ),
            );
            setMessage(
                `${drive.company_name} drive is now ${updatedDrive.is_open ? "open" : "closed"
                }.`,
            );
        } catch (toggleError: unknown) {
            setError(
                toggleError instanceof Error
                    ? toggleError.message
                    : "Could not update drive status.",
            );
        } finally {
            setIsUpdatingDrive(null);
        }
    }

    async function handleProfileVerification(profile: CoordinatorStudentProfile) {
        setError("");
        setMessage("");
        setIsUpdatingProfile(profile.id);

        try {
            const updatedProfile = await setCoordinatorStudentVerification(
                profile.id,
                !profile.is_verified,
            );

            setStudentProfiles((current) =>
                current.map((item) =>
                    item.id === profile.id ? updatedProfile : item,
                ),
            );

            setMessage(
                `${profile.student_username}'s profile is now ${updatedProfile.is_verified ? "verified" : "pending"
                }.`,
            );
        } catch (updateError: unknown) {
            setError(
                updateError instanceof Error
                    ? updateError.message
                    : "Could not update profile verification.",
            );
        } finally {
            setIsUpdatingProfile(null);
        }
    }


    async function handleApplicationStatusChange(
        applicationId: number,
        newStatus: ApplicationStatus,
        note: string,
    ) {
        setError("");
        setMessage("");
        setIsUpdatingApplication(applicationId);

        try {
            const updatedApplication = await updateApplicationStatus(
                applicationId,
                newStatus,
                note,
            );
            setApplications((current) =>
                current.map((application) =>
                    application.id === applicationId
                        ? updatedApplication
                        : application,
                ),
            );
            setApplicationNotes((current) => ({
                ...current,
                [applicationId]: "",
            }));
            setMessage(
                `Application status updated to ${updatedApplication.status_display}.`,
            );
        } catch (updateError: unknown) {
            setError(
                updateError instanceof Error
                    ? updateError.message
                    : "Could not update application status.",
            );
            const refreshedApplications = await getCoordinatorApplications();
            setApplications(refreshedApplications);
        } finally {
            setIsUpdatingApplication(null);
        }
    }

    async function handleCreateDrive(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError("");
        setMessage("");
        setIsSaving(true);

        const newDrive: NewJobDrive = {
            company_name: companyName.trim(),
            role_title: roleTitle.trim(),
            description: description.trim(),
            minimum_cgpa: minimumCgpa,
            eligible_branches: branches
                .split(",")
                .map((value) => value.trim())
                .filter(Boolean),
            eligible_graduation_years: graduationYears
                .split(",")
                .map((value) => Number(value.trim()))
                .filter((value) => Number.isInteger(value) && value > 0),
            max_active_backlogs: Number(maxBacklogs),
            application_deadline: new Date(deadline).toISOString(),
        };

        try {
            const savedDrive =
                editingDriveId === null
                    ? await createJobDrive(newDrive)
                    : await updateJobDrive(editingDriveId, newDrive);

            setDrives((current) =>
                [...current.filter((drive) => drive.id !== savedDrive.id), savedDrive]
                    .sort(
                        (a, b) =>
                            new Date(a.application_deadline).getTime() -
                            new Date(b.application_deadline).getTime(),
                    ),
            );
            resetDriveForm();
            setIsDriveFormOpen(false);
            setMessage(
                editingDriveId === null
                    ? "Drive created successfully."
                    : "Drive updated successfully.",
            );
        } catch (saveError: unknown) {
            setError(
                saveError instanceof Error
                    ? saveError.message
                    : "Could not create drive.",
            );
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <section className="coordinator-dashboard">
            <div className="section-heading coordinator-heading-row">
                <div>
                    <p className="eyebrow">Coordinator workspace</p>
                    <h2>Manage placement drives</h2>
                    <p>Create a drive and set its eligibility rules.</p>
                </div>
                <button
                    type="button"
                    className="primary-button drive-form-trigger"
                    onClick={() => {
                        resetDriveForm();
                        setIsDriveFormOpen(true);
                    }}
                >
                    + Drive Form
                </button>
            </div>

            <section className="dashboard-stats">
                <article className="stat-card">
                    <span>Total drives</span>
                    <strong>{drives.length}</strong>
                </article>
                <article className="stat-card">
                    <span>Open drives</span>
                    <strong>{drives.filter((drive) => drive.is_open).length}</strong>
                </article>
                <article className="stat-card">
                    <span>Applications</span>
                    <strong>{applications.length}</strong>
                </article>
                <article className="stat-card">
                    <span>Offers</span>
                    <strong>
                        {applications.filter((application) => application.status === "offer").length}
                    </strong>
                </article>
            </section>

            {error && <p className="error-message" role="alert">{error}</p>}
            {message && <p className="eligible-message" role="status">{message}</p>}

            <section className="coordinator-drive-list">
                <h3>Student profile verification</h3>
                <p>Verify academic details before students apply to drives.</p>

                {isLoading && <p>Loading student profiles…</p>}
                {!isLoading && studentProfiles.length === 0 && (
                    <p>No student profiles are available.</p>
                )}

                <div className="application-list">
                    {studentProfiles.map((profile) => (
                        <article className="application-row" key={profile.id}>
                            <div>
                                <strong>{profile.student_username}</strong>
                                <p>
                                    {profile.branch} · Class of {profile.graduation_year}
                                    {" · "}CGPA {profile.cgpa}
                                    {" · "}Backlogs {profile.active_backlogs}
                                </p>
                                <span
                                    className={`eligibility-badge ${
                                        profile.is_verified ? "eligible" : "not-eligible"
                                    }`}
                                >
                                    {profile.is_verified ? "Verified" : "Pending"}
                                </span>
                                {profile.verified_by && (
                                    <p>Verified by {profile.verified_by}</p>
                                )}
                            </div>

                            <button
                                type="button"
                                className="drive-toggle-button"
                                disabled={isUpdatingProfile === profile.id}
                                onClick={() =>
                                    void handleProfileVerification(profile)
                                }
                            >
                                {isUpdatingProfile === profile.id
                                    ? "Saving…"
                                    : profile.is_verified
                                        ? "Mark pending"
                                        : "Verify profile"}
                            </button>
                        </article>
                    ))}
                </div>
            </section>

            {isDriveFormOpen && (
                <div
                    className="drive-modal-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="drive-form-title"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            setIsDriveFormOpen(false);
                            resetDriveForm();
                        }
                    }}
                >
                    <section className="drive-form-card drive-modal-card">
                        <div className="drive-modal-header">
                            <h3 id="drive-form-title">
                                {editingDriveId === null ? "Create a drive" : "Edit drive"}
                            </h3>
                            <button
                                type="button"
                                className="secondary-button"
                                onClick={() => {
                                    setIsDriveFormOpen(false);
                                    resetDriveForm();
                                }}
                            >
                                Close
                            </button>
                        </div>


                <form id="drive-form" onSubmit={handleCreateDrive}>
                    <label htmlFor="company-name">Company name</label>
                    <input
                        id="company-name"
                        value={companyName}
                        onChange={(event) => setCompanyName(event.target.value)}
                        required
                    />

                    <label htmlFor="role-title">Job role</label>
                    <input
                        id="role-title"
                        value={roleTitle}
                        onChange={(event) => setRoleTitle(event.target.value)}
                        required
                    />

                    <label htmlFor="drive-description">Description</label>
                    <textarea
                        id="drive-description"
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        rows={3}
                    />

                    <label htmlFor="minimum-cgpa">Minimum CGPA</label>
                    <input
                        id="minimum-cgpa"
                        type="number"
                        min="0"
                        max="10"
                        step="0.01"
                        value={minimumCgpa}
                        onChange={(event) => setMinimumCgpa(event.target.value)}
                        required
                    />

                    <label htmlFor="eligible-branches">
                        Eligible branches (comma separated; blank means all)
                    </label>
                    <input
                        id="eligible-branches"
                        value={branches}
                        onChange={(event) => setBranches(event.target.value)}
                        placeholder="Computer Science, Information Technology"
                    />

                    <label htmlFor="graduation-years">
                        Graduation years (comma separated; blank means all)
                    </label>
                    <input
                        id="graduation-years"
                        value={graduationYears}
                        onChange={(event) => setGraduationYears(event.target.value)}
                        placeholder="2027, 2028"
                    />

                    <label htmlFor="max-backlogs">Maximum active backlogs</label>
                    <input
                        id="max-backlogs"
                        type="number"
                        min="0"
                        value={maxBacklogs}
                        onChange={(event) => setMaxBacklogs(event.target.value)}
                        required
                    />

                    <label htmlFor="application-deadline">Application deadline</label>
                    <input
                        id="application-deadline"
                        type="datetime-local"
                        value={deadline}
                        onChange={(event) => setDeadline(event.target.value)}
                        required
                    />

                    <button className="primary-button" disabled={isSaving}>
                        {isSaving
                            ? "Saving…"
                            : editingDriveId === null
                                ? "Create drive"
                                : "Save changes"}
                    </button>
                </form>
                    </section>
                </div>
            )}

            <section className="coordinator-drive-list">
                <h3>Current drives</h3>

                {isLoading && <p>Loading drives…</p>}
                {!isLoading && drives.length === 0 && !error && (
                    <p>No drives yet. Create the first one above.</p>
                )}

                <div className="drive-grid">
                    {drives.map((drive) => (
                        <article className="drive-card" key={drive.id}>
                            <div className="drive-card-heading">
                                <div>
                                    <p className="eyebrow">{drive.company_name}</p>
                                    <h3>{drive.role_title}</h3>
                                </div>
                                <span
                                    className={
                                        drive.is_open
                                            ? "eligibility-badge eligible"
                                            : "eligibility-badge not-eligible"
                                    }
                                >
                                    {drive.is_open ? "Open" : "Closed"}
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
                            </p>
                            <p className="deadline">
                                Deadline:{" "}
                                {new Date(
                                    drive.application_deadline,
                                ).toLocaleString()}
                            </p>

                            <p className="drive-criteria">
                                Applicants:{" "}
                                {applications.filter(
                                    (application) => application.drive === drive.id,
                                ).length}
                            </p>

                            <div className="drive-card-actions">
                                <button
                                    type="button"
                                    className="drive-toggle-button"
                                    disabled={isUpdatingDrive === drive.id}
                                    onClick={() => void handleDriveOpenToggle(drive)}
                                >
                                    {isUpdatingDrive === drive.id
                                        ? "Updating…"
                                        : drive.is_open
                                            ? "Close drive"
                                            : "Reopen drive"}
                                </button>

                                <button
                                    type="button"
                                    className="drive-toggle-button"
                                    onClick={() => {
                                        setEditingDriveId(drive.id);
                                        setCompanyName(drive.company_name);
                                        setRoleTitle(drive.role_title);
                                        setDescription(drive.description);
                                        setMinimumCgpa(drive.minimum_cgpa);
                                        setBranches(drive.eligible_branches.join(", "));
                                        setGraduationYears(drive.eligible_graduation_years.join(", "));
                                        setMaxBacklogs(String(drive.max_active_backlogs));

                                        const localDeadline = new Date(drive.application_deadline);
                                        localDeadline.setMinutes(
                                            localDeadline.getMinutes() - localDeadline.getTimezoneOffset(),
                                        );
                                        setDeadline(localDeadline.toISOString().slice(0, 16));
                                        setIsDriveFormOpen(true);
                                    }}
                                >
                                    Edit drive
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            </section>
            <section className="coordinator-drive-list">
                <h3>Applicants</h3>

                <div className="application-filters">
                    <label>
                        Drive
                        <select
                            value={driveFilter}
                            onChange={(event) => setDriveFilter(event.target.value)}
                        >
                            <option value="all">All drives</option>
                            {drives.map((drive) => (
                                <option value={drive.id} key={drive.id}>
                                    {drive.company_name} — {drive.role_title}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label>
                        Status
                        <select
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value)}
                        >
                            <option value="all">All statuses</option>
                            {[
                                "applied",
                                "shortlisted",
                                "test",
                                "interview",
                                "offer",
                                "rejected",
                                "withdrawn",
                            ].map((status) => (
                                <option value={status} key={status}>
                                    {status.charAt(0).toUpperCase() + status.slice(1)}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label>
                        Branch
                        <select
                            value={branchFilter}
                            onChange={(event) => setBranchFilter(event.target.value)}
                        >
                            <option value="all">All branches</option>
                            {branchOptions.map((branch) => (
                                <option value={branch} key={branch}>
                                    {branch}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                <div className="export-toolbar">
                    <span>
                        {filteredApplications.length} matching applicant(s)
                    </span>
                    <button
                        type="button"
                        className="secondary-button"
                        disabled={filteredApplications.length === 0}
                        onClick={handleExportApplicants}
                    >
                        Download filtered CSV
                    </button>
                </div>

                {isLoading && <p>Loading applicants…</p>}
                {!isLoading && applications.length === 0 && (
                    <p>Abhi kisi drive par application nahi aayi.</p>
                )}

                {applications.length > 0 && filteredApplications.length === 0 && (
                    <p>No applicants match these filters.</p>
                )}

                <div className="application-list">

                    {filteredApplications.map((application) => (
                        <article className="application-row" key={application.id}>
                            <div>
                                <strong>{application.student_username}</strong>
                                <p>{application.student_branch}</p>
                                <p>
                                    Class of {application.student_graduation_year}
                                    {" · "}CGPA {application.student_cgpa}
                                    {" · "}Active backlogs {application.student_active_backlogs}
                                </p>
                                <p>
                                    {application.drive_company} · {application.role_title}
                                </p>
                                <span className="application-status">
                                    {application.status_display}
                                </span>
                                <div className="candidate-eligibility">
                                    <strong>Current drive check:</strong>{" "}
                                    {application.drive_eligibility.eligible
                                        ? "Meets listed rules."
                                        : "Review the reasons below."}

                                    {!application.drive_eligibility.eligible && (
                                        <ul>
                                            {application.drive_eligibility.reasons.map(
                                                (reason, index) => (
                                                    <li key={`${application.id}-${index}`}>
                                                        {reason}
                                                    </li>
                                                ),
                                            )}
                                        </ul>
                                    )}
                                </div>
                            </div>
                            <input
                                aria-label={`Optional note for ${application.student_username}`}
                                placeholder="Optional status-change note"
                                value={applicationNotes[application.id] ?? ""}
                                onChange={(event) =>
                                    setApplicationNotes((current) => ({
                                        ...current,
                                        [application.id]: event.target.value,
                                    }))
                                }
                            />
                            <select
                                aria-label={`Update ${application.student_username}'s application`}
                                value={application.status}
                                disabled={isUpdatingApplication === application.id}
                                onChange={(event) =>
                                    void handleApplicationStatusChange(
                                        application.id,
                                        event.target.value as ApplicationStatus,
                                        applicationNotes[application.id] ?? "",
                                    )
                                }
                            >
                                <option value={application.status}>
                                    {application.status_display}
                                </option>
                                {(
                                    {
                                        applied: ["shortlisted", "rejected", "withdrawn"],
                                        shortlisted: [
                                            "test",
                                            "interview",
                                            "rejected",
                                            "withdrawn",
                                        ],
                                        test: ["interview", "rejected", "withdrawn"],
                                        interview: ["offer", "rejected", "withdrawn"],
                                        offer: [],
                                        rejected: [],
                                        withdrawn: [],
                                    }[application.status] as ApplicationStatus[]
                                ).map((status) => (
                                    <option value={status} key={status}>
                                        {status.charAt(0).toUpperCase() + status.slice(1)}
                                    </option>
                                ))}
                            </select>
                        </article>
                    ))}
                </div>
            </section>
        </section>
    );
}