# Coding Standards

## General
- Language: JavaScript (ES modules). Keep code simple and readable.
- Small files, small functions, clear names. Comment only the "why".
- Never hardcode secrets. Use `.env` and provide `.env.example`.

## Frontend (React + Vite + Tailwind)
- Functional components and hooks only.
- Folders: `pages/`, `components/`, `hooks/`, `context/`, `services/` (API calls), `i18n/`.
- All visible text goes through i18n (English + Hindi). No hardcoded strings.
- Mobile-first. Test at 360px width first.
- Show loading and error states on every data fetch.

## Backend (Node + Express + MySQL)
- Structure: `routes/` -> `controllers/` -> `models/` (or ORM), plus `middleware/`, `config/`.
- Validate every input (Zod or Joi). Use parameterized queries or ORM.
- Consistent JSON response: `{ success, data, message }`.
- Auth: JWT + bcrypt. Admin routes use role middleware.

## Git
- Branch per phase. Commit message format: `feat: ...`, `fix: ...`, `docs: ...`.
