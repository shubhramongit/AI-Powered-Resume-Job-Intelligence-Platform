# AI-Powered Resume & Job Intelligence Platform

Full-stack ATS screening and job-matching platform built with **React, Node.js, Express.js, PostgreSQL, and the Gemini LLM API**.

## Architecture
- **Hybrid Scoring Engine:** Combines deterministic regex-based skill extraction (`40%` weight) with Gemini structured JSON semantic evaluation (`60%` weight) for explainable ATS match scores.
- **Database Design:** Normalized PostgreSQL schema (`users` 1-to-many `analyses`) with `JSONB` storage for skill arrays, resume rewrites, and interview questions, indexed on `(user_id, created_at DESC)`.
- **Security:** Salted `bcryptjs` password hashing, stateless JWT authentication middleware, and Multer PDF MIME/size validation (`5MB` limit).

## Local Setup
1. Execute `server/schema.sql` in your PostgreSQL database.
2. Copy `server/.env.example` to `server/.env` and add your `DATABASE_URL`, `JWT_SECRET`, and `GEMINI_API_KEY`.
3. Start backend:
   ```bash
   cd server && npm install && npm run dev