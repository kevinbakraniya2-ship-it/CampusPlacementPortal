const API_BASE = "http://127.0.0.1:8000/api";
const TOKEN_KEY = "campus-portal-token";

export type UserRole = "student" | "coordinator" | "unassigned";

export type CurrentUser = {
    username: string;
    role: UserRole;
    student_profile?: {
        branch: string;
        graduation_year: number;
        cgpa: string;
        active_backlogs: number;
        is_verified: boolean;
    };
};

export function hasToken() {
    return Boolean(sessionStorage.getItem(TOKEN_KEY));
}

export async function apiRequest<T>(
    path: string,
    options: RequestInit = {},
): Promise<T> {
    const headers = new Headers(options.headers);
    headers.set("Content-Type", "application/json");

    const token = sessionStorage.getItem(TOKEN_KEY);
    if (token) {
        headers.set("Authorization", `Token ${token}`);
    }

    const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
    });

    if (response.status === 204) {
        return undefined as T;
    }

    const body: unknown = await response.json().catch(() => null);

    if (!response.ok) {
        let message = "Request failed.";

        if (body && typeof body === "object") {
            const values = Object.values(body as Record<string, unknown>);
            message = values
                .flatMap((value) => (Array.isArray(value) ? value : [value]))
                .map(String)
                .join(" ");
        }

        throw new Error(message);
    }

    return body as T;
}

export async function login(
    username: string,
    password: string,
): Promise<CurrentUser> {
    const result = await apiRequest<{ token: string }>("/auth/token/", {
        method: "POST",
        body: JSON.stringify({ username, password }),
    });

    sessionStorage.setItem(TOKEN_KEY, result.token);

    try {
        return await apiRequest<CurrentUser>("/auth/me/");
    } catch (error) {
        sessionStorage.removeItem(TOKEN_KEY);
        throw error;
    }
}

export async function getCurrentUser(): Promise<CurrentUser> {
    return apiRequest<CurrentUser>("/auth/me/");
}

export async function logout(): Promise<void> {
    try {
        await apiRequest<void>("/auth/logout/", { method: "POST" });
    } finally {
        sessionStorage.removeItem(TOKEN_KEY);
    }
}

export type EligibilityResult = {
    eligible: boolean;
    reasons: string[];
};

export type JobDrive = {
    id: number;
    company_name: string;
    role_title: string;
    description: string;
    minimum_cgpa: string;
    eligible_branches: string[];
    eligible_graduation_years: number[];
    max_active_backlogs: number;
    application_deadline: string;
    is_open: boolean;
    created_by: string;
    eligibility: EligibilityResult | null;
};

export type ApplicationStatus =
    | "applied"
    | "shortlisted"
    | "test"
    | "interview"
    | "offer"
    | "rejected"
    | "withdrawn";

export type ApplicationHistoryEntry = {
    from_status: ApplicationStatus | "";
    to_status: ApplicationStatus;
    changed_by: string;
    note: string;
    changed_at: string;
};

export type StudentApplication = {
    id: number;
    drive: number;
    student_username: string;
    student_branch: string;
    student_graduation_year: number;
    student_cgpa: string;
    student_active_backlogs: number;
    drive_eligibility: EligibilityResult;
    drive_company: string;
    role_title: string;
    status: ApplicationStatus;
    status_display: string;
    applied_at: string;
    updated_at: string;
    status_history: ApplicationHistoryEntry[];
};

export type CoordinatorStudentProfile = {
    id: number;
    student_username: string;
    branch: string;
    graduation_year: number;
    cgpa: string;
    active_backlogs: number;
    is_verified: boolean;
    verified_by: string | null;
    verified_at: string | null;
};

export function getStudentDrives(): Promise<JobDrive[]> {
    return apiRequest<JobDrive[]>("/student/drives/");
}

export function getMyApplications(): Promise<StudentApplication[]> {
    return apiRequest<StudentApplication[]>("/student/applications/");
}

export function applyToDrive(driveId: number): Promise<StudentApplication> {
    return apiRequest<StudentApplication>(
        `/student/drives/${driveId}/apply/`,
        { method: "POST" },
    );
}

export function withdrawApplication(
    applicationId: number,
): Promise<StudentApplication> {
    return apiRequest<StudentApplication>(
        `/student/applications/${applicationId}/withdraw/`,
        { method: "POST" },
    );
}

export type NewJobDrive = {
    company_name: string;
    role_title: string;
    description: string;
    minimum_cgpa: string;
    eligible_branches: string[];
    eligible_graduation_years: number[];
    max_active_backlogs: number;
    application_deadline: string;
};

export function getCoordinatorDrives(): Promise<JobDrive[]> {
    return apiRequest<JobDrive[]>("/coordinator/drives/");
}

export function createJobDrive(
    drive: NewJobDrive,
): Promise<JobDrive> {
    return apiRequest<JobDrive>("/coordinator/drives/", {
        method: "POST",
        body: JSON.stringify(drive),
    });
}

export function setCoordinatorDriveOpen(
    driveId: number,
    isOpen: boolean,
): Promise<JobDrive> {
    return apiRequest<JobDrive>(`/coordinator/drives/${driveId}/`, {
        method: "PATCH",
        body: JSON.stringify({ is_open: isOpen }),
    });
}

export function updateJobDrive(
    driveId: number,
    drive: NewJobDrive,
): Promise<JobDrive> {
    return apiRequest<JobDrive>(`/coordinator/drives/${driveId}/`, {
        method: "PATCH",
        body: JSON.stringify(drive),
    });
}

export function getCoordinatorApplications(): Promise<StudentApplication[]> {
    return apiRequest<StudentApplication[]>("/coordinator/applications/");
}

export function getCoordinatorStudentProfiles(): Promise<CoordinatorStudentProfile[]> {
    return apiRequest<CoordinatorStudentProfile[]>("/coordinator/students/");
}

export function setCoordinatorStudentVerification(
    profileId: number,
    isVerified: boolean,
): Promise<CoordinatorStudentProfile> {
    return apiRequest<CoordinatorStudentProfile>(
        `/coordinator/students/${profileId}/verification/`,
        {
            method: "PATCH",
            body: JSON.stringify({ is_verified: isVerified }),
        },
    );
}

export function updateApplicationStatus(
    applicationId: number,
    status: ApplicationStatus,
    note = "",
): Promise<StudentApplication> {
    return apiRequest<StudentApplication>(
        `/coordinator/applications/${applicationId}/status/`,
        {
            method: "PATCH",
            body: JSON.stringify({ status, note }),
        },
    );
}