# GiveBlood Backend (Node.js + Express + MySQL)

> **Archived.** New work uses **Supabase** — see [`supabase/README.md`](../supabase/README.md). This Express server is kept for reference only.

API server for the GiveBlood platform. Routes match [`docs/giveblood_openapi.yaml`](../docs/giveblood_openapi.yaml) and [`planning.md`](../planning.md).

**Base URL:** `http://localhost:8000/api/v1`

## Quick start

### 1. Start MySQL / MariaDB

**Option A — XAMPP (already on many Windows dev machines)**

1. Open **XAMPP Control Panel**
2. Click **Start** next to **MySQL**
3. Port **3306** must be listening

**Option B — Docker**

```bash
cd backend
docker compose up -d
```

**Option C — MySQL 8 installer**

```powershell
winget install Oracle.MySQL --accept-package-agreements --accept-source-agreements
```

Then start the MySQL Windows service from Services (`services.msc`).

### 1b. Create database + user

From `backend/` (uses root with empty password — XAMPP default):

```powershell
powershell -ExecutionPolicy Bypass -File scripts/setup-mysql.ps1
```

Or manually in phpMyAdmin / mysql CLI:

```sql
CREATE DATABASE giveblood CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'giveblood'@'localhost' IDENTIFIED BY 'giveblood';
GRANT ALL PRIVILEGES ON giveblood.* TO 'giveblood'@'localhost';
FLUSH PRIVILEGES;
```

Credentials must match `backend/.env` (`DB_USER=giveblood`, `DB_PASSWORD=giveblood`).

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` if your MySQL credentials differ. Set a strong `JWT_SECRET` for production.

### 3. Install & set up database

```bash
npm install
npm run db:setup
```

This runs migrations and seeds 11 hospitals, demo donor, staff, and admin accounts.

**Schema note:** Blood types live in a `blood_types` lookup table. Each **donor** has a `blood_type_id` foreign key (belongsTo / hasOne). The API still returns string codes like `"O+"` — unchanged from OpenAPI.

If you already ran an older schema with ENUM columns, reset and reseed:

```bash
npm run db:reset
```

### 4. Run the API

```bash
npm run dev
```

### 5. Connect the frontend

In the frontend repo root, create `.env.local`:

```env
NEXT_PUBLIC_USE_MOCKS=false
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
```

Then `npm run dev` in the frontend folder.

## Implemented endpoints (MVP slice)

| Method | Path | Status |
|--------|------|--------|
| GET | `/health` | Ready |
| POST | `/auth/donor/otp/send` | Ready |
| POST | `/auth/donor/otp/verify` | Ready |
| POST | `/auth/donor/logout` | Ready |
| POST | `/donors` | Ready |
| GET/PUT | `/donors/me` | Ready |
| PUT | `/donors/me/availability` | Ready |
| GET | `/donors/me/donations` | Ready |
| GET | `/donor/requests/active` | Ready |
| GET | `/donor/requests/{id}` | Ready |
| POST | `/donor/requests/{id}/respond` | Ready |
| POST | `/auth/staff/login` | Ready |
| POST | `/auth/staff/logout` | Ready |
| POST/GET | `/requests` | Ready |
| GET | `/requests/{id}` | Ready |
| PUT | `/requests/{id}/status` | Ready |
| POST | `/requests/{id}/expand` | Ready |
| GET | `/requests/{id}/responses` | Ready |
| GET | `/centres` | Ready |

All other OpenAPI routes return `501` until implemented.

Re-run `npm run db:seed` to load demo blood requests **101** (O+ critical) and **102** (any/urgent) for the donor dashboard.

## Demo accounts (after seed)

| Role | Login | Password |
|------|-------|----------|
| Donor | Phone `+2207654321` | OTP logged to console in dev |
| Staff | `staff@efsth.gm` | `password` |
| Admin | `admin@giveblood.gm` | `password` |

In development, OTP codes are printed to the terminal: `[OTP] +2207654321 → 123456`

Optional: set `DEV_OTP=482910` in `.env` for a fixed code (matches MSW mock).

## Project structure

```
backend/
  src/
    app.ts              Express app + middleware
    index.ts            Entry point
    config/env.ts       Environment validation
    db/                 Schema, migrate, seed
    routes/             One file per OpenAPI group
    services/           Business logic
    middleware/         Auth + error envelope
    lib/                JWT, errors, response helpers
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start with hot reload (tsx) |
| `npm run build` | Compile TypeScript |
| `npm run db:migrate` | Apply `schema.sql` |
| `npm run db:seed` | Seed hospitals + demo data |
| `npm run db:reset` | Drop all tables, recreate schema, seed |
| `npm run db:setup` | Migrate + seed |

## Next slices (see planning.md)

1. Admin stats + donor management
2. BullMQ notifications + Twilio webhook
3. Response tracking (`/responses/{id}/arrived`, `/donated`)
