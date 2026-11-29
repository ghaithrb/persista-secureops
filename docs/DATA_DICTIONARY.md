# Dictionnaire de données — Persista SecureOps

## Portée et conventions

Ce dictionnaire décrit les tables définies par `database/migrations/001_create_inventory_tables.sql` à `004_audit_log.up.sql`. Il est fondé sur les migrations du dépôt ; le schéma présent en base a été inspecté antérieurement et ses dix tables publiques ont été rapportées présentes. Les migrations `003` et `004` ne sont pas exécutées par Docker Compose.

`NOT NULL` et les valeurs par défaut sont repris des scripts SQL. Les colonnes sans `NOT NULL` sont nullable. Les champs typés `BIGSERIAL` sont des identifiants générés par séquence. Les valeurs d’exemple et les rôles ne sont pas des données réelles.

## Vue logique

```mermaid
erDiagram
  HOSTS ||--o{ SERVICES : "héberge (CASCADE)"
  HOSTS ||--o{ METRIC_SAMPLES : "reçoit (CASCADE)"
  SERVICES ||--o{ PROBE_RESULTS : "produit (CASCADE)"
  SERVICES o|--o{ ALERT_RULES : "cible disponibilité"
  HOSTS o|--o{ ALERT_RULES : "cible métrique (CASCADE)"
  ALERT_RULES o|--o{ INCIDENTS : "déclenche (SET NULL)"
  SERVICES o|--o{ INCIDENTS : "concerne (SET NULL)"
  HOSTS o|--o{ INCIDENTS : "concerne (SET NULL)"
  INCIDENTS ||--o{ ALERT_EVENTS : "historise (CASCADE)"
  USERS ||--o{ SESSIONS : "possède (CASCADE)"
  USERS o|--o{ ALERT_EVENTS : "acteur (SET NULL)"
  USERS o|--o{ AUDIT_LOGS : "acteur (SET NULL)"
```

Le côté optionnel des règles et incidents est représenté comme facultatif en raison des clés étrangères nullable et des règles applicatives. Les contraintes imposent qu’une règle cible soit cohérente avec son type. Les relations sans contrainte physique, mais seulement exposées par une jointure applicative, ne sont pas ajoutées.

## Détails par table

### `hosts`

| Colonne | Type SQL | Null | Défaut | Clé / contrainte |
|---|---|---:|---|---|
| `id` | `BIGSERIAL` | Non | séquence | PK |
| `name` | `VARCHAR(100)` | Non | — | — |
| `hostname` | `VARCHAR(255)` | Non | — | `hosts_hostname_unique` |
| `ip_address` | `VARCHAR(45)` | Oui | — | — |
| `environment` | `VARCHAR(50)` | Non | `'development'` | — |
| `description` | `TEXT` | Oui | — | — |
| `is_active` | `BOOLEAN` | Non | `TRUE` | — |
| `created_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |
| `updated_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |
| `agent_token_hash` | `CHAR(64)` | Oui | — | Ajout migration 003 |

### `services`

| Colonne | Type SQL | Null | Défaut | Clé / contrainte |
|---|---|---:|---|---|
| `id` | `BIGSERIAL` | Non | séquence | PK |
| `host_id` | `BIGINT` | Non | — | FK `hosts(id) ON DELETE CASCADE` |
| `name` | `VARCHAR(100)` | Non | — | — |
| `service_type` | `VARCHAR(10)` | Non | — | `services_type_check`: `HTTP`, `TCP` |
| `target` | `VARCHAR(500)` | Non | — | — |
| `port` | `INTEGER` | Oui | — | `services_port_check`: NULL ou 1–65535 |
| `labels` | `JSONB` | Non | `'{}'::jsonb` | — |
| `check_interval_seconds` | `INTEGER` | Non | `60` | `services_interval_check`: >= 60 |
| `is_active` | `BOOLEAN` | Non | `TRUE` | — |
| `created_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |
| `updated_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |

### `probe_results`

| Colonne | Type SQL | Null | Défaut | Clé / contrainte |
|---|---|---:|---|---|
| `id` | `BIGSERIAL` | Non | séquence | PK |
| `service_id` | `BIGINT` | Non | — | FK `services(id) ON DELETE CASCADE` |
| `status` | `VARCHAR(20)` | Non | — | `probe_results_status_check`: `UP`, `DOWN`, `ERROR` |
| `response_time_ms` | `INTEGER` | Oui | — | NULL ou >= 0 |
| `status_code` | `INTEGER` | Oui | — | — |
| `error_message` | `TEXT` | Oui | — | — |
| `checked_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |

### `users`

| Colonne | Type SQL | Null | Défaut | Clé / contrainte |
|---|---|---:|---|---|
| `id` | `BIGSERIAL` | Non | séquence | PK |
| `username` | `VARCHAR(80)` | Non | — | UNIQUE |
| `password_hash` | `TEXT` | Non | — | Ne stocke pas le mot de passe clair |
| `role` | `VARCHAR(20)` | Non | `'READ_ONLY'` | `users_role_check`: `ADMIN`, `READ_ONLY` |
| `created_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |
| `updated_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |

### `sessions`

| Colonne | Type SQL | Null | Défaut | Clé / contrainte |
|---|---|---:|---|---|
| `id` | `BIGSERIAL` | Non | séquence | PK |
| `user_id` | `BIGINT` | Non | — | FK `users(id) ON DELETE CASCADE` |
| `token_hash` | `CHAR(64)` | Non | — | UNIQUE ; empreinte du refresh token |
| `expires_at` | `TIMESTAMPTZ` | Non | — | — |
| `created_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |

### `metric_samples`

| Colonne | Type SQL | Null | Défaut | Clé / contrainte |
|---|---|---:|---|---|
| `id` | `BIGSERIAL` | Non | séquence | PK |
| `host_id` | `BIGINT` | Non | — | FK `hosts(id) ON DELETE CASCADE` |
| `cpu_percent` | `NUMERIC(5,2)` | Non | — | `metric_samples_cpu_check`: 0–100 |
| `memory_percent` | `NUMERIC(5,2)` | Non | — | `metric_samples_memory_check`: 0–100 |
| `disk_percent` | `NUMERIC(5,2)` | Non | — | `metric_samples_disk_check`: 0–100 |
| `disk_details` | `JSONB` | Non | `'[]'::jsonb` | Détails par point de montage |
| `availability_status` | `VARCHAR(16)` | Non | `'UP'` | `UP`, `DOWN`, `UNKNOWN` |
| `sampled_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |

### `alert_rules`

| Colonne | Type SQL | Null | Défaut | Clé / contrainte |
|---|---|---:|---|---|
| `id` | `BIGSERIAL` | Non | séquence | PK |
| `service_id` | `BIGINT` | Oui après migration 003 | — | FK `services(id) ON DELETE CASCADE` |
| `host_id` | `BIGINT` | Oui | — | FK `hosts(id) ON DELETE CASCADE` |
| `name` | `VARCHAR(150)` | Non | — | — |
| `rule_type` | `VARCHAR(30)` | Non | `'AVAILABILITY'` | `AVAILABILITY`, `CPU`, `RAM`, `DISK` |
| `condition_type` | `VARCHAR(40)` | Non | `'CONSECUTIVE_FAILURES'` | `CONSECUTIVE_FAILURES`, `GREATER_THAN` |
| `threshold` | `INTEGER` | Non | `3` dans la migration 002 | 1–100 |
| `severity` | `VARCHAR(20)` | Non | `'WARNING'` | `INFO`, `WARNING`, `CRITICAL` |
| `is_active` | `BOOLEAN` | Non | `TRUE` | — |
| `created_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |
| `updated_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |
| `cooldown_seconds` | `INTEGER` | Non | `300` | 0–86400 |

Contrainte `alert_rules_target_check` : une règle `AVAILABILITY` requiert `service_id`, sans `host_id`, et `CONSECUTIVE_FAILURES`; une règle `CPU`/`RAM`/`DISK` requiert `host_id`, sans `service_id`, et `GREATER_THAN`.

### `incidents`

| Colonne | Type SQL | Null | Défaut | Clé / contrainte |
|---|---|---:|---|---|
| `id` | `BIGSERIAL` | Non | séquence | PK |
| `rule_id` | `BIGINT` | Oui | — | FK `alert_rules(id) ON DELETE SET NULL` |
| `service_id` | `BIGINT` | Oui | — | FK `services(id) ON DELETE SET NULL` |
| `host_id` | `BIGINT` | Oui | — | FK `hosts(id) ON DELETE SET NULL` |
| `title` | `VARCHAR(200)` | Non | — | — |
| `description` | `TEXT` | Oui | — | — |
| `severity` | `VARCHAR(20)` | Non | `'WARNING'` | `INFO`, `WARNING`, `CRITICAL` |
| `status` | `VARCHAR(20)` | Non | `'OPEN'` | `OPEN`, `ACKNOWLEDGED`, `RESOLVED` |
| `occurrence_count` | `INTEGER` | Non | `1` | >= 1 |
| `opened_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |
| `last_seen_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |
| `acknowledged_at` | `TIMESTAMPTZ` | Oui | — | — |
| `resolved_at` | `TIMESTAMPTZ` | Oui | — | — |
| `last_alert_at` | `TIMESTAMPTZ` | Oui | — | Ajout migration 003 |

### `alert_events`

| Colonne | Type SQL | Null | Défaut | Clé / contrainte |
|---|---|---:|---|---|
| `id` | `BIGSERIAL` | Non | séquence | PK |
| `incident_id` | `BIGINT` | Non | — | FK `incidents(id) ON DELETE CASCADE` |
| `rule_id` | `BIGINT` | Oui | — | FK `alert_rules(id) ON DELETE SET NULL` |
| `actor_user_id` | `BIGINT` | Oui | — | FK `users(id) ON DELETE SET NULL` |
| `event_type` | `VARCHAR(20)` | Non | — | `TRIGGERED`, `REPEATED`, `ACKNOWLEDGED`, `RESOLVED` |
| `message` | `TEXT` | Non | — | — |
| `created_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |

### `audit_logs`

| Colonne | Type SQL | Null | Défaut | Clé / contrainte |
|---|---|---:|---|---|
| `id` | `BIGSERIAL` | Non | séquence | PK |
| `actor_user_id` | `BIGINT` | Oui | — | FK `users(id) ON DELETE SET NULL` |
| `actor_username` | `VARCHAR(80)` | Oui | — | — |
| `actor_role` | `VARCHAR(20)` | Oui | — | — |
| `action` | `VARCHAR(10)` | Non | — | méthode HTTP observée |
| `resource` | `VARCHAR(120)` | Non | — | — |
| `resource_id` | `VARCHAR(80)` | Oui | — | — |
| `request_path` | `TEXT` | Non | — | chemin, sans corps de requête dans l’interceptor |
| `created_at` | `TIMESTAMPTZ` | Non | `NOW()` | — |

## Index définis par les migrations

| Index | Table / colonnes | Type |
|---|---|---|
| `hosts_hostname_unique` | `hosts(hostname)` | UNIQUE |
| `idx_services_host_id` | `services(host_id)` | B-tree |
| `idx_probe_results_service_checked` | `probe_results(service_id, checked_at DESC)` | B-tree |
| `idx_alert_rules_service` | `alert_rules(service_id)` | B-tree |
| `idx_incidents_active_rule_target` | `incidents(rule_id, COALESCE(service_id,0), COALESCE(host_id,0))` | UNIQUE partiel, statuts actifs, créé en 003 |
| `idx_incidents_status` | `incidents(status)` | B-tree |
| `idx_incidents_opened_at` | `incidents(opened_at DESC)` | B-tree |
| `idx_sessions_expiry` | `sessions(expires_at)` | B-tree |
| `idx_metric_samples_host_sampled` | `metric_samples(host_id, sampled_at DESC)` | B-tree |
| `idx_alert_events_incident_created` | `alert_events(incident_id, created_at DESC)` | B-tree |
| `idx_audit_logs_created_at` | `audit_logs(created_at DESC, id DESC)` | B-tree |
| `idx_audit_logs_actor_created` | `audit_logs(actor_user_id, created_at DESC)` | B-tree |

Les indexes et contraintes ci-dessus proviennent des migrations SQL. Aucun index additionnel non présent dans les fichiers n’est affirmé.

## Historique du schéma

1. `001_create_inventory_tables.sql` : inventaire, services, résultats des sondes.
2. `002_create_alert_tables.sql` : règles de disponibilité et incidents.
3. `003_auth_metrics_events.up.sql` : comptes/sessions, tokens d’agent, mesures, règles métriques, événements d’alerte et cooldown.
4. `004_audit_log.up.sql` : journal d’audit.

`003_auth_metrics_events.down.sql` contient des garde-fous avant suppression ; `004_audit_log.down.sql` supprime `audit_logs`. Un moteur de migration automatique n’a pas été vérifié dans l’application.
