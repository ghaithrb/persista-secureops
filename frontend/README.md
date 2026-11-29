# Angular frontend

This is the Persista SecureOps Angular application, organized with MVC responsibilities:

- `src/app/pages/` — route-level screens.
- `src/app/components/` — reusable UI elements.
- `src/app/layouts/` — shared application layouts.
- `src/app/models/` — typed UI data models.
- `src/app/services/` — API communication.
- `src/app/contexts/` — authentication state via an Angular injectable service and signals.
- `src/app/routes/` — route configuration and guards.
- `src/app/middleware/` — HTTP interceptors.
- `src/app/utils/` — reusable pure helpers.
- `src/styles/` — global styles; `src/assets/` — static assets.

Angular does not use React-style hooks; reusable state and behavior use Angular services, signals, and guards instead.

For the API mapping and isolated Docker Compose setup, see the repository [README](../README.md).

## Development

```powershell
npm start
npm run build
npm test
```
