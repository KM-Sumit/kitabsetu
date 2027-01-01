# KitabSetu / CM Library monitoring

`docker-compose.monitoring.yml` is a separate Dokploy Compose stack for
KitabSetu / CM Library. It adds Grafana, Prometheus, Loki, Alloy, Telegraf,
and exporters without changing the application stack, its PostgreSQL data, or
its existing users and passwords. It only reads operational metrics and logs;
it does not write application data.

The stack is adapted from the UCI monitoring stack for the KitabSetu domain
(`https://kitabsetu.online`). No monitoring service publishes a host port.
Only Grafana is meant to be exposed, through a Dokploy domain mapped to
`kitabsetu-grafana` port `3000`.

## What is included

| Service | Image | Purpose |
| --- | --- | --- |
| `kitabsetu-grafana` | `grafana/grafana:13.4.1` | Web UI, provisioned dashboard, alert rules, email contact point |
| `kitabsetu-prometheus` | `prom/prometheus:v3.17.0` | Scrapes the app, HTTP probes, PostgreSQL, host, containers, and monitoring services |
| `kitabsetu-loki` | `grafana/loki:3.7.11` | Log storage (14 days, filesystem) |
| `kitabsetu-alloy` | `grafana/alloy:v1.23.0` | Ships Docker container logs to Loki and labels their level |
| `kitabsetu-telegraf` | `telegraf:1.36.4-alpine` | Container CPU, memory, network, and status metrics |
| `kitabsetu-docker-api` | `tecnativa/docker-socket-proxy` (pinned digest) | Read-only Docker API proxy for Alloy and Telegraf |
| `kitabsetu-node-exporter` | `prom/node-exporter:v1.13.1` | Host CPU, memory, filesystem, disk, and pressure metrics |
| `kitabsetu-blackbox` | `prom/blackbox-exporter:v0.30.0` | HTTP probes for local Traefik and the public site |
| `kitabsetu-postgres-exporter` | `prometheuscommunity/postgres-exporter:v0.21.1` | PostgreSQL connection, database, and transaction metrics |

Not included: a Redis exporter (KitabSetu Redis is optional) and
GlitchTip/Sentry (the app does not currently use that SDK). They can be added
later if needed.

### Application metrics endpoint

The web app exposes Prometheus text metrics at `GET /api/metrics`:

- `kitabsetu_http_requests_total{method,route,status}`
- `kitabsetu_http_request_duration_seconds` histogram (buckets, `_sum`, `_count`)
- `kitabsetu_event_loop_lag_seconds{quantile}`
- `kitabsetu_database_up` (`1` when the app can query PostgreSQL, `0` otherwise)
- `kitabsetu_process_info`, process resident memory, heap size, CPU time, and start time

`route` uses SvelteKit route templates, not raw URLs. No query strings, client
IPs, user IDs, or other PII are exported, and `/api/metrics` calls are excluded
from the request counters. The endpoint returns `200` even when PostgreSQL is
down so Prometheus can scrape `kitabsetu_database_up 0` during an outage. The
database check times out after 2.5 seconds.

`GET /api/health` is the health/readiness endpoint: it returns `200` with
`{"status":"ok"}` when PostgreSQL responds, and `503` when it does not.

### HTTP probes

Prometheus runs two Blackbox HTTP probe jobs against `/api/health` and `/login`:

- `uptime` (local): probes `https://dokploy-traefik/...` from inside
  `dokploy-network`, sending `Host: kitabsetu.online` and TLS SNI
  `kitabsetu.online`. This checks Traefik and the app without depending on
  public DNS.
- `uptime-public` (public): probes `https://kitabsetu.online/...`, which checks
  DNS, the internet path, the TLS certificate, and the edge.

No HTTP probe or browser should ever be pointed at PostgreSQL port `5432`.
PostgreSQL is checked only through its own protocol (the app's `select 1` query
and the PostgreSQL exporter's PostgreSQL driver).

## Requirements

1. The app is running in Dokploy with `https://kitabsetu.online/api/health`
   and `https://kitabsetu.online/api/metrics` reachable. If your app uses a
   different domain, update the `kitabsetu.online` targets and Blackbox
   `Host`/SNI values in `docker-compose.monitoring.yml` before deploying.
2. Docker/Dokploy access and a DNS record for the Grafana domain.
3. The external Docker network `dokploy-network` (created by Dokploy) and a
   network path from the monitoring stack to the KitabSetu PostgreSQL server.
4. About 2.3 GB of memory headroom for the configured container memory limits
   (typical usage is lower). Reduce limits or retention if the host is small.

## Environment variables

Set these in the Dokploy Compose service's Environment tab. Generate a strong
Grafana password with `openssl rand -base64 24` (use at least 8 characters).

| Variable | Required | Example / default | Notes |
| --- | --- | --- | --- |
| `GRAFANA_HOST` | Yes | `monitor.kitabsetu.online` | Hostname only, no `https://` and no trailing slash. Used as `https://${GRAFANA_HOST}` for Grafana's root URL; must match the domain mapped in Dokploy. |
| `GRAFANA_ADMIN_USER` | No | `admin` | Grafana administrator username. |
| `GRAFANA_ADMIN_PASSWORD` | Yes | strong random password | Initial administrator password. Sign-up and anonymous access are disabled, and cookies are HTTPS-only. |
| `ALERT_EMAIL` | Yes | `you@example.com` | Recipient for Grafana alert notifications. |
| `KITABSETU_PG_DSN` | Yes | `postgresql://kitabsetu:URL_ENCODED_PASSWORD@postgres:5432/kitabsetu` | PostgreSQL URL only (never HTTP). Use the PostgreSQL port (`5432`), not a public domain. Percent-encode special characters in the password (`@`, `:`, `/`, `#`, etc.). Use the internal Compose service name of the database (for the bundled Compose file this is `postgres`). |
| `KITABSETU_PG_SSLMODE` | No | `disable` | The bundled Docker PostgreSQL has no TLS, and `lib/pq` defaults to `require`, so the default here is `disable`. Set `require`/`verify-full` if your database enforces TLS. A `?sslmode=...` value inside `KITABSETU_PG_DSN` overrides this. |
| `KITABSETU_DB_NETWORK` | No | `dokploy-network` | External Docker network where PostgreSQL is reachable. Set this if the database only lives on the app Compose project's network, for example `cm-library-main_default`. |
| `SMTP_HOST` | No | `smtp.example.com` | Enables Grafana SMTP when non-empty. Without SMTP, alerts are still visible in Grafana, but email delivery is not possible. |
| `SMTP_PORT` | No | `587` | SMTP port. |
| `SMTP_USER` | No | `mailer@example.com` | SMTP username, if required. |
| `SMTP_PASSWORD` | No | SMTP password/app password | SMTP password, if required; keep it only in Dokploy. |
| `SMTP_FROM` | No | `monitoring@kitabsetu.online` | Sender address shown in alert emails. |

Using the existing KitabSetu database credentials in `KITABSETU_PG_DSN` does
not change database users or passwords; the exporter runs read-only statistics
queries. If you prefer, create a dedicated read-only monitoring role with the
`pg_monitor` role and use that in the DSN instead.

## Deploy on Dokploy

1. Push this repository to GitHub so `docker-compose.monitoring.yml` is
   available to Dokploy. The application's existing `docker-compose.yml`,
   `.env`, database data, and Play Store artifacts remain unchanged.
2. In Dokploy, create a new **Compose** service in your project (for example
   named `kitabsetu-monitoring`). Connect the same Git repository/branch and
   set the Compose path to `docker-compose.monitoring.yml`. Do not overwrite
   the existing app Compose service.
3. Open the service's **Environment** tab and add the required variables from
   the table above (plus optional SMTP and `KITABSETU_DB_NETWORK` values).
4. Make sure PostgreSQL is reachable:
   - If PostgreSQL is the `postgres` service from this repository's
     `docker-compose.yml` (Compose project `cm-library-main`), its network is
     normally `cm-library-main_default` and its service name is `postgres`.
     Set `KITABSETU_DB_NETWORK=cm-library-main_default` if it is not on
     `dokploy-network`. Keep the DSN host as `postgres` and port `5432`.
   - If PostgreSQL is a separate Dokploy database, use its internal service or
     container name on a shared Docker network and set
     `KITABSETU_DB_NETWORK` to that network. Verify with
     `docker network inspect <network>` rather than exposing port `5432`.
5. In the service's **Domains** tab, add your Grafana domain (for example
   `monitor.kitabsetu.online`), point it at service `kitabsetu-grafana` port
   `3000`, and enable HTTPS (Let's Encrypt). Point the DNS A/AAAA or CNAME
   record at the server. Map only Grafana; do not map Prometheus (`9090`), Loki
   (`3100`), Alloy (`12345`), exporters, or PostgreSQL (`5432`) to public
   domains.
6. Deploy the Compose service. Grafana provisions the datasources, the
   `KitabSetu` dashboard folder, the email contact point, and all alert rules
   automatically on startup. Restart policy is `unless-stopped`.
7. Open `https://<GRAFANA_HOST>` and sign in with `GRAFANA_ADMIN_USER` and
   `GRAFANA_ADMIN_PASSWORD`. The home dashboard is **KitabSetu / CM Library —
   Overview** under the `KitabSetu` folder.
8. Verify the stack:
   - Readiness cards should show **Site up (public) = 1**, **App metrics
     scrape = 1**, **Database up = 1**, and **Postgres exporter = 1**.
   - In Grafana **Explore**, query Prometheus `up` (all jobs should be `1`) and
     Loki `{service=~"kitabsetu-.*"}` for recent logs. On first deployment,
     logs older than one hour are intentionally skipped.
   - In **Alerting → Contact points**, use the `email` contact point's test
     button after SMTP is configured.

The first startup creates the Grafana admin user from the environment
variables. To change the password later, change it in Grafana's UI (or run
`grafana cli admin reset-admin-password` inside the Grafana container); editing
`GRAFANA_ADMIN_PASSWORD` alone does not reset an already-created user.

## Dashboard and alerts

The provisioned dashboard has sections for overview/readiness, HTTP traffic
(requests by route/status, P95 latency by route, event loop lag), host and
container CPU/memory/filesystem, PostgreSQL (connections, size, cache hit
ratio, transactions), and Loki logs (all app/monitoring logs and errors only).

Alert rules (evaluated every 30 seconds, sent to the `email` contact point,
grouped by `alertname` and `grafana_folder`, repeating every 4 hours):

| Alert | Condition | For |
| --- | --- | --- |
| Site is down | Local or public Blackbox probe failing (`probe_success < 1`) | 2m |
| Site is slow | P95 HTTP request duration over 2 seconds | 3m |
| Requests are failing | More than 2% of requests are 5xx | 3m |
| App is too busy to answer | Event loop p99 lag over 500 ms | 2m |
| App container is at its CPU limit | App container using over 0.85 CPU cores | 3m |
| App restarted | App container started within the last 5 minutes | 0s |
| Database is down | `kitabsetu_database_up` is 0 | 2m |
| Monitoring lost a source | Any Prometheus scrape target is down for 5 minutes | 5m |
| Server disk almost full | Root filesystem usage over 85% | 5m |

`App restarted` is expected right after a deploy; use a Grafana silence for
planned maintenance if needed. Dashboard and alert provisioning are file-based:
edit the embedded configs in `docker-compose.monitoring.yml` and redeploy rather
than editing them in the UI (UI changes are overwritten).

## Networking and security

- `monitoring` is an internal bridge network for all monitoring containers.
- `docker-api` is an internal network shared only by the socket proxy, Alloy,
  and Telegraf. The Docker socket is mounted read-only into the proxy, which
  allows only container/network/info/version/ping GET requests (`POST=0`);
  Alloy and Telegraf never access the Docker socket directly.
- `dokploy-network` is external and used for Grafana (public domain/edge), the
  Blackbox local Traefik probe, and Prometheus' app scrape.
- `kitabsetu-db` is an external network alias for PostgreSQL access by the
  exporter. Its real Docker network name is `${KITABSETU_DB_NETWORK:-dokploy-network}`.
- Node exporter mounts the host root read-only at `/host` for CPU, memory, and
  disk metrics.
- Monitoring containers publish no host ports. Grafana is reachable only
  through the Dokploy/Traefik domain. Grafana disables anonymous access and
  sign-up and marks cookies `Secure`; always use HTTPS.
- `/api/metrics` is intentionally reachable on the public app domain so
  Prometheus can scrape it. It exposes only operational counters and latencies,
  with no credentials, query strings, or personal data. If you want to restrict
  it, add a Traefik middleware/allowlist while keeping the monitoring stack's
  Prometheus able to reach `/api/metrics`.
- Keep `GRAFANA_ADMIN_PASSWORD`, `KITABSETU_PG_DSN`, and SMTP credentials only
  in Dokploy's environment settings; never commit them.

## Retention and resource limits

- Prometheus: 15 days or 5 GB, whichever is reached first (`prometheus_data`
  volume).
- Loki: 14 days on filesystem storage (`loki_data` volume), with ingestion
  limits and only KitabSetu/CM Library and monitoring containers included.
- Alloy: drops noisy info/debug logs from monitoring services, labels levels,
  and skips logs older than one hour on initial startup; it resumes tailing new
  logs after restarts.
- Grafana data and Alloy state persist in named Docker volumes
  (`grafana_data`, `alloy_data`).
- Configured memory limits total about 2.25 GB across the nine containers
  (Grafana 768 MB, Prometheus 512 MB, Loki 384 MB, Alloy 256 MB, Telegraf
  128 MB, Docker API proxy 96 MB, Postgres exporter 48 MB, node exporter 32 MB,
  Blackbox 32 MB). Typical usage is much lower, but leave headroom on the
  server for the app and PostgreSQL.

## Troubleshooting

- **Database up = 0 / Postgres exporter = 0**: check the DSN host, port, database
  name, and URL-encoded password; check that `KITABSETU_DB_NETWORK` matches the
  network where PostgreSQL is reachable and that container DNS resolves the
  host (`postgres` for the bundled Compose database). Check the
  `kitabsetu-postgres-exporter` logs in Dokploy for
  `Error opening connection to database`. For plain Docker PostgreSQL, keep
  `PGSSLMODE=disable`; for a TLS-enforcing server use `?sslmode=require` (or
  stronger) in the DSN.
- **Site is down alert while `uptime-public` is healthy**: the local probe
  cannot resolve or reach `dokploy-traefik` on `dokploy-network`. Check the
  Traefik container name with `docker ps --format '{{.Names}}'` and confirm the
  monitoring stack is attached to the same network as Traefik. The public probe
  (`uptime-public`) still reflects real external availability.
- **App metrics scrape = 0**: open `https://kitabsetu.online/api/metrics` from a
  browser or the server; confirm the domain resolves publicly and the app is
  returning `200` with `kitabsetu_database_up 1`. If your public domain is not
  `kitabsetu.online`, update the `kitabsetu-app`, `uptime`, and `uptime-public`
  targets and the Blackbox `Host`/SNI in `docker-compose.monitoring.yml`.
- **No logs in Loki**: confirm the app container names contain `kitabsetu`,
  `cm-library`, `cm_library`, or `kmon` and check `kitabsetu-alloy` logs. New
  containers are discovered every 15 seconds; old logs are not replayed.
- **Alert emails not delivered**: set `SMTP_HOST` (and credentials/port if
  required) and `SMTP_FROM`, then use the contact point test in Grafana. Also
  check spam and that `ALERT_EMAIL` is correct. Without SMTP, check alerts under
  **Alerting → Alert rules** in Grafana.
- **Grafana login loops or redirects to the wrong host**: `GRAFANA_HOST` must
  be exactly the HTTPS hostname mapped in Dokploy (no scheme/path), and the
  domain must use HTTPS because secure cookies are enabled. Clear old cookies
  after changing the domain.
- **Validating Compose locally**: set the required variables in your shell and
  run
  `docker compose -f docker-compose.monitoring.yml config -q`. The Compose file
  embeds all Prometheus/Loki/Alloy/Telegraf/Blackbox/Grafana configs under
  `configs:`; if you edit embedded content, escape literal `$` as `$$` so
  Compose interpolation preserves it, then run the same validation command.
