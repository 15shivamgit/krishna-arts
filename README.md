# Krishna Arts

Online store and gallery for handmade gold foil paintings. One Next.js + TypeScript app (store, admin panel, API) with MySQL, following the Kratavo project.

Project docs are in `docs/` (start with `docs/README.md`). Current phase: see `docs/tasks/`.

## Requirements
- Node 22 or newer (this machine: Node 24, see `.nvmrc`)
- MySQL 8 (this machine: MySQL 8.4 service `MySQL84` on port 3306)

## Setup
1. `npm install` (also generates the Prisma client)
2. Copy `.env.example` to `.env` and fill `DATABASE_URL` / `SHADOW_DATABASE_URL` (user, password). Create both databases once:
   ```sql
   CREATE DATABASE krishna_arts CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE krishna_arts_shadow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
3. `npm run db:check` should print the MySQL version.
4. `npm run dev` and open http://localhost:3000 (Hindi: http://localhost:3000/hi). The home page shows "Server and database are running."

## Scripts
| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` / `npm test` | Checks (all must pass before a phase is done) |
| `npm run format` | Prettier |
| `npm run db:check` | Test the MySQL connection |

## Folders
`src/app` pages and API routes, `src/components` UI, `src/lib` helpers, `src/i18n` English/Hindi text, `prisma` database schema, `public/brand` logo files, `tests` unit tests.
