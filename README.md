# Campus Placement Portal

A full-stack web application for managing campus job drives, student eligibility verification, and application tracking with role-based access control.

[![Checks](https://github.com/kevinbakraniya2-ship-it/CampusPlacementPortal/actions/workflows/checks.yml/badge.svg)](https://github.com/kevinbakraniya2-ship-it/CampusPlacementPortal/actions)
![React](https://img.shields.io/badge/React-TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black)
![Django](https://img.shields.io/badge/Django-REST_Framework-092E20?style=flat-square&logo=django)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)

---

## Demo

https://github.com/user-attachments/assets/5e030f00-4432-411d-932f-0637dd1bb6e5

---

## Main Features

### Students
- Sign in with role-based token authentication.
- Browse job drives with server-side academic eligibility checks and clear ineligibility reasons.
- Apply to eligible drives or withdraw existing applications.
- Track application status updates and full status history logs.

### Placement Coordinators
- Create, edit, open, and close job drives.
- Review and verify student profiles in the verification queue.
- Filter applicants by drive, status, and student branch, and export filtered lists as CSV.
- Update application statuses with audit notes recorded in application history.

### Engineering & Testing
- Role-based API permissions (`Student` and `Placement Coordinator`).
- PostgreSQL persistence with Docker Compose orchestration.
- **39 passing backend API tests**, frontend production build checks, and **GitHub Actions CI**.

---

## Demo Walkthrough

Use fictional accounts and synthetic student details for a safe demo:

1. Sign in as a **Placement Coordinator** and create a job drive.
2. Review the student profile verification queue and verify a synthetic student profile.
3. Sign in as that **Student** and inspect drive eligibility and its reasons.
4. Apply to an eligible drive and view its status/history.
5. Sign in as **Coordinator** to filter applicants, update a status with a note, and export the filtered list as CSV.

---

## Application Flow

```mermaid
flowchart TD
    A[Sign in] --> B{Account role}
    B -->|Student| C[Browse job drives]
    C --> D[Check eligibility and reasons]
    D --> E{Eligible?}
    E -->|Yes| F[Apply or withdraw]
    E -->|No| G[Read eligibility reasons]
    F --> H[Track application status and history]
    B -->|Coordinator| I[Create or manage drives]
    I --> J[Review and filter applicants]
    J --> K[Update status and add a note]
    K --> H
```

## System Overview

```mermaid
flowchart LR
    U[Student or coordinator] --> W[React and TypeScript]
    W -->|Token-authenticated API requests| A[Django REST Framework]
    A --> P{Role permissions}
    P --> S[Eligibility and application workflow]
    P --> C[Drive and applicant management]
    S --> D[(PostgreSQL)]
    C --> D
    A --> H[Application status history]
    H --> D
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Backend | Python, Django REST Framework |
| Database | PostgreSQL |
| Containerization | Docker, Docker Compose |
| CI/CD | GitHub Actions |

---

## Run Locally on Windows

Prerequisites: **Git** and **Docker Desktop** installed and running.

1. **Clone the repository:**
   ```cmd
   git clone https://github.com/kevinbakraniya2-ship-it/CampusPlacementPortal.git
   cd CampusPlacementPortal
   ```

2. **Create your local environment file:**
   ```cmd
   copy .env.example .env
   ```
   > Keep `.env` local; do not commit it or share secret values.

3. **Build and start the services:**
   ```cmd
   docker compose up --build -d
   ```

4. **Run database migrations:**
   ```cmd
   docker compose exec backend python manage.py migrate
   ```

5. **Create a Django admin account:**
   ```cmd
   docker compose exec backend python manage.py createsuperuser
   ```

6. **Open the application:**
   - **Frontend:** http://127.0.0.1:5173/
   - **Django Admin:** http://127.0.0.1:8000/admin/
   - **API Health:** http://127.0.0.1:8000/api/health/

---

## Create Demo Accounts

Use fictional demo details only (no shared demo passwords are included):

1. Sign in to Django Admin (`/admin/`).
2. Under **Groups**, create `Student` and `Placement Coordinator`.
3. Create a coordinator user and assign it to `Placement Coordinator`.
4. Create a student user, assign it to `Student`, and create their **Student profile** with synthetic branch, graduation year, CGPA, and backlog values.
5. Sign in to the frontend portal with either account.

---

## Run Checks & Tests

```cmd
docker compose exec backend python manage.py check
docker compose exec backend python manage.py test api
docker compose exec frontend npm run build
```

GitHub Actions automatically runs backend checks/tests (39 API tests) and the frontend production build on pushes and pull requests.

---

## Project Structure

- `backend/api/` — data models, eligibility rules, API endpoints, permissions, and backend tests.
- `backend/config/` — Django project settings and URL configuration.
- `frontend/src/` — React pages, dashboard components, and API client.
- `.github/workflows/` — automated GitHub Actions checks.
- `docker-compose.yml` — orchestrates PostgreSQL, Django API, and the React frontend.

---

## Notes & Scope

- **Development setup:** The included Docker Compose configuration runs Django and Vite development servers for local demos; production deployment requires production WSGI/ASGI settings, HTTPS, and managed secrets.
- **Privacy:** Use synthetic student data in demos. Do not commit real student details, passwords, or personal resumes.

---

## Author

**Kevinkumar Bakraniya**
- GitHub: [@kevinbakraniya2-ship-it](https://github.com/kevinbakraniya2-ship-it)
- LinkedIn: [linkedin.com/in/kevin-bakraniya](https://www.linkedin.com/in/kevin-bakraniya/)
