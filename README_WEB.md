# KitabSetu web stack

The web application is being migrated to SvelteKit. The Android application
remains Expo / React Native and continues to use the existing API until its
web-feature migration is complete.

## Stack

| Area | Technology |
| --- | --- |
| Web UI and routing | Svelte 5, SvelteKit |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| Build and development | Vite 8 |
| Development / build runtime | Bun |
| Production server | `@sveltejs/adapter-node`, Node 22 (`node build/index.js`) |
| Database | PostgreSQL, schema `library_app` |
| Database access | Drizzle ORM, postgres-js |
| Form and API validation | Zod |
| Login | Email or mobile number + password/PIN, signed session JWT (`jose`), argon2id/bcrypt password hashing |
| Payments | Razorpay |
| File storage | Cloudflare R2, local disk fallback |
| Cache | Redis with in-process fallback |
| PDFs | PDF.js, unpdf |
| Markdown and math | marked, KaTeX |
| Icons | lucide-svelte |
| AI assistant | Gemini with OpenRouter fallback through LangChain |
| Tests | Bun test, Playwright |
| Deployment | Docker, Render |

## Local development

Install Bun 1.x, Node 22, and PostgreSQL. Copy `.env.example` to `.env` and
set `DATABASE_URL`, a random `SESSION_JWT_SECRET` (at least 32 characters),
`AADHAAR_ENCRYPTION_KEY_BASE64` (recommended; base64 of exactly 32 random bytes),
and the integrations you want to run. If no explicit Aadhaar key is configured,
the server derives a separate purpose-specific key from `SESSION_JWT_SECRET`;
keep that secret stable so encrypted Aadhaar records remain readable. Apply the base SQL migration to a fresh
PostgreSQL database before starting the app. Then apply the tracked SQL updates
with Supabase CLI (for a linked Supabase database) or `bun run db:migrate` for
the Drizzle-managed schema changes:

Generate an Aadhaar encryption key in PowerShell with:

```powershell
$keyBytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($keyBytes)
[Convert]::ToBase64String($keyBytes)
```

```powershell
bun install
bun run db:migrate
bun run check
bun run dev
```

The local site listens on `http://localhost:8084`; `/login` is the sign-in
route. `/api/health` checks PostgreSQL using the server-side `DATABASE_URL`.
For Docker, copy `.env.docker.example` to `.env` and run `docker compose up
--build`. The web service uses port 4000. PostgreSQL listens on port 5432 inside
the Compose network and is mapped to host port 5433 by default. Use the
PostgreSQL URL/driver for that port; an HTTP health probe must target the web
service's `/api/health`, not PostgreSQL's port.

Never commit `.env` or provider secrets. Keep Razorpay keys server-side; use
test-mode credentials until the payment flow is verified end to end.

## Render deployment

The repository-root `render.yaml` is the canonical Render Blueprint and points
to the SvelteKit Docker image, PostgreSQL health endpoint, and `main` branch.
Render is configured for commit-based automatic deploys. Changes pushed to this
feature branch become live after they are merged to the Render-linked `main`
branch. Keep the service's existing PostgreSQL `DATABASE_URL`, session secret,
and 32-byte Aadhaar/temporary-credential encryption key in Render's secret
environment; never put their values in this Blueprint or Git. Blueprint sync
must target the existing `kitabsetu-web` service so it retains its current
production database and secret values.

## Demo data

Seed three approved demo libraries with sample members, fee payments,
attendance and notices into the local `kitabsetu` database:

```sh
npm run seed:demo
```

The command is idempotent and refuses to run in production or against any
database other than local `kitabsetu`. It creates:

- **KitabSetu Demo Library** (Bhopal) — library admin `demo-library-admin` / `DemoLibraryAdmin#123`
- **Vidya Study Hub** (Indore) — library admin `demo-vidya-admin` / `DemoLibraryAdmin#123`
- **Saraswati Reading Room** (Jabalpur) — library admin `demo-saraswati-admin` / `DemoLibraryAdmin#123`
- Super Admin `demo-super-admin` / `DemoSuperAdmin#123`
- Student `demo-student` / `DemoStudent#123` (additional demo students use usernames such as `demo-student-aarav` with the same password)

Mobile numbers are also accepted as sign-in identifiers.

## Admin login and deployment checks

Set these server-only variables (for example in Dokploy's environment settings):

```env
ADMIN_EMAILS=admin@example.com,second-admin@example.com
ADMIN_PASSWORD=AtLeast8Characters
```

An email listed in `ADMIN_EMAILS` (or `ADMIN_EMAIL`) that signs in with
`ADMIN_PASSWORD` is created/promoted to `super_admin`. Keep `SESSION_JWT_SECRET`
at 32+ characters and never commit `.env`.

Database and health check rules:

- `DATABASE_URL` must start with `postgresql://` or `postgres://` and point at
  the PostgreSQL port (normally `postgres:5432` inside Docker/Dokploy). SSL is
  off by default for self-hosted Postgres; set `DATABASE_SSL=require` only when
  the server has TLS enabled.
- Application health check: HTTP `GET /api/health` on the app's `PORT` (4000 by
  default). This is what the Dockerfile `HEALTHCHECK` and Render config use.
- PostgreSQL health check: run `pg_isready -U <user> -d <db>` (already used in
  `docker-compose.yml`), or a plain TCP check. Never point an HTTP check, domain
  or browser at port 5432. PostgreSQL only speaks its own wire protocol, so HTTP
  probes produce `LOG: invalid length of startup packet` in PostgreSQL logs.
- Do not expose 5432 publicly. The compose file binds it to `127.0.0.1` only.

Student Aadhaar numbers are encrypted with AES-256-GCM and never shown in full
to the admin UI. Student phone number plus at least one parent or emergency
contact number is required. WhatsApp reminders go only to students who opted in
and still have a fee balance for the selected month. Passwords remain hashed;
admins cannot read existing passwords. The library admin can reset a student
PIN, and the Super Admin can reset a library admin password; each reset returns
a temporary credential once, invalidates existing sessions, and requires a
password change on next sign-in. Admin seat assignment is floor-aware, with an
independent seat capacity and seat numbers per floor.

Homepage slides follow an approval workflow: a library admin sends a request,
the Super Admin approves or rejects it, then separately publishes or removes
approved slides. Apply the additive `homepage_slide_requests` migration before
using those controls; it creates one new table and indexes without changing
existing library, account, or student rows.

The library floor setup stores individual columns and common-seat totals in
`library_floor_columns`. Apply its additive migration before editing columns;
existing floor capacity is copied into a first column and student seat numbers
are preserved.

## Monitoring

A separate, optional Dokploy Compose stack in `docker-compose.monitoring.yml`
adds Grafana, Prometheus, Loki, Alloy, Telegraf, and exporters for KitabSetu.
It does not modify the application stack or database rows. Read
[MONITORING.md](MONITORING.md) for the full setup, dashboard, alerts, and
troubleshooting.

Quick start:

1. Set `GRAFANA_HOST`, `GRAFANA_ADMIN_PASSWORD`, `ALERT_EMAIL`, and
   `KITABSETU_PG_DSN` in the Dokploy Compose service. Optionally set the
   `SMTP_*` variables for email alerts and `KITABSETU_DB_NETWORK` if PostgreSQL
   is only on the app's Compose network (for example `kitabsetu-main_default`).
2. Deploy `docker-compose.monitoring.yml` as a new Compose service in Dokploy.
3. Map a domain (for example `monitor.kitabsetu.online`) to service
   `kitabsetu-grafana` port `3000` and sign in to view the provisioned
   **KitabSetu — Overview** dashboard.

The stack publishes no host ports; only Grafana should be exposed through a
domain. The app exposes `GET /api/metrics` for Prometheus and
`GET /api/health` for health checks. Never point HTTP health checks or browsers
at PostgreSQL port `5432`. See `MONITORING.md` for the required environment
variables, network caveats, alert list, retention, and security notes.

## Migration status

This branch contains the SvelteKit foundation, database model, sign-in and
registration flows, OAuth endpoints, and starter payment/file/assistant APIs.
It is not yet feature-equivalent to the existing Express API: existing admin,
student, attendance, finance, notices, notifications, and account-management
routes still need to be ported before switching the production Render service.
