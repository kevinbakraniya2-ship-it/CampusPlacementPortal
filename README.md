# Campus Placement Portal

A full-stack web app for managing campus job drives and student applications. Students can check drive eligibility and track their application progress. Placement coordinators can manage drives and review applicants.

## Demo



https://github.com/user-attachments/assets/5e030f00-4432-411d-932f-0637dd1bb6e5




## Main features

### Students
- Sign in with a student account.
- Browse job drives and see why they are eligible or ineligible.
- Apply to an eligible drive or withdraw an application.
- Follow application status and its history.

### Placement coordinators
- Create, edit, open, and close job drives.
- Review applicants and filter by drive, status, and student branch.
- Update applications through the status pipeline.
- Add a note to a status change; changes are recorded in application history.

### Project foundations
- Role-based API permissions.
- PostgreSQL database.
- Docker Compose setup for the full app.
- Backend tests, frontend production build, and GitHub Actions checks.

## Demo walkthrough

Use fictional accounts and student details for a safe demo.

1. Sign in as a coordinator and create a job drive.
2. Review the student profile verification queue and verify a synthetic profile.
3. Sign in as that student and check drive eligibility and its reasons.
4. Apply to an eligible drive and review its status/history.
5. Sign in as coordinator to filter applicants, update a status, and export the filtered list as CSV.

## Application flow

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

## System overview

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

## Technology

- **Frontend:** React, TypeScript, Vite
- **Backend:** Python, Django REST Framework
- **Database:** PostgreSQL
- **Local environment:** Docker Compose
- **Automation:** GitHub Actions

## Run locally on Windows

You need Git and Docker Desktop installed and running.

1. Clone the repository and enter its folder:

   ```cmd
   git clone https://github.com/kevinbakraniya2-ship-it/CampusPlacementPortal.git
   cd CampusPlacementPortal
   ```

2. Make a private local settings file:

   ```cmd
   copy .env.example .env
   ```

   Keep `.env` on your computer. Do not commit it or share its secret values.

3. Build and start the app:

   ```cmd
   docker compose up --build -d
   ```

4. Create the database tables:

   ```cmd
   docker compose exec backend python manage.py migrate
   ```

5. Create a Django admin account:

   ```cmd
   docker compose exec backend python manage.py createsuperuser
   ```

6. Open the app:

   - Frontend: <http://127.0.0.1:5173/>
   - Django admin: <http://127.0.0.1:8000/admin/>
   - API health: <http://127.0.0.1:8000/api/health/>

## Create demo accounts

Use fictional demo details only.

1. Sign in to Django admin with the admin account you created.
2. Under **Groups**, create groups named `Student` and `Placement Coordinator`.
3. Create a coordinator user and add it to `Placement Coordinator`.
4. Create a student user, add it to `Student`, and create that user's **Student profile** with synthetic branch, graduation year, CGPA, and backlog values.
5. Sign in to the portal with either account. Coordinators can create a drive from their dashboard.

The portal does not include shared demo passwords. Create your own local accounts.

## Run checks

From the project root, run:

```cmd
docker compose exec backend python manage.py check
docker compose exec backend python manage.py test api
docker compose exec frontend npm run build
```

GitHub Actions runs backend checks/tests and the frontend build for pushes and pull requests.

## Development setup note

The included Docker Compose setup is for local development and demos. It runs Django's development server and Vite's development server; it is not a production deployment configuration. A public deployment needs production server settings, HTTPS, and deployment-specific secrets.

## Project structure

- `backend/api/` — data models, eligibility rules, API endpoints, permissions, and backend tests.
- `backend/config/` — Django project settings and URL configuration.
- `frontend/src/` — React pages, dashboard components, and API client.
- `.github/workflows/` — automated GitHub Actions checks.
- `docker-compose.yml` — starts PostgreSQL, Django API, and the frontend together.

## Privacy and scope

Use synthetic student data in demos. Do not commit real student information, passwords, secret keys, or personal resumes to this public repository.

Resume-to-job skill matching is not part of this MVP. It is a possible later feature and will not automatically reject candidates.
