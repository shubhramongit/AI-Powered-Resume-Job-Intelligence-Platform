# AI-Powered Resume & Job Intelligence Platform

A full-stack ATS screening and resume-to-job matching web application built with **React, Node.js, Express.js, PostgreSQL, and the Google Gemini API**.

Most resume checkers rely purely on rigid keyword matching (which misses context) or purely on an LLM prompt (which produces inconsistent scores). This platform combines a deterministic skill-extraction engine with structured LLM evaluation to generate transparent match scores, concrete skill gaps, rewrite suggestions, and targeted interview questions—persisted per user in PostgreSQL across sessions.

---

## Key Features

- **Hybrid ATS Scoring Engine:** Calculates a weighted overall match score using `40%` deterministic keyword coverage and `60%` LLM semantic role fit.
- **PDF & Raw Text Ingestion:** Accepts uploaded PDF resumes (up to 5 MB, parsed in-memory via `multer` and `pdf-parse`) or directly pasted resume text.
- **Actionable Feedback & Interview Prep:** Returns matched vs. missing skills, role-specific resume rewrite suggestions, and 5 targeted technical interview questions per job description.
- **Dedicated History & Resume Reuse:** Persists all uploaded resumes and evaluations in PostgreSQL across logins. Users can search past analyses by role or filename, preview extracted resume text, reopen full reports, delete records, or reuse a saved resume against a new job description without re-uploading.
- **Account Authentication & Duplicate-Email Protection:** Implements registration and login with salted `bcryptjs` hashing, normalized email uniqueness validation (application-level check + PostgreSQL `UNIQUE` constraint), and 7-day JWT Bearer tokens.
- **Dark & Light Mode:** Persistent theme switcher powered by CSS custom properties (`data-theme`) and `localStorage`, available on both the authentication screen and dashboard.
- **Graceful LLM Fallback:** Automatically falls back to deterministic scoring and structured feedback if the Gemini API key is missing, rate-limited, or unreachable.

---

## How the Analysis Pipeline Works

```text
Resume (PDF / Text / Reused History) + Job Description
        │
        ▼
[1. Text Extraction] ──► pdf-parse extracts raw text from uploaded PDF buffer
        │
        ▼
[2. Rule-Based Engine] ──► Word-boundary regex extracts matched & missing skills (40% weight)
        │
        ▼
[3. Gemini LLM Service] ──► Evaluates context, generates summary, rewrites & 5 Qs in strict JSON (60% weight)
        │
        ▼
[4. PostgreSQL Persistence] ──► Stores scores, raw text & JSONB insights linked to authenticated user
```

**Scoring Formula:**
`Overall Score = round((Keyword Score × 0.40) + (LLM Semantic Score × 0.60))`

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, CSS3 (CSS Variables for Dark/Light theming) |
| **Backend** | Node.js, Express.js (ES Modules), Multer, `pdf-parse` |
| **Database** | PostgreSQL (`pg` connection pool, `JSONB`, composite indexing) |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| **AI Integration** | Google GenAI SDK (`@google/genai`) with structured JSON output |

---

## Project Structure

```text
AI-Powered-Resume-Job-Intelligence-Platform/
├── server/
│   ├── schema.sql                  # PostgreSQL tables & composite index
│   ├── .env.example                # Environment variable template
│   └── src/
│       ├── index.js                # Express app entry point & error handler
│       ├── db.js                   # PostgreSQL connection pool
│       ├── middleware/
│       │   └── auth.js             # JWT verification middleware
│       ├── routes/
│       │   ├── auth.js             # Register (with duplicate-email check) & login endpoints
│       │   └── analysis.js         # PDF parsing, hybrid pipeline, resume reuse & CRUD history
│       └── services/
│           ├── ruleEngine.js       # Deterministic skill catalog & keyword scorer
│           └── llmService.js       # Gemini structured JSON client + fallback logic
└── client/
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx                 # Auth UI, Analyzer, History tab, Reuse flow & theme toggle
        └── styles.css              # Dark/Light CSS tokens & responsive layout
```

---

## Database Design

The PostgreSQL schema (`server/schema.sql`) uses two normalized tables with a one-to-many relationship:

- **`users`**: Stores `id`, `name`, unique `email`, `password_hash`, and `created_at`.
- **`analyses`**: References `users(id)` with `ON DELETE CASCADE`, storing `job_title`, `resume_filename`, `resume_text`, `job_description`, numeric scores (`keyword_score`, `semantic_score`, `overall_score`), and `JSONB` columns (`matched_skills`, `missing_skills`, `suggestions`, `interview_questions`).
- **Indexing**: Composite index `idx_analyses_user_created ON analyses (user_id, created_at DESC)` optimizes per-user history queries sorted by most recent analysis.

---

## API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check for the API server |
| `POST` | `/api/auth/register` | Public | Create a new user account (returns `409` if email already exists) and issue JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user credentials and return JWT |
| `POST` | `/api/analyses` | Bearer JWT | Upload PDF (`multipart/form-data`), paste text, or reuse saved resume + JD and run hybrid analysis |
| `GET` | `/api/analyses` | Bearer JWT | Fetch all past analyses and saved resume text for the logged-in user |
| `DELETE` | `/api/analyses/:id` | Bearer JWT | Delete a specific analysis belonging to the logged-in user |

---

## Local Setup

### Prerequisites
- Node.js (v20+ recommended)
- A PostgreSQL instance (local PostgreSQL or cloud-hosted like [Neon](https://neon.tech))
- A Gemini API key from [Google AI Studio](https://aistudio.google.com) *(optional — the rule-based fallback still runs without it)*

### 1. Clone the Repository
```bash
git clone [https://github.com/shubhramongit/AI-Powered-Resume-Job-Intelligence-Platform.git](https://github.com/shubhramongit/AI-Powered-Resume-Job-Intelligence-Platform.git)
cd AI-Powered-Resume-Job-Intelligence-Platform
```

### 2. Initialize the Database
Run the SQL statements inside `server/schema.sql` using `psql` or your database provider's SQL Editor to create the `users` and `analyses` tables.

### 3. Configure Environment Variables
Copy `server/.env.example` to `server/.env` and fill in your credentials:

| Variable | Description | Example |
| :--- | :--- | :--- |
| `PORT` | Backend server port | `5000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host/db?sslmode=require` |
| `JWT_SECRET` | Random secret key for signing JWTs | `your_long_random_secret_string` |
| `GEMINI_API_KEY` | Google AI Studio API key | `AIza...` |
| `GEMINI_MODEL` | Gemini model identifier | `gemini-3.5-flash-lite` |
| `CLIENT_URL` | Frontend origin for CORS | `http://localhost:5173` |

### 4. Start the Backend Server
```bash
cd server
npm install
npm start
```
The API will start at `http://localhost:5000`.

### 5. Start the Frontend Client
Open a second terminal from the project root:
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Planned Improvements

- Containerize frontend and backend with Docker Compose for one-command local startup.
- Add PDF/CSV export for analysis reports and side-by-side comparison across multiple resume versions.
- Implement rate limiting and schema validation middleware (`express-rate-limit` / `zod`) for production hardening.