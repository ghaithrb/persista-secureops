# Inventaire API — Persista SecureOps

## Conventions

Préfixe global : `/api/v1` (dans `backend/src/main.ts`). Toutes les routes de ce document sont basées sur les contrôleurs NestJS et `backend/src/routes/api-routes.ts`.

- Les guards JWT et rôle sont globaux ; les endpoints explicitement `@Public()` sont exemptés du JWT guard.
- `ADMIN` est appliqué par `@Roles('ADMIN')` aux opérations listées.
- Les endpoints agent métriques utilisent `HostAgentGuard` et un jeton bearer propre à l’hôte ; ne pas utiliser de JWT administrateur.
- `ValidationPipe` global : transformation activée, whitelist et `forbidNonWhitelisted`.
- Formats de succès dérivés de `backend/src/views/api-response.view.ts`: `{status:"success", data:...}`, `{status:"success", count:n, data:[...]}`, `{status:"success", message:"..."}`.
- Formats d’erreur dérivés de `HttpExceptionFilter`: `{status:"error", message, path, timestamp}`.
- Les erreurs ci-dessous sont celles prévues par les exceptions du code et les guards ; l’énumération n’est pas un contrat OpenAPI exhaustif.

## Authentification — `AuthController`

Fichier : `backend/src/controllers/auth/auth.controller.ts`; préfixe `/auth`.

| Méthode | Route | Auth / rôle | Corps / paramètres | Réponse et erreurs principales |
|---|---|---|---|---|
| POST | `/auth/bootstrap` | Public | `BootstrapDto`: username conforme regex, password 12–1024 caractères | `dataView(user)` ; 400 validation, 409 admin déjà initialisé. |
| POST | `/auth/login` | Public | `LoginDto`: username, password | `dataView({user, accessToken})`; refresh cookie HttpOnly en Set-Cookie ; 401 identifiants invalides. |
| POST | `/auth/refresh` | Public au guard JWT ; refresh cookie requis | Cookie refresh ; aucun body métier | `dataView({user, accessToken})` et nouveau cookie ; 401 token absent/invalide/expiré. |
| POST | `/auth/logout` | Public au guard JWT | Cookie refresh facultatif | `messageView("Signed out")`, expiration cookie ; jeton absent n’est pas une erreur. |
| GET | `/auth/me` | JWT | Aucun | `dataView(user)` ; 401. |
| POST | `/auth/users` | JWT + ADMIN | `CreateUserDto` (username, password min 12, role optionnel) | `dataView(user)` ; 400, 409 username existant, 401/403. |

## Utilisateurs — `UsersController`

Fichier : `backend/src/controllers/users/users.controller.ts`. Le contrôleur complet porte `@Roles('ADMIN')`.

| Méthode | Route | Body/path | Réponse |
|---|---|---|---|
| GET | `/users` | Aucun | `listView(users)` |
| POST | `/users` | `CreateUserDto` | `dataView(user)` |
| PATCH | `/users/:id/role` | ID entier ; `UpdateUserRoleDto` avec `ADMIN` ou `READ_ONLY` | `dataView(user)` |
| DELETE | `/users/:id` | ID entier ; acteur depuis JWT | `messageView("User deleted")` |

Réponses d’erreur possibles selon l’action : 400 validation/ID, 401, 403, 404/409 selon service et base.

## Hôtes — `HostsController`

Fichier : `backend/src/controllers/hosts/hosts.controller.ts`.

| Méthode | Route | Auth / rôle | Données | Réponse |
|---|---|---|---|---|
| GET | `/hosts` | JWT | Aucun | `listView(hosts)` |
| GET | `/hosts/:id` | JWT | ID positif, `ParseIntPipe` | `dataView(host)` |
| POST | `/hosts` | ADMIN | `CreateHostDto` : name, hostname, ip_address?, environment?, description?, is_active? | `dataView(host)` |
| PUT | `/hosts/:id` | ADMIN | ID + `UpdateHostDto` | `dataView(host)` |
| DELETE | `/hosts/:id` | ADMIN | ID | `messageView("Host deleted successfully")` |

Le DTO contraint les longueurs et valide l’adresse IP éventuelle. Le hostname est unique en DB. Erreurs possibles : 400, 401/403, 404, conflit d’unicité selon le service.

## Services — `ServicesController`

Fichier : `backend/src/controllers/services/services.controller.ts`.

| Méthode | Route | Auth / rôle | Données | Réponse |
|---|---|---|---|---|
| GET | `/services` | JWT | Aucun | `listView(services)` |
| GET | `/services/:id` | JWT | ID entier | `dataView(service)` |
| POST | `/services` | ADMIN | `CreateServiceDto`: host_id, name, service_type, target, port?, labels?, interval?, is_active? | `dataView(service)` |
| PUT | `/services/:id` | ADMIN | ID + `UpdateServiceDto` | `dataView(service)` |
| DELETE | `/services/:id` | ADMIN | ID | `messageView("Service deleted successfully")` |

Le DTO exige `host_id >= 1`, des noms/cibles bornés, port optionnel 1–65535 et intervalle minimal 60 s. Les types et cibles autorisées sont validés par logique métier/politique de probe.

## Métriques — `MetricsController` et `MetricsHistoryController`

| Méthode | Route | Auth | Paramètres / corps | Réponse |
|---|---|---|---|---|
| POST | `/hosts/:id/metrics` | Public au niveau JWT + `HostAgentGuard` | ID hôte et `MetricUploadDto`: cpuPercent, memoryPercent, disks[], availabilityStatus, collectedAt? | `dataView(sample)` |
| GET | `/hosts/:id/metrics` | JWT utilisateur | ID hôte | `collectionView(history)` |
| POST | `/hosts/:id/agent-token` | JWT + ADMIN | ID hôte | `dataMessageView({token}, "Copy this token now; it will not be shown again")` |
| GET | `/metrics` | JWT utilisateur | `MetricsQueryDto`: range `24h` ou `7d`, host_id? | `collectionView(samples)` |

DTO métrique : CPU/mémoire/disque bornés 0–100, maximum 100 montages, mount <=500 caractères, date ISO si fournie, disponibilité `UP`, `DOWN` ou `UNKNOWN`. Erreurs possibles : 400 validation/date, 401 jeton d’hôte invalide, 404 hôte absent/inactif, 401/403 pour les routes utilisateur.

Exemple illustratif non exécuté :

```json
{
  "cpuPercent": 24.5,
  "memoryPercent": 58.2,
  "disks": [{"mount": "C:", "usagePercent": 71.4}],
  "availabilityStatus": "UP",
  "collectedAt": "2026-01-15T12:00:00.000Z"
}
```

## Probes — `ProbesController`

Préfixe `/probes/services/:id`.

| Méthode | Route | Auth / rôle | Réponse |
|---|---|---|---|
| POST | `/probes/services/:id/probe` | JWT + ADMIN | `dataView(result)` |
| GET | `/probes/services/:id/status` | JWT | `probeStatusView(serviceId, latest)` |
| GET | `/probes/services/:id/results` | JWT | `probeHistoryView(serviceId, results)` |

L’exécution échoue si service actif absent (404). La validation de cible peut produire 400 ; erreurs métier/DB sont formatées par le filtre global.

## Alertes et incidents — `AlertsController`

Préfixe `/alerts`.

| Méthode | Route | Auth / rôle | Paramètres / corps | Réponse |
|---|---|---|---|---|
| GET | `/alerts/rules` | JWT | Aucun | `listView(rules)` |
| POST | `/alerts/rules` | JWT + ADMIN | `CreateAlertRuleDto` | `dataView(rule)` |
| PUT | `/alerts/rules/:id` | JWT + ADMIN | `UpdateAlertRuleDto` | `dataView(rule)` |
| PATCH | `/alerts/rules/:id/toggle` | JWT + ADMIN | ID | `dataView(rule)` |
| DELETE | `/alerts/rules/:id` | JWT + ADMIN | ID | `messageView("Alert rule deleted")` |
| GET | `/alerts/events` | JWT | `limit` 1–500 (défaut 100), `offset` >=0 | `collectionView(events)` |
| GET | `/alerts/incidents` | JWT | status?, severity?, limit?, offset? | `collectionView(incidents)` |
| GET | `/alerts/incidents/:id` | JWT | ID | `dataView(incident)` |
| PATCH | `/alerts/incidents/:id/acknowledge` | JWT + ADMIN | ID ; user ID du guard | `dataView(incident)` |
| PATCH | `/alerts/incidents/:id/resolve` | JWT + ADMIN | ID ; user ID du guard | `dataView(incident)` |

Règles : disponibilité/service et CPU/RAM/DISK/hôte ; sévérité `INFO`, `WARNING` ou `CRITICAL`, cooldown 0–86400. L’existence d’une cible active est contrôlée par le service. Conflit de statut incident : 409 ; incident/règle absent : 404.

## Dashboard, santé et audit

| Méthode | Route | Auth / rôle | Paramètres | Réponse |
|---|---|---|---|---|
| GET | `/dashboard` | JWT | range `24h|7d`, host_id? | `dataView(summary)` |
| GET | `/health` | Public | Aucun | objet de santé API/DB ; 503 si test DB échoue |
| GET | `/audit` | JWT + ADMIN | limit 1–500 (défaut 100), offset >=0 | `collectionView(logs)` |

## Sécurité API et documentation

`JwtAuthGuard` valide le bearer token puis relit l’utilisateur courant depuis PostgreSQL. `RolesGuard` contrôle le rôle requis. Pour l’agent, `HostAgentGuard` hache le bearer token et compare au `agent_token_hash` de l’hôte actif. Les DTO sont appliqués par le `ValidationPipe` global. `HttpExceptionFilter` masque les détails des erreurs 500 dans la réponse et renvoie un format standard. Swagger est configuré sous `/api/docs`.

## Erreurs générales

Codes attendus selon les exceptions explicites : 400 validation ou cible invalide ; 401 authentification/agent invalide ; 403 rôle insuffisant ; 404 ressource absente/inactive ; 409 conflit métier/bootstrap/statut ; 503 santé DB ou création de session indisponible ; 500 pour erreur inattendue. Les codes exacts doivent être confirmés sur chaque service et cas ; aucune exécution API exhaustive n’est revendiquée.
