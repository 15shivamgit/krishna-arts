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
4. `npm run db:migrate` creates the tables, `npm run db:seed` adds the admin, settings and sample data (safe to run again).
5. `npm run dev` and open http://localhost:3000 (Hindi: http://localhost:3000/hi). The home page shows "Server and database are running."

### Development logins (seeded, development only)
- Admin: `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `.env`
- Customers: `asha.dev@example.com`, `rohan.dev@example.com`, `anita.dev@example.com`, same password as the admin

Sample paintings, banners, media and testimonials are marked "(Sample)" / "[Sample]"; the owners replace them in the admin panel.

## Scripts
| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` / `npm test` | Checks (all must pass before a phase is done) |
| `npm run format` | Prettier |
| `npm run db:check` | Test the MySQL connection |
| `npm run db:migrate` / `npm run db:deploy` | Apply migrations (development / production) |
| `npm run db:seed` | Add missing seed data; never overwrites |
| `npm run db:reset` | Development only: drop everything, migrate, seed again |
| `npm run db:studio` | Browse the database in the browser (Prisma Studio) |
| `npm run db:placeholders` | Regenerate the sample images in `public/placeholders` |

## Folders
`src/app` pages and API routes, `src/components` UI, `src/lib` helpers, `src/i18n` English/Hindi text, `src/services` business logic, `prisma` schema, migrations and seed, `public/brand` logo files, `public/placeholders` sample images, `tests` unit and database tests, `deploy` server scripts.

## Hosting
Production runs on one Linux server (Node 22, PM2, Nginx, MySQL), for now an Oracle Cloud Always Free machine: see `docs/guides/05-oracle-cloud.md`. Updates: `bash ~/krishna-arts/deploy/deploy.sh` on the server.
