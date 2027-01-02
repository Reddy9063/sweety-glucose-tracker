# Sweety — Daily Blood Glucose Tracker

Sweety is a calm, full-stack personal blood glucose logging and reporting web application built with **React**, **TypeScript**, **Express**, and **PostgreSQL**. It organizes daily readings into four consistent time slots (**Morning (fasting)**, **After breakfast**, **After lunch**, **After dinner**), enforces whole-number `40–600 mg/dl` validation and strict per-user data isolation at every layer, and turns recorded logs into clear descriptive summaries.

> **Disclaimer:** Sweety is strictly a personal record-keeping application. It never infers medical risk categories or diagnoses from glucose values. All demo screenshots and seeded accounts use **100% synthetic data**.

---

## 1. Product Overview & Problem Statement

Many people tracking blood glucose rely on notebooks, spreadsheets, or cluttered apps that mix logging with noisy alerts. Those tools make it hard to:
- Consistently capture four daily time slots without accidentally logging duplicates for the same slot and day.
- Keep entries separated safely per user account.
- Quickly compare **today's** entries, **month-to-date** progress, and the **previous calendar month** without manual spreadsheet math or timezone off-by-one bugs.

**Sweety** solves this with a restrained, accessible healthcare interface backed by a validated REST API and a strongly constrained PostgreSQL schema.

---

## 2. Screenshots & Feature Walkthrough

### Sign in (Desktop & Mobile — Interactive 3D Glucose Meter Hero)
Balanced split layout featuring a lazy-loaded, procedural **Three.js / React Three Fiber** glucose meter with a sliding test strip, gold contact traces, floating glossy teardrop, soft studio contact shadows, entrance assembly, and pointer parallax. Falls back seamlessly to a matching crisp SVG illustration if WebGL is unavailable.

![Sweety Login Page with 3D Glucose Meter](docs/screenshots/login-desktop.png)

<p align="center">
  <img src="docs/screenshots/login-3d-mobile.png" alt="Sweety Mobile Login with 3D Meter" width="290" />
</p>

### Chapter 1 — Enter the Lab (Authenticated Hero)
A single persistent scroll-choreographed **Three.js / React Three Fiber** canvas opens seamlessly from login into a deep midnight-teal (`#092D32`) laboratory. The tactile matte-ivory glucose meter floats above a sculptural graphite/ivory/copper pedestal with the user's **latest actual reading** and slot overlaid in accessible HTML, plus immediate **Log a reading** and **Skip intro** actions.

![Sweety Living Glucose Lab — Chapter 1](docs/screenshots/lab-ch1-desktop.png)

### Chapter 2 — The Four Moments
Scrolling smoothly orbits the camera around the meter to reveal a curved track with four clickable sculptural markers (**Morning (fasting)**, **After breakfast**, **After lunch**, **After dinner**). Logged moments illuminate in jade/copper while empty slots stay outlined. Saving a reading launches a luminous jade pulse along a 3D Bezier arc into the meter.

![Sweety Living Glucose Lab — Chapter 2](docs/screenshots/lab-ch2-desktop.png)

### Chapter 3 — From Sample to Story & Chapter 4 — Report Observatory
The meter gracefully recedes while an abstract droplet disperses into luminous points derived from **real logged readings**, settling into a calm constellation arc behind the dark-teal **Report Observatory** featuring one prominent 1-decimal **Average** alongside **Highest**, **Lowest**, and **Count**.

![Sweety Living Glucose Lab — Chapter 3](docs/screenshots/lab-ch3-desktop.png)

![Sweety Living Glucose Lab — Chapter 4](docs/screenshots/lab-ch4-desktop.png)

### Mobile Living Lab & History / Log Views
<p align="center">
  <img src="docs/screenshots/overview-mobile.png" alt="Sweety Living Lab Mobile" width="300" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/login-desktop.png" alt="Sweety Midnight-Teal Login" width="460" />
</p>

### Readings History & Log Dialog (Desktop)
Search notes/values/dates, filter by time slot or date range, sort by date or value, paginate results, export filtered CSV, and add or edit entries through a keyboard-accessible Radix dialog with inline `40–600 mg/dl` validation.

![Sweety Readings Desktop](docs/screenshots/readings-desktop.png)

![Sweety Log Reading Dialog](docs/screenshots/log-dialog-desktop.png)

### Reports — Daily, Month-to-Date & Monthly / Previous Calendar Month (Desktop)
Segmented tabs switch between **Daily**, **Month-to-Date**, and **Monthly (Previous)** reports, showing four descriptive metric cards (**Average** rounded to 1 decimal, **Lowest**, **Highest**, **Reading count**), an accessible Recharts trend chart with interactive tooltips, a daily readings list (on **Daily**), and a per-slot breakdown table (stacked cards on mobile to avoid horizontal overflow).

![Sweety Month-to-Date Report](docs/screenshots/reports-mtd-desktop.png)

![Sweety Daily Report](docs/screenshots/reports-daily-desktop.png)

---

## 3. Technology Stack

| Layer | Technology | Why it was chosen |
| --- | --- | --- |
| Frontend | **React 19**, **Vite 6**, **TypeScript** | Fast HMR, strict type safety across API contracts, and a clean component model. |
| Styling & UI | **Tailwind CSS v4**, **Radix UI** (`Dialog`, `AlertDialog`, `Select`, `Tabs`, `Label`), **class-variance-authority** | Custom warm alabaster & sage-teal token system with accessible keyboard focus traps, ARIA semantics, and crisp cross-browser dropdown rendering. |
| Motion & Data Viz | **Framer Motion**, **Recharts**, **Lucide React** | Subtle purposeful transitions honoring `prefers-reduced-motion`, responsive SVG trend charts, and consistent iconography. |
| 3D Visuals | **Three.js**, **React Three Fiber v9**, **Drei v10** | Procedural tactile glucose meter, test strip, droplet, and 4-slot progress orb with matte studio materials, local procedural lighting (`Lightformer`, zero external HDR fetches), lazy code-splitting, and graceful static SVG fallbacks. |
| Backend | **Node.js 20+**, **Express 4**, **TypeScript** | Lightweight, explicit REST architecture with clean middleware composition (`helmet`, `cors`, `express-rate-limit`, `cookie-parser`). |
| Validation | **Zod** | Single authoritative runtime schema validation for env vars, request bodies, query params, and UUID path params. |
| Auth & Security | **bcryptjs**, **jsonwebtoken** (HS256) | Pure-JS password hashing (no native build issues) + signed JWT accepted via both `HttpOnly` cookie and `Authorization: Bearer` header. |
| Database | **PostgreSQL** (`pg`) | Relational integrity (`CHECK`, `UNIQUE`, `FOREIGN KEY ON DELETE CASCADE`), pure `DATE` column handling, and fast SQL aggregations. |
| API Docs | **OpenAPI 3.0.3** (`docs/openapi.yaml`) + **Swagger UI** | Interactive API explorer served live at `/api/docs`. |
| Testing | **Vitest** + **Supertest** | Fast unit and end-to-end API integration tests running against a dedicated real PostgreSQL `*_test` database. |

---

## 4. Architecture

```mermaid
flowchart LR
  subgraph Client["React Client (Vite :5173)"]
    UI["Pages & Components\nOverview / Readings / Reports"]
    API["Typed Fetch Wrapper\n(credentials: include)"]
    UI --> API
  end

  subgraph Server["Express API (:4000)"]
    MW["Helmet, CORS, Rate Limit,\nAuth (Cookie or Bearer), Zod"]
    SVC["Domain Services\nauth / readings / reports"]
    DOCS["Swagger UI (/api/docs)\n& OpenAPI YAML"]
    MW --> SVC
  end

  subgraph DB["PostgreSQL"]
    USERS["users"]
    READINGS["glucose_readings\nUNIQUE(user_id, reading_date, time_slot)"]
    USERS -->|"1 : N (CASCADE)"| READINGS
  end

  API -->|"REST JSON / HTTP"| MW
  SVC -->|"Parameterized SQL (pg Pool)"| DB
```

---

## 5. Project Folder Structure

```text
sweety-glucose-tracker/
├── package.json                          # npm workspaces root scripts
├── tsconfig.base.json                    # Shared strict TypeScript compiler settings
├── .env.example                          # Template for local environment variables
├── .gitignore                            # Excludes .env, node_modules, dist, .pgdata, dumps
├── docs/
│   ├── openapi.yaml                      # Synchronized OpenAPI 3.0.3 specification
│   └── screenshots/                      # Real captured desktop & mobile UI screenshots
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── src/
│   │   ├── index.ts                      # HTTP server bootstrap & graceful shutdown
│   │   ├── app.ts                        # Express app factory (exported for Supertest)
│   │   ├── config/env.ts                 # Zod-validated environment configuration
│   │   ├── db/
│   │   │   ├── pool.ts                   # pg Pool + DATE (OID 1082) string parser
│   │   │   ├── migrate.ts                # Transactional SQL migration runner
│   │   │   ├── migrations/
│   │   │   │   └── 001_initial_schema.sql
│   │   │   └── seed.ts                   # Idempotent synthetic demo user & 65-day history
│   │   ├── middleware/
│   │   │   ├── auth.ts                   # Verifies JWT from Bearer header or HttpOnly cookie
│   │   │   ├── validate.ts               # Zod params/query/body middleware
│   │   │   └── errorHandler.ts           # Maps AppError, ZodError, and PG error codes
│   │   ├── validators/                   # Zod schemas (auth, readings, reports)
│   │   ├── services/                     # Business logic & parameterized SQL queries
│   │   ├── routes/                       # Express routers (auth, readings, reports, docs)
│   │   ├── types/domain.ts               # Shared backend domain types
│   │   └── utils/
│   │       ├── date.ts                   # Timezone-safe YYYY-MM-DD & range calculations
│   │       └── jwt.ts                    # HS256 JWT sign/verify helpers
│   └── tests/
│       ├── setup.ts                      # Migrates & safely resets *_test database
│       ├── date.unit.test.ts             # Unit tests for calendar & range math
│       ├── auth.api.test.ts              # Registration, login, cookies, Bearer, health
│       ├── readings.api.test.ts          # CRUD, 409 duplicates, range, isolation, CSV
│       └── reports.api.test.ts           # Daily, MTD, previous month & year rollover
└── client/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts                    # Vite dev proxy (/api -> localhost:4000)
    ├── index.html
    └── src/
        ├── main.tsx
        ├── index.css                     # Warm alabaster / sage-teal Tailwind v4 tokens
        ├── App.tsx                       # MotionConfig, AuthProvider, ToastProvider, routes
        ├── vite-env.d.ts
        ├── types/index.ts
        ├── context/AuthContext.tsx
        ├── lib/                          # api.ts, date.ts, slots.ts, utils.ts
        ├── components/
        │   ├── ui/                       # Customized Button, Input, Textarea, Radix Select
        │   ├── three/                    # Lazy procedural 3D scenes & static SVG fallbacks
        │   │   ├── GlucoseMeterModel.tsx # Beveled meter, test strip, LatheGeometry droplet
        │   │   ├── HeroMeterScene.tsx    # Login/signup hero w/ parallax & studio lighting
        │   │   ├── ProgressOrbScene.tsx  # 4-slot progress dial w/ save ripple & mood tint
        │   │   ├── StaticMeterFallback.tsx
        │   │   ├── StaticProgressFallback.tsx
        │   │   ├── SceneErrorBoundary.tsx
        │   │   └── webgl.ts              # WebGL probe, reduced-motion & viewport hooks
        │   ├── AppShell.tsx              # 264px desktop sidebar + mobile bottom tab nav
        │   ├── BrandLogo.tsx             # Sweety wordmark + geometric droplet SVG
        │   ├── ProtectedRoute.tsx
        │   ├── SlotCard.tsx              # Recorded vs Empty daily slot cards
        │   ├── ReadingDialog.tsx         # Accessible add/edit dialog + inline validation
        │   ├── DeleteConfirmDialog.tsx   # Radix AlertDialog delete confirmation
        │   ├── MetricCard.tsx
        │   ├── TrendChart.tsx            # Accessible Recharts AreaChart / BarChart
        │   ├── Skeletons.tsx
        │   └── Toast.tsx
        └── pages/
            ├── LoginPage.tsx
            ├── RegisterPage.tsx
            ├── OverviewPage.tsx
            ├── ReadingsPage.tsx
            └── ReportsPage.tsx
```

---

## 6. Getting Started

### Prerequisites
- **Node.js** >= 20.x and **npm** >= 10.x
- **PostgreSQL** >= 14 (tested locally on PostgreSQL 18.3)

### 1. Clone & install dependencies
```bash
git clone https://github.com/Reddy9063/sweety-glucose-tracker.git
cd sweety-glucose-tracker
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and set your PostgreSQL URLs and a strong random `JWT_SECRET` (at least 32 characters):
```bash
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Key environment variables:
| Variable | Purpose | Example |
| --- | --- | --- |
| `PORT` | Express API port | `4000` |
| `NODE_ENV` | `development`, `test`, or `production` | `development` |
| `APP_TIMEZONE` | IANA timezone used to compute "today" for future-date checks & default reports | `UTC` (or `Asia/Kolkata`) |
| `DATABASE_URL` | PostgreSQL connection string for app runtime | `postgresql://sweety:YOUR_PASSWORD@localhost:5432/sweety_dev` |
| `TEST_DATABASE_URL` | Isolated PostgreSQL DB ending in `_test` (required for `npm test`) | `postgresql://sweety:YOUR_PASSWORD@localhost:5432/sweety_test` |
| `JWT_SECRET` | HS256 signing key (minimum 32 characters) | *(generated locally)* |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `COOKIE_NAME` | Auth cookie name | `sweety_token` |
| `CLIENT_ORIGIN` | Allowed CORS origin(s), comma-separated | `http://localhost:5173` |
| `VITE_API_BASE_URL` | Frontend API prefix (Vite proxies `/api` to `:4000` in dev) | `/api` |

### 3. Create PostgreSQL databases
Ensure `sweety_dev` and `sweety_test` exist and are accessible to your configured role. (Example using `psql` as a superuser):
```sql
CREATE ROLE sweety WITH LOGIN PASSWORD 'sweety_local_dev';
CREATE DATABASE sweety_dev OWNER sweety;
CREATE DATABASE sweety_test OWNER sweety;
```

### 4. Run database migrations & seed synthetic demo data
```bash
npm run migrate
npm run seed
```
Both commands are **idempotent** — running `migrate` again skips already-applied files, and running `seed` again inserts `0` duplicate rows.

Synthetic demo credentials created by `seed`:
- **Email:** `demo@sweety.example`
- **Password:** `DemoUser123!`

The seed populates 65 days of synthetic readings ending on today's date, intentionally leaving **After lunch** and **After dinner** empty today so both recorded and empty slot states are immediately visible on the Overview page.

### 5. Run the application (frontend + backend)
```bash
# Run API (:4000) and Vite frontend (:5173) together
npm run dev

# Or separately
npm run dev:server
npm run dev:client
```
- Web app: `http://localhost:5173`
- API health check: `http://localhost:4000/api/health`
- Interactive Swagger UI: `http://localhost:4000/api/docs`

### 6. Build, typecheck & run tests
```bash
npm run typecheck
npm run build
npm test
```

---

## 7. Database Schema & User Isolation

Schema defined in `server/src/db/migrations/001_initial_schema.sql` and hardened in `server/src/db/migrations/002_kenpath_range_and_slots.sql`:

> **Safe Migration Policy (Migration 002):** `002_kenpath_range_and_slots.sql` explicitly inspects `glucose_readings` inside a guard block **before** replacing any `CHECK` constraints. If out-of-range rows (`< 40` or `> 600`) or obsolete slot names exist, the migration aborts with an explicit row count instead of silently deleting, rounding, or relabeling historical readings (e.g., `BEFORE_LUNCH` is never relabeled as `AFTER_LUNCH`). In the local synthetic demo database only, demo rows for `demo@sweety.example` were cleared explicitly before applying migration `002` and reseeding.

### `users`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `name` | `VARCHAR(120)` | `NOT NULL CHECK (char_length(trim(name)) >= 2)` |
| `email` | `VARCHAR(255)` | `NOT NULL UNIQUE` + `UNIQUE INDEX idx_users_email_lower ON users (LOWER(email))` |
| `password_hash` | `TEXT` | `NOT NULL` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` (maintained by trigger) |

### `glucose_readings`
| Column | Type | Constraints |
| --- | --- | --- |
| `id` | `UUID` | `PRIMARY KEY DEFAULT gen_random_uuid()` |
| `user_id` | `UUID` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` |
| `reading_date` | `DATE` | `NOT NULL` (pure calendar date, returned as `YYYY-MM-DD` string) |
| `time_slot` | `VARCHAR(20)` | `NOT NULL CHECK (time_slot IN ('MORNING_FASTING', 'AFTER_BREAKFAST', 'AFTER_LUNCH', 'AFTER_DINNER'))` |
| `value_mg_dl` | `INTEGER` | `NOT NULL CHECK (value_mg_dl BETWEEN 40 AND 600)` |
| `notes` | `VARCHAR(500)` | nullable |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` (maintained by trigger) |

### Constraints, Indexes & Timezone Safety
- **Unique slot & max-4 daily enforcement:** `CONSTRAINT uq_readings_user_date_slot UNIQUE (user_id, reading_date, time_slot)` prevents duplicate slots per user/date at the DB level. Migration `002` additionally installs a `BEFORE INSERT OR UPDATE` trigger (`trg_enforce_max_four_readings`) using `pg_advisory_xact_lock` so concurrent writes can never exceed 4 readings per user/day.
- **Query index:** `CREATE INDEX idx_readings_user_date ON glucose_readings (user_id, reading_date DESC)` optimizes filtered history lists and monthly report aggregations.
- **No UTC drift:** `server/src/db/pool.ts` registers `pg.types.setTypeParser(1082, (v) => v)` so PostgreSQL `DATE` values are always returned as raw `YYYY-MM-DD` strings rather than JS `Date` instances.
- **User isolation (IDOR prevention):** Every SQL query on `glucose_readings` scopes explicitly by `user_id = $1` derived solely from the verified JWT (`req.user.id`). Attempting to read, update, or delete another user's reading UUID returns `404 READING_NOT_FOUND` without revealing whether the record exists.

---

## 8. Authentication Flow

1. **Registration (`POST /api/auth/register`)**
   - Validates `name` (2–120 chars), `email` (lowercased/trimmed), and `password` (8–128 chars).
   - Rejects case-insensitive duplicates with `409 EMAIL_TAKEN`.
   - Hashes password with `bcryptjs` (cost factor `10`).
   - Signs an `HS256` JWT containing `{ sub: user.id, email: user.email }`, sets it as an `HttpOnly`, `SameSite=Lax` (`Secure` in production) cookie (`sweety_token`), and returns `{ user, token }`.
2. **Login (`POST /api/auth/login`)**
   - Verifies email and bcrypt password hash (runs a dummy `bcrypt.compare` on missing accounts to reduce timing differences).
   - Sets the same `HttpOnly` cookie and returns `{ user, token }`.
3. **Protected requests**
   - `requireAuth` checks `Authorization: Bearer <token>` first, then falls back to the `sweety_token` cookie. This lets the React browser client stay protected by `HttpOnly` cookies while API tools/Swagger/tests can pass Bearer tokens cleanly.
   - Missing or invalid tokens return `401 UNAUTHORIZED` or `401 INVALID_TOKEN`.
4. **Logout (`POST /api/auth/logout`)**
   - Clears the `HttpOnly` cookie with matching attributes.

---

## 9. Reading CRUD & Validation Flow

Every validation rule is enforced on the **client** (inline UX feedback), in the **server** (Zod + service checks), and in **PostgreSQL** (`CHECK` + `UNIQUE` constraints):

- **Empty glucose value:** Missing field, `undefined`, `null`, or blank string returns `400 VALIDATION_ERROR` with `"Please enter a glucose value."`.
- **Value range:** Whole integers only, `40` to `600` mg/dl (no rounding/truncation or numeric strings). Values like `39`, `601`, `0`, `-100`, `5000`, `40.5`, `"abc"`, or `"100"` return `400 VALIDATION_ERROR` with `"Value must be between 40 and 600 mg/dl."`.
- **Valid calendar date:** Strict `YYYY-MM-DD` checked against the Gregorian calendar (rejects `2025-02-29`, `2026-04-31`, etc.).
- **Future-date check:** Rejects `readingDate > today` (computed in `APP_TIMEZONE`) with `400 FUTURE_DATE_NOT_ALLOWED`: `"Date cannot be in the future."` on `POST`, `PUT`, `PATCH`, and all report endpoints.
- **Max 4 readings per user/day:** Checked atomically inside a transaction guarded by `pg_advisory_xact_lock(userId:readingDate)` (and DB trigger `trg_enforce_max_four_readings`). Returns `409 MAX_DAILY_READINGS`: `"You can add only 4 readings per day."` (editing excludes the original row ID).
- **Duplicate slot check:** Checked inside the same transaction (and backed by `UNIQUE(user_id, reading_date, time_slot)` / PG `23505`). Returns `409 DUPLICATE_SLOT`: `"You already have a Morning (fasting) reading for this date."`, `"You already have an After breakfast reading for this date."`, `"You already have an After lunch reading for this date."`, or `"You already have an After dinner reading for this date."`. Editing excludes the original record.
- **Allowed slots:** `MORNING_FASTING` (`Morning (fasting)`), `AFTER_BREAKFAST` (`After breakfast`), `AFTER_LUNCH` (`After lunch`), `AFTER_DINNER` (`After dinner`). Obsolete or unknown slots return `400`.
- **Ownership check:** Every `GET / PUT / PATCH / DELETE` filters by `user_id = req.user.id` and returns `404 READING_NOT_FOUND` for missing or foreign IDs.
- **Notes:** Optional, trimmed, empty strings normalized to `null`, maximum 500 characters.

---

## 10. Reporting Flow & Explicit Date Range Examples

All three report endpoints run parallel parameterized SQL queries (`AVG`, `MIN`, `MAX`, `COUNT`) scoped to `user_id = req.user.id` and return a consistent `ReportResponse` containing `metrics`, `slotBreakdown` (always 4 ordered slots), and `trend` (every calendar day in the window, with `null` values on unlogged days).

| Report Type | Endpoint | Rule | Example (`asOf` / `date` = `2026-10-15`) | Year-Rollover / Leap Example |
| --- | --- | --- | --- | --- |
| **Daily** | `GET /api/reports/daily?date=YYYY-MM-DD` | Single day (`date` to `date`), defaults to today. Includes raw `readings` with slots. | `2026-10-15` → `2026-10-15` | `2026-01-01` → `2026-01-01` |
| **Month-to-Date** | `GET /api/reports/month-to-date?asOf=YYYY-MM-DD` | 1st of selected month through selected date inclusive (later dates excluded). | `2026-10-01` → `2026-10-15` (15 days; `2026-10-16` excluded) | `2026-01-01` → `2026-01-01` (1 day) |
| **Monthly (Previous Calendar Month)** | `GET /api/reports/previous-month?asOf=YYYY-MM-DD` | Entire previous calendar month relative to selected date (not current month or last 30 days). | `2026-09-01` → `2026-09-30` (30 days) | `2026-01-01` → `2025-12-01`–`2025-12-31`; `2024-03-10` → `2024-02-01`–`2024-02-29` |

Future dates passed to `date` or `asOf` are rejected with `400 FUTURE_DATE_NOT_ALLOWED` (`"Date cannot be in the future."`). Averages are rounded to one decimal place (and displayed with `.toFixed(1)`). Empty periods return `{ average: null, lowest: null, highest: null, count: 0 }` (never `NaN` or misleading `0` averages). Reports query PostgreSQL live with no stale caching, so edits and deletions recalculate immediately.

---

## 11. API Reference

All endpoints are rooted at `/api`. Error responses follow the consistent envelope:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable explanation.",
    "details": { "field": "Optional validation details" }
  }
}
```

### Health & Documentation
| Method | Path | Auth | Purpose | Status Codes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & DB connectivity health check | `200`, `503` |
| `GET` | `/api/openapi.yaml` | Public | Raw OpenAPI 3.0.3 YAML specification | `200` |
| `GET` | `/api/docs` | Public | Interactive Swagger UI | `200` |

### Authentication
| Method | Path | Auth | Body | Success Response | Error Codes |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public (rate limited) | `{ "name": "Maya Patel", "email": "maya@example.com", "password": "Password123!" }` | `201` `{ "user": PublicUser, "token": "jwt" }` + `Set-Cookie` | `400`, `409`, `429` |
| `POST` | `/api/auth/login` | Public (rate limited) | `{ "email": "maya@example.com", "password": "Password123!" }` | `200` `{ "user": PublicUser, "token": "jwt" }` + `Set-Cookie` | `400`, `401`, `429` |
| `POST` | `/api/auth/logout` | Public | None | `200` `{ "success": true }` (clears cookie) | — |
| `GET` | `/api/auth/me` | Required | None | `200` `{ "user": PublicUser }` | `401` |

### Readings
| Method | Path | Auth | Params / Body | Success Response | Error Codes |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/readings` | Required | Query: `date`, `from`, `to`, `slot`, `search`, `sort` (`newest` \| `oldest` \| `highest` \| `lowest`), `page`, `limit` (1–200) | `200` `{ "readings": [...], "pagination": { page, limit, total, totalPages } }` | `400`, `401` |
| `GET` | `/api/readings/export` | Required | Query: `date`, `from`, `to`, `slot`, `search` | `200` `text/csv` attachment (`sweety-readings.csv`) | `400`, `401` |
| `GET` | `/api/readings/date/:date` | Required | Path: `date` (`YYYY-MM-DD`) | `200` `{ "date": "2026-12-31", "completedCount": 2, "slots": [4 ordered DailySlotEntry objects] }` | `400`, `401` |
| `GET` | `/api/readings/:id` | Required | Path: `id` (UUID) | `200` `{ "reading": GlucoseReading }` | `400`, `401`, `404` |
| `POST` | `/api/readings` | Required | `{ "readingDate": "2026-10-15", "timeSlot": "AFTER_LUNCH", "valueMgDl": 128, "notes": "Hydrated well." }` | `201` `{ "reading": GlucoseReading }` | `400`, `401`, `409` |
| `PUT` | `/api/readings/:id` | Required | Any subset of `{ readingDate, timeSlot, valueMgDl, notes }` (at least one field) | `200` `{ "reading": GlucoseReading }` | `400`, `401`, `404`, `409` |
| `PATCH` | `/api/readings/:id` | Required | Partial update; identical validation & ownership rules as `PUT` | `200` `{ "reading": GlucoseReading }` | `400`, `401`, `404`, `409` |
| `DELETE` | `/api/readings/:id` | Required | Path: `id` (UUID) | `200` `{ "deleted": true, "id": "uuid" }` | `400`, `401`, `404` |

### Reports
| Method | Path | Auth | Query Params | Success Response | Error Codes |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/reports/daily` | Required | `date` (`YYYY-MM-DD`, defaults to today) | `200` `{ "report": ReportResponse }` (includes `readings`) | `400`, `401` |
| `GET` | `/api/reports/month-to-date` | Required | `asOf` (`YYYY-MM-DD`, defaults to today) | `200` `{ "report": ReportResponse }` | `400`, `401` |
| `GET` | `/api/reports/previous-month` | Required | `asOf` (`YYYY-MM-DD`, defaults to today) | `200` `{ "report": ReportResponse }` | `400`, `401` |

**Example `POST /api/readings` request & response:**
```bash
curl -X POST http://localhost:4000/api/readings \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "readingDate": "2026-10-15",
    "timeSlot": "AFTER_LUNCH",
    "valueMgDl": 128,
    "notes": "Evening walk beforehand."
  }'
```
```json
{
  "reading": {
    "id": "b1d7c4f6-8f12-4c11-94c8-2f76a9d1e001",
    "readingDate": "2026-10-15",
    "timeSlot": "AFTER_LUNCH",
    "valueMgDl": 128,
    "notes": "Evening walk beforehand.",
    "createdAt": "2026-12-31T13:40:00.000Z",
    "updatedAt": "2026-12-31T13:40:00.000Z"
  }
}
```

**Example duplicate slot error (`409 Conflict`):**
```json
{
  "error": {
    "code": "DUPLICATE_SLOT",
    "message": "You already have an After lunch reading for this date."
  }
}
```

---

## 12. OpenAPI / Swagger Documentation

- Spec file: [`docs/openapi.yaml`](docs/openapi.yaml) (OpenAPI 3.0.3)
- Live interactive explorer: `http://localhost:4000/api/docs`
- Raw YAML endpoint: `http://localhost:4000/api/openapi.yaml`

Every route mounted in `server/src/routes/` matches the paths, parameters, schemas, security schemes (`bearerAuth` and `cookieAuth`), and status codes documented in `docs/openapi.yaml`.

---

## 13. Test Coverage & Verified Results

Reproduce all backend tests against PostgreSQL:
```bash
npm test
```
(`server/tests/setup.ts` verifies `TEST_DATABASE_URL` includes `_test` before running migrations and truncating tables between tests, preventing accidental wipes.)

### Verified Test Suite (`vitest run`)
- **`server/tests/date.unit.test.ts` (6 tests):** Gregorian calendar validation (including leap/non-leap Feb), MTD ranges, previous-calendar-month year rollover (`2026-01-15` → Dec 2025) and leap Feb (`2024-03-10` → Feb 29, `2025-03-10` → Feb 28), inclusive date enumeration, future comparison, and IANA timezone formatting.
- **`server/tests/auth.api.test.ts` (6 tests):** Registration with `HttpOnly` cookie & Bearer JWT, case-insensitive duplicate email `409`, validation errors, login success/failure, protected `/me` & logout cookie clearing, health check & OpenAPI spec serving.
- **`server/tests/readings.api.test.ts` (8 tests):** Full CRUD lifecycle (`POST`, `PUT`, `PATCH`, `DELETE`) & ordered 4-slot daily view; exact `40–600` whole-number boundary tests (`39, 40, 41, 599, 600, 601, 0, -100, 5000, 40.5, "", null, missing, "abc", "100"`) across `POST`/`PUT`/`PATCH`; obsolete slot rejection (`FASTING`, `BEFORE_LUNCH`, `BEFORE_DINNER`, `BEDTIME`); exact duplicate-slot, max-4 daily limit, and future-date messages; 5-way concurrent duplicate POST race test (`1 × 201`, `4 × 409`, zero `500`); raw PostgreSQL `CHECK` constraint assertions (`23514`); strict two-user isolation (`404` on foreign IDs); CSV export formula injection neutralization.
- **`server/tests/reports.api.test.ts` (4 tests):** `2026-10-15` Daily, MTD (excluding `2026-10-16`), and Monthly (`2026-09-01..2026-09-30`) with cross-user outlier isolation and recalculation after edit & delete; Jan 1 year rollover (`2025-12`) and leap/non-leap February (`2024-02-29` vs `2025-02-28`); empty-range `null` summary handling; future-date rejection with exact message.

**Latest verified run:** `4 passed (4)` test files, **`24 passed (24)`** tests in `3.13s` (against PostgreSQL 18.3). Both `server` and `client` pass `tsc --noEmit` and production builds cleanly.

### Known Gaps (Honest Notes)
- Frontend unit/component tests (e.g., React Testing Library) and automated Playwright E2E specs are not yet added; UI flows were verified manually via live browser inspection on both desktop (`1280×800`) and mobile (`390×844`).
- `npm audit` flags upstream transitive advisories in dev/dependency subtrees; production hardening should periodically bump dependencies (e.g., Recharts v3 when upgrading major chart versions).

---

## 14. Bonus Features Actually Implemented

- **CSV Export (`GET /api/readings/export`):** Download all or filtered readings directly from the **Readings** page as `sweety-readings.csv`. Neutralizes spreadsheet formula injection by prefixing values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.
- **Interactive Swagger UI (`/api/docs`):** Live OpenAPI 3.0.3 documentation served directly by the Express API.
- **Responsive Slot Breakdown & Accessible Charts:** Recharts daily bar chart and monthly spline area chart with hover tooltips, `aria-label` descriptions, and mobile-specific stacked cards with zero horizontal overflow.
- **Interactive Living Glucose Lab (Persistent Scroll-Linked 3D Canvas):** One persistent Three.js / React Three Fiber canvas (`client/src/components/lab/LabScene3D.tsx`) spans all four chapters on `/` (`#lab` → `#moments` → `#story` → `#observatory`). Uses native passive scroll (reverses smoothly scrolling back up), no scroll hijacking, sculptural graphite/ivory/copper pedestal, clickable 3D slot markers, traveling Bezier save pulse, droplet→real-data timeline morph, and dark-teal Report Observatory constellation. Standalone `/readings` and `/reports` views share the exact same midnight-teal visual language.
- **3D Glucose Meter Hero on Login/Signup:** `HeroMeterScene` (lazy-loaded) with smooth entrance assembly, sliding test strip, glossy teardrop, and damped pointer parallax.
- **Synthetic Demo Quick-Fill:** One-click `"Use demo"` button on `/login` for fast reviewer exploration.

### 3D Design, Performance & Accessibility Choices
- **Procedural geometry (no external `.glb` or HDR fetches):** Blender was not available locally, so every object is built procedurally in `client/src/components/three/` and `client/src/components/lab/`: beveled `ExtrudeGeometry` ceramic body, graphite/ivory/copper pedestal, curved `TubeGeometry` track, 4 distinct slot markers, `LatheGeometry` organic droplet, and abstract procedural `CanvasTexture` OLED screen motif (no numeric readings or clinical labels rendered inside WebGL).
- **Zero new npm dependencies:** Reuses the existing React 19 + Three.js `0.174.0` + React Three Fiber v9 + Drei v10 + Framer Motion v12 + Recharts stack.
- **Local studio lighting:** Uses `<Environment resolution={64} frames={1}>` with procedural `<Lightformer>` panels + soft `<ContactShadows>` — zero remote CDN HDR requests, zero console/network warnings.
- **Lazy loading & chunk splitting:** Both 3D scenes load via `React.lazy` + `Suspense` and Vite `manualChunks` (`index.js`: `~91.3 kB` gzipped; `HeroMeterScene`: `~1.05 kB`; `LabScene3D`: `~3.90 kB`; `three-vendor`: `~323.5 kB` fetched only when a 3D scene mounts).
- **Performance & power guards:** Adaptive pixel ratio (`dpr={[1, 1.25]}` mobile, `[1, 1.5]` desktop), shadows disabled on mobile for smoother frames, `IntersectionObserver` pauses offscreen rendering, and geometries/textures are explicitly disposed on unmount.
- **Accessibility & resilience:** All canvases are marked `aria-hidden="true"` while every reading, slot control, form, navigation link, and 2D Recharts chart remains semantic, keyboard-accessible HTML. Respects `prefers-reduced-motion` (`frameloop="demand"`). Wrapped in `SceneErrorBoundary` + `supportsWebGL()` detection with static SVG fallbacks (`LabFallback`, `StaticMeterFallback`).

---

## 15. Security & Privacy Decisions

- **No real patient data or secrets:** Seed data is deterministically generated synthetic data (`demo@sweety.example`). `.env`, `.pgdata/`, logs, and database dumps are excluded in `.gitignore`.
- **Passwords:** Hashed with `bcryptjs` (cost `10`); `password_hash` is never returned in API responses.
- **Auth cookies:** `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
- **Hardening middleware:** `helmet`, strict allow-listed `cors` (`credentials: true`), JSON body limit (`100kb`), and `express-rate-limit` on auth endpoints.
- **SQL injection defense:** 100% parameterized queries (`$1, $2, ...`); sorting maps an allow-listed enum to fixed SQL fragments.
- **IDOR defense:** All reading queries filter by `user_id = req.user.id` and return `404` on foreign IDs.
- **CSV injection defense:** Leading formula characters are escaped before export.

---

## 16. Assumptions, Limitations & Future Improvements

- **Assumptions:** Readings use `mg/dl` whole numbers (`40–600`) across four fixed daily slots (`MORNING_FASTING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`). "Today" is evaluated using `APP_TIMEZONE` on the server for deterministic future-date validation and default report dates.
- **Limitations:** Single global unit (`mg/dL`); no password reset email flow, refresh token rotation, or client-side timezone header negotiation yet (if server `APP_TIMEZONE` differs from browser timezone around midnight, "today" follows the server setting).
- **Realistic future improvements:**
  1. Add `mmol/L` display conversion toggle per user preference.
  2. Support per-user timezone setting saved in `users` for accurate midnight boundaries worldwide.
  3. Add React Testing Library + Playwright E2E tests in GitHub Actions CI.
  4. Add code splitting (`React.lazy` for `ReportsPage` / Recharts) to reduce initial JS bundle size.
  5. Add short-lived access tokens + rotating refresh tokens backed by a revocable sessions table.

---

## 17. Demo Walkthrough (2–3 Minutes)

1. **Login (~20s):** Open `http://localhost:5173`, click **Use demo**, then **Sign in** to load the seeded 65-day synthetic account.
2. **Overview (~30s):** Point out the selected date, `2 of 4 slots logged` progress bar + 3D orb dial, **Recorded** (`Morning (fasting)`, `After breakfast`) vs **Empty** (`After lunch`, `After dinner`) cards, and day summary cards.
3. **Create & Validation (~35s):** Click **+ Log** on **After lunch**, submit blank (`Please enter a glucose value.`), then `39` / `601` / `40.5` (`Value must be between 40 and 600 mg/dl.`), then enter `128` + a short note and save — toast confirms and slot updates to **Recorded** (`3 of 4 slots logged`) with the subtle 3D ripple.
4. **Edit & Delete (~25s):** Edit the **After lunch** value to `124`, save, then click delete and confirm in the accessible dialog (returns to **Empty**).
5. **Readings & CSV Export (~30s):** Open **Readings**, filter by `Morning (fasting)` and search `"walk"`, sort by `Highest`, and click **Export CSV**.
6. **Reports (~35s):** Open **Reports**, walk through **Daily** (readings list + bar chart), **Month-to-Date** (spline chart + 4 metrics), and **Monthly (Previous)** (entire previous calendar month), hovering over the trend chart tooltip.

---

## 18. AI Assistance & Tools Acknowledgment

This project was developed with assistance from **Google Antigravity** (AI coding assistant) for scaffolding, TypeScript/SQL implementation, test authoring, live browser visual inspection, and documentation drafting, with all architectural choices, domain rules (four daily slots, `mg/dl` whole-number range `40–600`, report metric definitions, and TypeScript/PostgreSQL stack), and milestone reviews confirmed by the repository owner. All database migrations, seeds, API tests, builds, and UI screens were executed and verified locally against real PostgreSQL and a live browser.
