# Krishna Arts

Online store for handmade gold foil paintings. Project docs are in `docs/` (start with `docs/README.md`).

## Status
The project is moving from React (Vite) + Express to Next.js + TypeScript, following the Kratavo project (see `docs/specs/DECISIONS.md`, 2026-10-16). The new Phase 1 is in `docs/tasks/phase-1.md`.

The old `client/`, `server/` and `database/` folders are from the first Phase 1 and will be deleted when the new app runs. Until then their setup is:
1. `cd server`, copy `.env.example` to `.env`, set `DATABASE_URL` (this machine: MySQL on port 3307), `npx prisma db push`, `npm run dev`
2. `cd client`, `npm install`, `npm run dev` (http://localhost:5173)
