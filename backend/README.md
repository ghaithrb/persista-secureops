# NestJS API

The API is organized by feature and responsibility:

- `src/routes/` — Nest feature modules and shared route definitions.
- `src/controllers/` — HTTP request and response handling by domain.
- `src/services/` — business and application logic by domain.
- `src/repositories/` — PostgreSQL queries and data access.
- `src/middleware/` — JWT/role/agent guards, audit interceptor, and exception filter.
- `src/models/` and `src/validators/` — domain data types and validated request DTOs.
- `src/config/`, `src/utils/`, and `src/views/` — configuration, helpers, and API response formatting.

Repository coverage is partial: authentication, alerts, and users still contain some database queries in their services. Dedicated notification delivery is not implemented. See the project [README](../README.md) for the application layout, external PostgreSQL setup, and validation limits.

## Development

```powershell
npm run start:dev
npm run build
npm test
npm run test:e2e
```

Set the `DB_*`, `JWT_ACCESS_SECRET` and `PROBE_ALLOWED_TARGETS` environment variables before starting the API. Docker Compose connects to the existing external PostgreSQL 17 service; it does not run a PostgreSQL container or apply migrations.
