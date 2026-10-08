# Krishna Arts

Online store for handmade gold foil paintings. Project docs are in `docs/` (start with `docs/README.md`).

## Requirements
Node 20+, MySQL 8 (this machine uses port 3307).

## Setup
1. Server: `cd server`, copy `.env.example` to `.env`, set `DATABASE_URL` (user, password, port).
2. Create tables: `npx prisma db push`
3. Load sample data: `mysql -uroot -p -P3307 krishna_arts < ../database/seed.sql`
4. Start API: `npm run dev` (http://localhost:5000)
5. Client: `cd client`, `npm install`, `npm run dev` (http://localhost:5173)

The home page shows "Server and database are running" when everything is connected.

`database/schema.sql` is the same schema as `server/prisma/schema.prisma`, for reference. If they differ, Prisma is the source of truth.
