# Persista SecureOps

**Persista SecureOps** is a self-hosted monitoring and incident-management application for hosts and services that you own or are explicitly authorized to monitor. It brings service availability checks, host resource metrics, alert rules, and incident history into one web console.

The project is designed for small infrastructure and lab environments where operators need a clear view of monitored machines and services without deploying a large monitoring platform. It does not scan networks: probes are limited to targets explicitly configured in the API allowlist.

> The interface labels are currently in French. The API, backend, agents, and database schema are organized as a modular TypeScript/Node.js project.

## Highlights

- Inventory hosts and the HTTP/TCP services associated with them.
- Run scheduled HTTP and TCP availability probes and retain their results.
- Receive CPU, memory, disk, and availability samples from per-host agents.
- Create availability and resource-threshold rules; track incidents through open, acknowledged, and resolved states.
- View recent activity, service status, resource history, and incident summaries in the dashboard.
- Authenticate operators as ADMIN or READ_ONLY, with a separate bearer token for each monitoring agent.
- Deploy the web application with Docker Compose while keeping PostgreSQL external to the Compose stack.

## Screenshots

These captures use synthetic demonstration records. They show the application UI and do not contain data from a connected production database.

![Persista SecureOps sign-in screen](docs/screenshots/login.png)

![Persista SecureOps monitoring dashboard with synthetic sample data](docs/screenshots/dashboard.png)

![Persista SecureOps incident list with synthetic sample data](docs/screenshots/incidents.png)

## Architecture

The API owns scheduling, target validation, alert evaluation, and persistence. The browser reaches the API through the frontend's Nginx reverse proxy. PostgreSQL is an external service; the Compose file starts only the API and web frontend.

```mermaid
flowchart LR
    Operator[Operator] --> Browser[Angular web UI]
    Browser -->|HTML and assets| Web[Nginx frontend]
    Browser -->|/api requests| Web
    Web -->|reverse proxy| API[NestJS REST API]
    API -->|read and write| DB[(External PostgreSQL)]
    API -->|scheduled HTTP or TCP checks| Targets[Allowlisted services]
    WinAgent[Windows Node.js agent] -->|host bearer token and metrics| API
    LinuxAgent[Ubuntu agent container] -->|host bearer token and metrics| API
```

## Features

### Web dashboard

The dashboard summarizes available and stale hosts and services, active and critical incidents, resource utilization, recent probe status, and recent alert activity. It supports 24-hour and 7-day views and optional host filtering.

| Screen | Purpose |
| --- | --- |
| Dashboard | Host/service availability, resource trends, incidents, and activity. |
| Hosts | Inventory of monitored machines; administrators can create, edit, and remove hosts. |
| Services | HTTP/TCP targets and check intervals; administrators can manage service definitions. |
| Metrics | Historical host resource samples. |
| Alert rules | Availability and CPU/RAM/disk thresholds, severity, and cooldown settings. |
| Incidents | Incident status and administrator acknowledge/resolve actions. |
| Alert events | Trigger, repeat, acknowledgement, and resolution history. |
| Users | Administrator-only account and role management. |
| Audit | Administrator-only record of selected mutating API requests. |
| My account | Information for the signed-in account. |

### API and monitoring

The NestJS API exposes versioned routes under **/api/v1**. Swagger UI is available at **/api/docs**.

| Area | Main routes |
| --- | --- |
| Authentication | POST /auth/bootstrap, POST /auth/login, POST /auth/refresh, POST /auth/logout, GET /auth/me |
| Hosts and services | GET/POST /hosts; GET/PUT/DELETE /hosts/:id; GET/POST /services; GET/PUT/DELETE /services/:id |
| Metrics and agents | POST /hosts/:id/metrics; GET /hosts/:id/metrics; POST /hosts/:id/agent-token; GET /metrics |
| Probes | POST /probes/services/:id/probe; GET /probes/services/:id/status; GET /probes/services/:id/results |
| Alert rules and incidents | /alerts/rules; /alerts/events; /alerts/incidents; PATCH /alerts/incidents/:id/acknowledge and /resolve |
| Dashboard and health | GET /dashboard; GET /health |
| Users and audit | GET/POST /users; PATCH /users/:id/role; DELETE /users/:id; GET /audit |

All application routes require a valid user access token unless explicitly public. Read operations are available to authenticated users; administrative mutations are protected by the ADMIN role. Metric ingestion uses a host-specific agent token instead of a user JWT.

### Probe and alert lifecycle

The API scheduler checks active services every five seconds and runs each service when its configured interval is due (at least 60 seconds). HTTP checks accept status codes from 200 through 399 as available. TCP checks test whether a connection can be established.

Probe targets must match an exact host:port entry in PROBE_ALLOWED_TARGETS. DNS results are checked before a connection is made. HTTP URLs containing credentials or fragments are rejected. For local Docker demonstrations, host.docker.internal is handled as an explicitly allowlisted Docker host gateway.

Availability rules can open an incident after consecutive failed checks. CPU, RAM, and disk rules compare host measurements with configured thresholds. Incidents retain their event history and can be acknowledged or resolved by an administrator. Cooldown settings limit repeated alert events.

### Host agents

The Windows agent is a Node.js process that collects CPU, memory, and disk usage with systeminformation and uploads a sample every 60 seconds by default. It reports only the configured host ID and does not scan the host's network.

The agent reports UP with each successful metrics upload. A missing or outdated sample is treated as stale according to the API's age limit; the agent is not a separate network ping service.

An Ubuntu 24.04 demonstration image is built separately from Compose using **agent/Dockerfile.ubuntu**. The agent authenticates with a one-time-issued host bearer token; the database stores its SHA-256 hash. Keep the raw token in a private environment file and issue a replacement if it is lost.

## Technology

| Layer | Tools |
| --- | --- |
| Frontend | Angular 21, TypeScript, standalone components, signals, Angular Router, SCSS |
| API | NestJS 11, TypeScript, Swagger, class-validator/class-transformer |
| Database access | PostgreSQL 17 and the pg connection pool with parameterized SQL |
| Database schema | PostgreSQL migrations in database/migrations/ |
| Web serving | Nginx reverse proxy and static Angular build |
| Containers | Dockerfiles based on Node.js 24 and Docker Compose |
| Monitoring agent | Node.js 24, systeminformation; a separate Ubuntu 24.04 image is provided |
| Backend tests | Jest |
| Frontend tests | Angular's unit-test builder with Vitest |

## Repository layout

    .
    ├── agent/
    │   ├── secureops-agent.js       # Windows/Linux Node.js metrics process
    │   └── Dockerfile.ubuntu        # Separate Ubuntu demonstration image
    ├── backend/
    │   └── src/
    │       ├── config/              # PostgreSQL pool and configuration
    │       ├── controllers/         # HTTP controllers
    │       ├── middleware/          # JWT, role, agent guards, audit, errors
    │       ├── repositories/        # SQL queries and persistence
    │       ├── routes/              # NestJS feature modules and route constants
    │       ├── services/            # Domain logic and probe scheduler
    │       └── validators/          # Request DTOs and validation
    ├── database/
    │   └── migrations/              # Ordered PostgreSQL schema changes
    ├── docs/
    │   └── screenshots/             # README UI captures
    ├── frontend/
    │   └── src/app/
    │       ├── contexts/            # Authentication/session state
    │       ├── layouts/             # Authenticated application shell
    │       ├── middleware/          # HTTP authentication interceptor
    │       ├── pages/               # Login, dashboard, and data screens
    │       ├── routes/              # Route configuration and guards
    │       └── services/            # API client
    ├── scripts/
    │   └── ServiceDemo.ps1          # Loopback-only HTTP/TCP demo controls
    ├── docker-compose.yml            # API and frontend services only
    └── README.md

## Requirements

- Docker Desktop with its Linux container engine enabled.
- An accessible PostgreSQL 17 database. PostgreSQL is not started by this repository's Compose file.
- Node.js 24 and npm 11 for local development or builds outside Docker.
- A Windows or Ubuntu host you own or are authorized to monitor, if you want to run an agent.

## Run the application with Docker Compose

### 1. Prepare PostgreSQL

Create an application database and user, then apply the migration files in order:

1. database/migrations/001_create_inventory_tables.sql
2. database/migrations/002_create_alert_tables.sql
3. database/migrations/003_auth_metrics_events.up.sql
4. database/migrations/004_audit_log.up.sql

Use an administrative PostgreSQL client and take a backup before applying schema changes. Compose does not apply migrations, create a database, seed demo records, or copy data.

The API container must be able to reach PostgreSQL. With Docker Desktop on Windows, the default host is host.docker.internal; set the port and firewall/PostgreSQL listen configuration to match your database.

### 2. Configure the local environment

Copy the safe template and edit the local copy:

    Copy-Item .env.docker.example .env.docker

Set these values in .env.docker:

| Variable | Purpose |
| --- | --- |
| DB_HOST, DB_PORT | Address and port of the external PostgreSQL server. |
| DB_NAME, DB_USER, DB_PASSWORD | Database name and credentials. Use a dedicated least-privilege application account. |
| JWT_ACCESS_SECRET | Long, randomly generated signing secret. Keep it private. |
| JWT_ACCESS_TTL_SECONDS, JWT_REFRESH_TTL_SECONDS | Access and refresh session lifetimes. |
| PROBE_ALLOWED_TARGETS | Comma-separated exact host:port pairs that the probe scheduler may contact. |
| CORS_ORIGINS | Browser origins allowed by the API. |
| API_PORT, WEB_PORT | Host ports for the API and web interface; defaults are 3001 and 8080. |

The API defaults metric/probe staleness limits to 180 seconds. Optional METRIC_MAX_AGE_SECONDS and PROBE_MAX_AGE_SECONDS values can raise those limits; each must be at least 60 seconds. Never use the sample probe targets outside a local demonstration, and do not commit .env.docker.

### 3. Build and start the application

    docker compose --env-file .env.docker up --build -d
    docker compose --env-file .env.docker ps

Open the web interface at http://localhost:8080. The API health endpoint is http://localhost:3001/api/v1/health, and Swagger is at http://localhost:3001/api/docs.

Both published ports bind to 127.0.0.1 by default. The frontend Nginx container serves the Angular build and proxies /api/ requests to the API container. The database remains outside the Compose network and is reached from the API container using the configured database host.

Useful operational commands:

    docker compose --env-file .env.docker logs -f api
    docker compose --env-file .env.docker logs -f frontend
    docker compose --env-file .env.docker down

The down command removes the application containers and network; it does not remove or reset the external PostgreSQL database.

### 4. Create the first administrator

After the API is healthy and can reach PostgreSQL, create the first account once:

    $payload = @{
      username = "admin"
      password = "<choose-a-unique-password-at-least-12-characters>"
    } | ConvertTo-Json

    Invoke-RestMethod -Method Post -Uri "http://localhost:3001/api/v1/auth/bootstrap" -ContentType "application/json" -Body $payload

    Remove-Variable payload

Bootstrap is public but succeeds only while no administrator has been created. Sign in through the web interface after setup.

## Run a monitoring agent

### Windows agent

From the repository root, set the API address, host ID, and token issued by an administrator, then start the process:

    $env:AGENT_API_URL = "https://your-api.example"
    $env:AGENT_HOST_ID = "<host-id>"
    $env:HOST_AGENT_TOKEN = "<one-time-host-token>"
    $env:AGENT_INTERVAL_SECONDS = "60"
    node agent/secureops-agent.js

In production the agent requires HTTPS. Keep the token in a private environment file or secret store rather than in source control. The API stores only its hash.

### Ubuntu demonstration container

Build the Ubuntu 24.04 image:

    docker build -f agent\Dockerfile.ubuntu -t persista-secureops-agent:24.04 agent

Create a private env file outside the repository with AGENT_API_URL, AGENT_HOST_ID, and HOST_AGENT_TOKEN, then attach the agent to the Compose network:

    docker network ls
    docker run -d --name persista-ubuntu-agent --network <compose-project>_secureops --hostname ubuntu-demo --restart unless-stopped --env-file C:\path\to\ubuntu-agent.env persista-secureops-agent:24.04

Use http://api:3001 for AGENT_API_URL when the container is attached to the same Compose network. The exact network name depends on the Compose project name.

## Local HTTP/TCP probe demonstration

The PowerShell helper in scripts/ServiceDemo.ps1 controls two local demonstration services: HTTP on 127.0.0.1:4000 and TCP on 127.0.0.1:4001. It is intended for local probe demonstrations and operates only on those named demo containers.

    .\scripts\ServiceDemo.ps1 -Action Setup -Service Both
    .\scripts\ServiceDemo.ps1 -Action Status -Service Both
    .\scripts\ServiceDemo.ps1 -Action Stop -Service HTTP
    .\scripts\ServiceDemo.ps1 -Action Start -Service HTTP
    .\scripts\ServiceDemo.ps1 -Action Stop -Service TCP
    .\scripts\ServiceDemo.ps1 -Action Start -Service TCP

For probes initiated by the API container, configure the test services to use host.docker.internal and add the exact corresponding host:port entries to PROBE_ALLOWED_TARGETS. The demo script itself does not create application incidents; the scheduler creates incidents after the configured failure threshold is reached.

## Configuration for local development

The backend loads environment values with dotenv. When starting it from the backend/ directory, provide a local backend/.env or set the variables in the shell. Do not copy real credentials into tracked files.

Required backend settings are DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, and JWT_ACCESS_SECRET. Set CORS_ORIGINS to the frontend origin. The frontend uses same-origin /api/v1 URLs; Docker's Nginx configuration supplies the API proxy. For a standalone Angular dev server, configure an equivalent local API proxy in your development environment.

Install dependencies and run the build/test commands:

    npm ci --prefix backend
    npm ci --prefix frontend

    npm --prefix backend run start:dev
    npm --prefix frontend start

    npm --prefix backend run build
    npm --prefix backend test
    npm --prefix backend run test:e2e
    npm --prefix frontend run build
    npm --prefix frontend test

Starting the backend also starts the in-process probe scheduler. Use only an environment with explicitly authorized probe targets.

## Database model

The ordered migrations define ten core tables:

| Table | Data |
| --- | --- |
| hosts | Monitored machine inventory and hashed agent-token reference. |
| services | HTTP/TCP targets and check intervals attached to hosts. |
| probe_results | Probe status, response time, HTTP status code, and error details. |
| metric_samples | CPU, memory, disk, availability, and per-disk details. |
| alert_rules | Service availability and host resource thresholds. |
| incidents | Open/acknowledged/resolved incident state and timestamps. |
| alert_events | Trigger, repeat, acknowledgement, and resolution history. |
| users | Usernames, password hashes, and roles. |
| sessions | Hashed refresh-token sessions and expiry. |
| audit_logs | Selected mutating request metadata and actor details. |

The schema uses foreign keys, check constraints, and indexes for common history queries. Inspect the migration SQL before applying it to an existing database.

## Security model and boundaries

- Passwords use bcrypt; legacy scrypt hashes are verified and upgraded after a successful login.
- Short-lived access JWTs are sent as bearer tokens. Refresh tokens use an HttpOnly, SameSite=Strict cookie; production cookies also use Secure. Refresh-session hashes are stored in PostgreSQL and rotated on refresh.
- The API reloads the current user and role from the database when validating access tokens. Backend guards enforce roles; frontend route guards are only a UI convenience.
- Host agents use individual opaque bearer tokens. The API stores token hashes and scopes each token to one active host.
- Request DTOs are transformed and validated globally; unknown properties are rejected.
- Probe targets must be explicitly allowlisted. Keep the allowlist narrow and limited to systems you are authorized to monitor.
- Docker-published API and frontend ports bind to loopback. Add a properly configured reverse proxy and TLS before exposing the application remotely.
- The scheduler and due-service state are held in one API process. Run a single API replica unless distributed scheduling/locking is added.
- No rate-limiting layer or outbound email/webhook notification provider is currently included.

## Known scope

- Docker Compose runs the API and frontend only; PostgreSQL and monitoring agents are separate.
- Compose does not apply migrations, create the initial account, or seed demo data.
- The Windows agent is a foreground Node.js process; configure your own service manager if it must restart automatically.
- Alerting currently records incidents and event history in PostgreSQL; external notifications are outside the current implementation.
- The audit endpoint and UI are administrator-only.
- No repository license file is currently present. Add a license before describing the project as open source or granting reuse rights.

## Contributing and validation

Build and test commands are listed above. Review all environment files, database dumps, private keys, editor configs, and report metadata before publishing changes. Do not commit real credentials, host-agent tokens, database backups, or personal/internal report documents.
