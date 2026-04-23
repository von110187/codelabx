# CodeLabX

> An AI-powered code review and learning platform — write code, get instant AI feedback, run it live, and explore language tutorials, all in one place.

Built with a **React 19 / Vite** frontend and a **FastAPI** backend, CodeLabX integrates any OpenAI-compatible LLM for code review and AI chat, and uses **Piston** for safe, sandboxed code execution across 13+ languages.

---

## Features

| Feature | Description |
|---|---|
| **AI Code Review** | Submit code in any supported language and get a structured review: summary, annotated diff, refactored version, and inline change explanations |
| **AI Chat Assistant** | Ask follow-up questions about your review in a persistent chat session per review |
| **Live Code Execution** | Run code directly in the browser via Piston — no local runtime needed |
| **Tutorials** | Admin-managed tutorials per language, surfaced contextually by the AI assistant |
| **Auth System** | JWT-based auth with httpOnly cookies, registration, login, and password reset via email |
| **Admin Dashboard** | Manage users, reviews, and tutorials; view platform-wide stats |
| **Review History** | Searchable, paginated sidebar of all past reviews with month filtering |

---

## Tech Stack

**Frontend**
- [React 19](https://react.dev/) + [Vite 8](https://vitejs.dev/)
- [CodeMirror 6](https://codemirror.net/) — syntax-highlighted editor with 13+ language modes
- [React Router 6](https://reactrouter.com/)
- [marked](https://marked.js.org/) — Markdown rendering for AI output

**Backend**
- [FastAPI](https://fastapi.tiangolo.com/) — async Python web framework
- [SQLAlchemy](https://www.sqlalchemy.org/) — ORM (SQLite by default, PostgreSQL-ready)
- [Pydantic](https://docs.pydantic.dev/) — data validation and settings
- [python-jose](https://python-jose.readthedocs.io/) — JWT handling
- [httpx](https://www.python-httpx.org/) — async HTTP client for LLM calls

**Infrastructure**
- [Piston](https://github.com/engineer-man/piston) — sandboxed multi-language code execution

---

## Project Structure

```
codelabx/
├── backend/                        # FastAPI application
│   └── app/
│       ├── api/                    # Route handlers (thin — parse & delegate)
│       │   ├── auth.py             # Login, register, logout, password reset
│       │   ├── review.py           # Submit, fetch, search, delete reviews
│       │   ├── suggest.py          # AI chat / suggestion endpoints
│       │   ├── execute.py          # Code execution via Piston
│       │   ├── tutorials.py        # Tutorial CRUD (public + admin)
│       │   ├── admin.py            # Admin dashboard endpoints
│       │   └── user.py             # User profile endpoints
│       ├── core/
│       │   └── config.py           # Settings loaded from environment
│       ├── db/
│       │   └── database.py         # SQLAlchemy engine, session, Base
│       ├── models/                 # ORM models (SQLAlchemy)
│       │   ├── user.py
│       │   ├── review.py
│       │   └── tutorial.py
│       ├── schemas/                # Pydantic request/response schemas
│       │   ├── auth/
│       │   ├── review/
│       │   └── tutorial/
│       ├── services/               # Business logic layer
│       │   ├── ai/                 # LLM communication
│       │   ├── review/
│       │   ├── execution/
│       │   ├── auth_service.py
│       │   ├── suggest_service.py
│       │   └── language_service.py
│       └── repositories/           # Database access layer
│           ├── review_repository.py
│           ├── tutorial_repository.py
│           └── user_repository.py
│
├── frontend/                       # React 19 + Vite SPA
│   └── src/
│       ├── features/               # Feature-sliced modules
│       │   ├── admin/              # Admin dashboard (users, reviews, tutorials)
│       │   ├── auth/               # Login, register, forgot/reset password
│       │   ├── editor/             # CodeMirror editor + AI assistant panel
│       │   ├── review/             # Review sidebar + result panel
│       │   └── tutorials/          # Tutorial modal + AI suggestion hooks
│       ├── shared/                 # Reusable hooks, utils, components, context
│       └── App.jsx                 # Routes and top-level layout
│
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js 18+
- An OpenAI-compatible LLM endpoint (e.g. [LM Studio](https://lmstudio.ai/), [Ollama](https://ollama.com/), or any hosted API)
- Docker (for Piston code execution — optional but recommended)

---

### 1. Backend Setup

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Open .env and set SECRET_KEY and LLM_BASE_URL at minimum

# Start the backend
uvicorn app.main:app --reload --port 8000

# (First time only) Create an admin user
python create_admin.py
```

The API will be available at `http://localhost:8000`. Interactive docs at `http://localhost:8000/docs`.

---

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# (Optional) Configure environment — Vite proxy handles dev traffic by default
cp .env.example .env

# Start the dev server
npm run dev

# Build for production
npm run build
```

The frontend dev server runs at `http://localhost:8001`.

---

### 3. Piston Code Execution Engine

Piston runs code safely in isolated Docker containers. Skip this step if you don't need live code execution.

```bash
# 1. Install Docker Desktop
# Download from https://www.docker.com/products/docker-desktop/ and restart when prompted.
# Verify installation:
docker --version

# 2. Clone and start Piston
git clone https://github.com/engineer-man/piston.git
cd piston
docker-compose up -d api

# 3. Install the CLI and language runtimes
cd cli
npm install
npm audit fix --force
cd ..

# Install the languages you want to support
node cli/index.js ppman install python
node cli/index.js ppman install deno         # JavaScript
node cli/index.js ppman install typescript
node cli/index.js ppman install java
node cli/index.js ppman install kotlin
node cli/index.js ppman install gcc          # C / C++
node cli/index.js ppman install go
node cli/index.js ppman install rust
node cli/index.js ppman install php
node cli/index.js ppman install ruby
node cli/index.js ppman install mono         # C#
node cli/index.js ppman install bash
node cli/index.js ppman install swift

# Verify installed runtimes
node cli/index.js ppman list
```

Piston runs at `http://localhost:2000` by default. Make sure `PISTON_URL` in your `.env` points to it.

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure:

| Variable | Default | Description |
|---|---|---|
| `SECRET_KEY` | *(required)* | Long random string for JWT signing |
| `DATABASE_URL` | `sqlite:///./codelabx.db` | SQLAlchemy database URL |
| `LLM_BASE_URL` | `http://localhost:8080/v1` | OpenAI-compatible LLM endpoint |
| `LLM_MODEL` | `qwen3.5` | Model name to pass to the LLM |
| `LLM_TIMEOUT` | `120` | Request timeout in seconds |
| `PISTON_URL` | `http://localhost:2000/api/v2/execute` | Piston execution endpoint |
| `PISTON_TIMEOUT` | `10` | Piston request timeout in seconds |
| `MAX_EXECUTION_TIMEOUT` | `5` | Max seconds a user's code may run |
| `COOKIE_SECURE` | `false` | Set to `true` in production (HTTPS only) |
| `CORS_ORIGINS` | `http://localhost:5173,...` | Comma-separated list of allowed origins |
| `SMTP_HOST` | `smtp.example.com` | SMTP server for password reset emails |
| `SMTP_PORT` | `587` | SMTP port |
| `SMTP_USER` | | SMTP username |
| `SMTP_PASSWORD` | | SMTP password |
| `SMTP_FROM` | `noreply@yourdomain.com` | Sender address for auth emails |
| `FRONTEND_URL` | `http://localhost:5173` | Used to build password reset links |

---

## API Reference

All endpoints return JSON. Authentication uses **httpOnly JWT cookies**.

### Auth

| Method | Path | Description |
|---|---|---|
| `POST` | `/auth/register` | Create a new account |
| `POST` | `/auth/login` | Login and set session cookie |
| `POST` | `/auth/logout` | Clear session cookie |
| `GET` | `/auth/check` | Verify current session |
| `POST` | `/auth/forgot-password` | Send password reset email |
| `POST` | `/auth/reset-password` | Reset password with token |

### Reviews

| Method | Path | Description |
|---|---|---|
| `POST` | `/review/submit` | Submit code for AI review |
| `GET` | `/review/{id}/data` | Fetch a single review with chat context |
| `PATCH` | `/review/{id}/title` | Rename a review |
| `DELETE` | `/review/{id}` | Delete a review |
| `GET` | `/review/sidebar` | Paginated review list for sidebar |
| `GET` | `/review/search` | Search reviews by keyword or month |

### AI Chat & Execution

| Method | Path | Description |
|---|---|---|
| `POST` | `/suggest` | Ask a follow-up question (AI chat) |
| `GET` | `/suggest/history` | Fetch chat history |
| `DELETE` | `/suggest/history` | Clear chat history |
| `POST` | `/execute` | Execute code via Piston |

### Tutorials

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/tutorials` | List published tutorials (no content) |
| `GET` | `/api/tutorials/slugs` | Slug + title list for AI context |
| `GET` | `/api/tutorials/:slug` | Full tutorial with content |
| `GET` | `/api/tutorials/all` | All tutorials including drafts (admin) |
| `POST` | `/api/tutorials` | Create tutorial (admin) |
| `PUT` | `/api/tutorials/:id` | Update tutorial (admin) |
| `DELETE` | `/api/tutorials/:id` | Delete tutorial (admin) |

### User & Admin

| Method | Path | Description |
|---|---|---|
| `GET` | `/user/me` | Current user profile |
| `PATCH` | `/user/username` | Update username |
| `GET` | `/api/page-data` | Bootstrap data for the React SPA |
| `GET` | `/admin` | Dashboard stats (admin) |
| `GET` | `/admin/users` | All users (admin) |
| `PATCH` | `/admin/users/{id}` | Edit a user (admin) |
| `DELETE` | `/admin/users/{id}` | Delete a user (admin) |
| `GET` | `/admin/reviews` | All reviews (admin) |
| `GET` | `/admin/reviews/{id}` | Review detail (admin) |
| `DELETE` | `/admin/reviews/{id}` | Delete a review (admin) |
| `GET` | `/admin/suggestions` | All AI suggestions (admin) |

---

## Production Deployment

**1. Build the frontend:**
```bash
cd frontend
npm run build
```
The `dist/` folder is automatically served by FastAPI as a static SPA — the `spa_fallback` route in `main.py` handles client-side routing.

**2. Set production environment variables** in `backend/.env`:
- Generate a strong `SECRET_KEY`: `openssl rand -hex 32`
- Set `COOKIE_SECURE=true` (requires HTTPS)
- Update `CORS_ORIGINS` to your actual frontend domain
- Configure real SMTP credentials

**3. Run with a production ASGI server:**
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

**4. Database:** The default SQLite setup works for small deployments. For production at scale, update `DATABASE_URL` to a PostgreSQL connection string — SQLAlchemy handles the rest.
