# Campus Placement Portal

Beginner-friendly starter for a single-college placement portal.

## Local setup

From the project root, create your private local settings file:

    copy .env.example .env

Start PostgreSQL:

    docker compose up -d db

Set up and start the Django API:

    cd backend
    python -m venv .venv
    .venv\Scripts\activate
    pip install -r requirements.txt
    python manage.py migrate
    python manage.py runserver

In a second terminal, start the frontend:

    cd C:\DjangoProjects\CampusPlacementPortal\frontend
    npm ci
    npm run dev

Health endpoint: http://127.0.0.1:8000/api/health/

Use fictional student details only. Do not add real resumes or personal student data to a public demo. Resume matching is planned for a later version and will not automatically reject candidates.
