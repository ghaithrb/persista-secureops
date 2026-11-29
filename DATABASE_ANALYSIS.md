# Analyse du schema PostgreSQL - Persista SecureOps

## 1. Perimetre et methode

Cette analyse a ete produite le 14 novembre 2026 a partir du schema actif de la base utilisee par l'API du projet. Les catalogues PostgreSQL ont ete interroges dans une transaction `READ ONLY`; aucune donnee metier n'a ete lue, modifiee ou affichee. Les identifiants de connexion et les secrets n'ont pas ete reproduits.

- SGBD confirme : PostgreSQL 17.11.
- Base inspectee : `persista_secureops`.
- Schema applicatif observe : `public`.
- 10 tables applicatives ordinaires; 10 sequences associees aux colonnes `BIGSERIAL`.
- Aucune vue, vue materialisee ou table etrangere applicative observee.
- Les schemas systeme PostgreSQL (`pg_catalog`, `information_schema` et schemas TOAST) ne sont pas des tables applicatives et ne sont pas inclus dans le diagramme.
- Les fichiers `database/migrations/001_create_inventory_tables.sql` a `004_audit_log.up.sql` ont ete compares au schema reel. Ils expliquent la conception, mais l'etat des catalogues est la source de verite pour ce rapport.

La configuration de connexion se trouve dans `docker-compose.yml` (variables d'environnement injectees dans `api`) et `backend/src/config/database.config.ts` (configuration `pg`). Le conteneur API etait actif lors de l'inspection. Aucun contenu de fichier `.env` n'est inclus dans ce rapport.

### Limite sur l'historique des migrations

Les dix tables observees correspondent aux migrations versionnees 001 a 004, y compris `audit_logs`. Aucune table de suivi de migrations n'est presente parmi les tables applicatives; il n'est donc pas possible d'etablir par une table d'historique quelle commande ou date d'application a produit chaque objet. La presence des objets est confirmee par PostgreSQL; la chronologie precise ne l'est pas.

## 2. Diagramme UML textuel des tables

Notation : `PK` cle primaire, `FK` cle etrangere, `UQ` unicite. `NULL`/`NOT NULL` et les valeurs par defaut sont celles observees. Tous les `id` sont des `BIGINT` avec un defaut `nextval(...)` sur une sequence PostgreSQL (`BIGSERIAL`); ce sont des colonnes auto-incrementees par sequence, et non des colonnes `IDENTITY`.

```text
+----------------------------------------------------+
|                    ALERT_EVENTS                   |
+----------------------------------------------------+
| PK  id               : BIGINT NOT NULL AUTO        |
| FK  incident_id      : BIGINT NOT NULL             |
| FK  rule_id          : BIGINT NULL                 |
| FK  actor_user_id    : BIGINT NULL                 |
|     event_type       : VARCHAR(20) NOT NULL        |
|     message          : TEXT NOT NULL               |
|     created_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
+----------------------------------------------------+

+----------------------------------------------------+
|                    ALERT_RULES                    |
+----------------------------------------------------+
| PK  id               : BIGINT NOT NULL AUTO        |
| FK  service_id       : BIGINT NULL                 |
|     name             : VARCHAR(150) NOT NULL       |
|     rule_type        : VARCHAR(30) NOT NULL        |
|                       DEFAULT 'AVAILABILITY'       |
|     condition_type   : VARCHAR(40) NOT NULL        |
|                       DEFAULT 'CONSECUTIVE_FAILURES'|
|     threshold        : INTEGER NOT NULL DEFAULT 3  |
|     severity         : VARCHAR(20) NOT NULL        |
|                       DEFAULT 'WARNING'            |
|     is_active        : BOOLEAN NOT NULL DEFAULT true|
|     created_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
|     updated_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
| FK  host_id          : BIGINT NULL                 |
|     cooldown_seconds : INTEGER NOT NULL DEFAULT 300|
+----------------------------------------------------+

+----------------------------------------------------+
|                     AUDIT_LOGS                    |
+----------------------------------------------------+
| PK  id               : BIGINT NOT NULL AUTO        |
| FK  actor_user_id    : BIGINT NULL                 |
|     actor_username   : VARCHAR(80) NULL            |
|     actor_role       : VARCHAR(20) NULL            |
|     action           : VARCHAR(10) NOT NULL        |
|     resource         : VARCHAR(120) NOT NULL       |
|     resource_id      : VARCHAR(80) NULL            |
|     request_path     : TEXT NOT NULL               |
|     created_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
+----------------------------------------------------+

+----------------------------------------------------+
|                       HOSTS                        |
+----------------------------------------------------+
| PK  id               : BIGINT NOT NULL AUTO        |
|     name             : VARCHAR(100) NOT NULL       |
| UQ  hostname         : VARCHAR(255) NOT NULL       |
|     ip_address       : VARCHAR(45) NULL            |
|     environment      : VARCHAR(50) NOT NULL        |
|                       DEFAULT 'development'        |
|     description      : TEXT NULL                   |
|     is_active        : BOOLEAN NOT NULL DEFAULT true|
|     created_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
|     updated_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
|     agent_token_hash : CHAR(64) NULL               |
+----------------------------------------------------+

+----------------------------------------------------+
|                     INCIDENTS                      |
+----------------------------------------------------+
| PK  id               : BIGINT NOT NULL AUTO        |
| FK  rule_id          : BIGINT NULL                 |
| FK  service_id       : BIGINT NULL                 |
| FK  host_id          : BIGINT NULL                 |
|     title            : VARCHAR(200) NOT NULL       |
|     description      : TEXT NULL                   |
|     severity         : VARCHAR(20) NOT NULL        |
|                       DEFAULT 'WARNING'            |
|     status           : VARCHAR(20) NOT NULL        |
|                       DEFAULT 'OPEN'               |
|     occurrence_count : INTEGER NOT NULL DEFAULT 1  |
|     opened_at        : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
|     last_seen_at     : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
|     acknowledged_at  : TIMESTAMPTZ NULL            |
|     resolved_at      : TIMESTAMPTZ NULL            |
|     last_alert_at    : TIMESTAMPTZ NULL            |
+----------------------------------------------------+

+----------------------------------------------------+
|                   METRIC_SAMPLES                   |
+----------------------------------------------------+
| PK  id               : BIGINT NOT NULL AUTO        |
| FK  host_id          : BIGINT NOT NULL             |
|     cpu_percent      : NUMERIC(5,2) NOT NULL       |
|     memory_percent   : NUMERIC(5,2) NOT NULL       |
|     disk_percent     : NUMERIC(5,2) NOT NULL       |
|     disk_details     : JSONB NOT NULL              |
|                       DEFAULT '[]'::jsonb          |
|     availability_status: VARCHAR(16) NOT NULL      |
|                       DEFAULT 'UP'                 |
|     sampled_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
+----------------------------------------------------+

+----------------------------------------------------+
|                    PROBE_RESULTS                   |
+----------------------------------------------------+
| PK  id               : BIGINT NOT NULL AUTO        |
| FK  service_id       : BIGINT NOT NULL             |
|     status           : VARCHAR(20) NOT NULL        |
|     response_time_ms : INTEGER NULL                |
|     status_code      : INTEGER NULL                |
|     error_message    : TEXT NULL                   |
|     checked_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
+----------------------------------------------------+

+----------------------------------------------------+
|                      SERVICES                      |
+----------------------------------------------------+
| PK  id                   : BIGINT NOT NULL AUTO    |
| FK  host_id              : BIGINT NOT NULL         |
|     name                 : VARCHAR(100) NOT NULL   |
|     service_type         : VARCHAR(10) NOT NULL    |
|     target               : VARCHAR(500) NOT NULL   |
|     port                 : INTEGER NULL            |
|     labels               : JSONB NOT NULL          |
|                           DEFAULT '{}'::jsonb      |
|     check_interval_seconds: INTEGER NOT NULL       |
|                           DEFAULT 60               |
|     is_active            : BOOLEAN NOT NULL        |
|                           DEFAULT true             |
|     created_at           : TIMESTAMPTZ NOT NULL    |
|                           DEFAULT now()            |
|     updated_at           : TIMESTAMPTZ NOT NULL    |
|                           DEFAULT now()            |
+----------------------------------------------------+

+----------------------------------------------------+
|                       SESSIONS                     |
+----------------------------------------------------+
| PK  id               : BIGINT NOT NULL AUTO        |
| FK  user_id          : BIGINT NOT NULL             |
| UQ  token_hash       : CHAR(64) NOT NULL           |
|     expires_at       : TIMESTAMPTZ NOT NULL        |
|     created_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
+----------------------------------------------------+

+----------------------------------------------------+
|                        USERS                       |
+----------------------------------------------------+
| PK  id               : BIGINT NOT NULL AUTO        |
| UQ  username         : VARCHAR(80) NOT NULL        |
|     password_hash    : TEXT NOT NULL               |
|     role             : VARCHAR(20) NOT NULL        |
|                       DEFAULT 'READ_ONLY'           |
|     created_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
|     updated_at       : TIMESTAMPTZ NOT NULL        |
|                       DEFAULT now()                |
+----------------------------------------------------+
```

Le diagramme montre uniquement les attributs presents dans le schema actif. Les valeurs de hash sont des donnees sensibles en base; seules les colonnes sont documentees, jamais leurs contenus.

## 3. Contraintes, indexes et sequences

### 3.1 Contraintes observees

Le catalogue PostgreSQL contient **46 contraintes** :

- 10 cles primaires : `alert_events_pkey`, `alert_rules_pkey`, `audit_logs_pkey`, `hosts_pkey`, `incidents_pkey`, `metric_samples_pkey`, `probe_results_pkey`, `services_pkey`, `sessions_pkey`, `users_pkey`.
- 13 cles etrangeres, detaillees dans la section 4.
- 3 contraintes `UNIQUE` : `hosts_hostname_unique` (`hosts.hostname`), `sessions_token_hash_key` (`sessions.token_hash`) et `users_username_key` (`users.username`).
- 20 contraintes `CHECK` :
  - `alert_events_type_check` : type d'evenement parmi `TRIGGERED`, `REPEATED`, `ACKNOWLEDGED`, `RESOLVED`.
  - `alert_rules_condition_check` : `CONSECUTIVE_FAILURES` ou `GREATER_THAN`.
  - `alert_rules_cooldown_check` : cooldown entre 0 et 86400 secondes.
  - `alert_rules_severity_check` : `INFO`, `WARNING` ou `CRITICAL`.
  - `alert_rules_target_check` : une regle `AVAILABILITY` cible un service, une regle `CPU`/`RAM`/`DISK` cible un hote; les types de condition sont aussi associes.
  - `alert_rules_threshold_check` : seuil entre 1 et 100.
  - `alert_rules_type_check` : `AVAILABILITY`, `CPU`, `RAM` ou `DISK`.
  - `incidents_occurrence_check` : occurrence au moins egale a 1.
  - `incidents_severity_check` : `INFO`, `WARNING` ou `CRITICAL`.
  - `incidents_status_check` : `OPEN`, `ACKNOWLEDGED` ou `RESOLVED`.
  - `metric_samples_availability_check` : `UP`, `DOWN` ou `UNKNOWN`.
  - `metric_samples_cpu_check`, `metric_samples_disk_check`, `metric_samples_memory_check` : valeurs entre 0 et 100.
  - `probe_results_response_time_check` : temps de reponse nul ou positif.
  - `probe_results_status_check` : `UP`, `DOWN` ou `ERROR`.
  - `services_interval_check` : intervalle au moins egal a 60 secondes.
  - `services_port_check` : port nul ou compris entre 1 et 65535.
  - `services_type_check` : `HTTP` ou `TCP`.
  - `users_role_check` : `ADMIN` ou `READ_ONLY`.

Noms exacts des 13 contraintes FK observees :

`alert_events_actor_user_id_fkey`, `alert_events_incident_id_fkey`, `alert_events_rule_id_fkey`, `alert_rules_host_id_fkey`, `alert_rules_service_id_fkey`, `audit_logs_actor_user_id_fkey`, `incidents_host_id_fkey`, `incidents_rule_id_fkey`, `incidents_service_id_fkey`, `metric_samples_host_id_fkey`, `probe_results_service_id_fkey`, `services_host_id_fkey`, `sessions_user_id_fkey`.

### 3.2 Index observes

Les **24 indexes** repertories comprennent les indexes supports de PK/UNIQUE et les indexes fonctionnels de recherche :

| Table | Index | Definition / role |
|---|---|---|
| `alert_events` | `alert_events_pkey` | UNIQUE B-tree sur `id` |
| `alert_events` | `idx_alert_events_incident_created` | B-tree `(incident_id, created_at DESC)` |
| `alert_rules` | `alert_rules_pkey` | UNIQUE B-tree sur `id` |
| `alert_rules` | `idx_alert_rules_service` | B-tree sur `service_id` |
| `audit_logs` | `audit_logs_pkey` | UNIQUE B-tree sur `id` |
| `audit_logs` | `idx_audit_logs_actor_created` | B-tree `(actor_user_id, created_at DESC)` |
| `audit_logs` | `idx_audit_logs_created_at` | B-tree `(created_at DESC, id DESC)` |
| `hosts` | `hosts_pkey` | UNIQUE B-tree sur `id` |
| `hosts` | `hosts_hostname_unique` | UNIQUE B-tree sur `hostname` |
| `incidents` | `incidents_pkey` | UNIQUE B-tree sur `id` |
| `incidents` | `idx_incidents_active_rule_target` | UNIQUE partiel sur `(rule_id, COALESCE(service_id, 0), COALESCE(host_id, 0))` pour les incidents OPEN/ACKNOWLEDGED avec `rule_id` non nul |
| `incidents` | `idx_incidents_opened_at` | B-tree sur `opened_at DESC` |
| `incidents` | `idx_incidents_status` | B-tree sur `status` |
| `metric_samples` | `metric_samples_pkey` | UNIQUE B-tree sur `id` |
| `metric_samples` | `idx_metric_samples_host_sampled` | B-tree `(host_id, sampled_at DESC)` |
| `probe_results` | `probe_results_pkey` | UNIQUE B-tree sur `id` |
| `probe_results` | `idx_probe_results_service_checked` | B-tree `(service_id, checked_at DESC)` |
| `services` | `services_pkey` | UNIQUE B-tree sur `id` |
| `services` | `idx_services_host_id` | B-tree sur `host_id` |
| `sessions` | `sessions_pkey` | UNIQUE B-tree sur `id` |
| `sessions` | `sessions_token_hash_key` | UNIQUE B-tree sur `token_hash` |
| `sessions` | `idx_sessions_expiry` | B-tree sur `expires_at` |
| `users` | `users_pkey` | UNIQUE B-tree sur `id` |
| `users` | `users_username_key` | UNIQUE B-tree sur `username` |

### 3.3 Sequences

Les 10 sequences publiques observees sont `alert_events_id_seq`, `alert_rules_id_seq`, `audit_logs_id_seq`, `hosts_id_seq`, `incidents_id_seq`, `metric_samples_id_seq`, `probe_results_id_seq`, `services_id_seq`, `sessions_id_seq` et `users_id_seq`. Elles fournissent les valeurs par defaut des colonnes `id`.

## 4. Relations et cardinalites

### 4.1 Diagramme textuel des relations confirmees

Chaque liaison ci-dessous est une contrainte FK effectivement observee, et non une inference depuis les noms de colonnes.

```text
USERS       (1) ---- (0..*) SESSIONS       [sessions.user_id]
USERS       (0..1) - (0..*) ALERT_EVENTS   [alert_events.actor_user_id]
USERS       (0..1) - (0..*) AUDIT_LOGS     [audit_logs.actor_user_id]

HOSTS       (1) ---- (0..*) SERVICES       [services.host_id]
HOSTS       (1) ---- (0..*) METRIC_SAMPLES [metric_samples.host_id]
HOSTS       (0..1) - (0..*) ALERT_RULES    [alert_rules.host_id]
HOSTS       (0..1) - (0..*) INCIDENTS      [incidents.host_id]

SERVICES    (1) ---- (0..*) PROBE_RESULTS  [probe_results.service_id]
SERVICES    (0..1) - (0..*) ALERT_RULES    [alert_rules.service_id]
SERVICES    (0..1) - (0..*) INCIDENTS      [incidents.service_id]

ALERT_RULES (0..1) - (0..*) INCIDENTS      [incidents.rule_id]
ALERT_RULES (0..1) - (0..*) ALERT_EVENTS   [alert_events.rule_id]
INCIDENTS   (1) ---- (0..*) ALERT_EVENTS   [alert_events.incident_id]
```

Pour une FK nullable, `0..1` signifie qu'une ligne enfant peut ne referencer aucun parent ou exactement un parent. Pour une FK `NOT NULL`, le cote enfant reference exactement un parent. Le cote parent est `0..*` parce qu'une ligne parent peut ne pas avoir d'enfants.

### 4.2 Liste des relations, sens, cardinalite et suppression

| Parent | PK parent | Enfant | FK enfant | Cardinalite parent -> enfants | FK / cascade |
|---|---|---|---|---|---|
| `users` | `id` | `sessions` | `user_id` | 1 -> 0..* | `sessions_user_id_fkey`; `ON DELETE CASCADE` |
| `users` | `id` | `alert_events` | `actor_user_id` | 0..1 -> 0..* | `alert_events_actor_user_id_fkey`; nullable, `ON DELETE SET NULL` |
| `users` | `id` | `audit_logs` | `actor_user_id` | 0..1 -> 0..* | `audit_logs_actor_user_id_fkey`; nullable, `ON DELETE SET NULL` |
| `hosts` | `id` | `services` | `host_id` | 1 -> 0..* | `services_host_id_fkey`; `ON DELETE CASCADE` |
| `hosts` | `id` | `metric_samples` | `host_id` | 1 -> 0..* | `metric_samples_host_id_fkey`; `ON DELETE CASCADE` |
| `hosts` | `id` | `alert_rules` | `host_id` | 0..1 -> 0..* | `alert_rules_host_id_fkey`; nullable, `ON DELETE CASCADE` |
| `hosts` | `id` | `incidents` | `host_id` | 0..1 -> 0..* | `incidents_host_id_fkey`; nullable, `ON DELETE SET NULL` |
| `services` | `id` | `probe_results` | `service_id` | 1 -> 0..* | `probe_results_service_id_fkey`; `ON DELETE CASCADE` |
| `services` | `id` | `alert_rules` | `service_id` | 0..1 -> 0..* | `alert_rules_service_id_fkey`; nullable, `ON DELETE CASCADE` |
| `services` | `id` | `incidents` | `service_id` | 0..1 -> 0..* | `incidents_service_id_fkey`; nullable, `ON DELETE SET NULL` |
| `alert_rules` | `id` | `incidents` | `rule_id` | 0..1 -> 0..* | `incidents_rule_id_fkey`; nullable, `ON DELETE SET NULL` |
| `alert_rules` | `id` | `alert_events` | `rule_id` | 0..1 -> 0..* | `alert_events_rule_id_fkey`; nullable, `ON DELETE SET NULL` |
| `incidents` | `id` | `alert_events` | `incident_id` | 1 -> 0..* | `alert_events_incident_id_fkey`; `ON DELETE CASCADE` |

Il existe **13 relations FK confirmees** et aucune relation supplementaire n'a ete comptee par simple convention de nommage. En particulier, `audit_logs.actor_username` et `actor_role` sont des colonnes de copie d'identite; elles ne constituent pas une FK vers `users`.

## 5. Resume quantitatif

| Mesure | Resultat confirme |
|---|---:|
| Tables applicatives | 10 |
| Colonnes | 89 |
| Cles primaires | 10 |
| Cles etrangeres | 13 |
| Relations FK | 13 |
| Contraintes UNIQUE hors PK | 3 |
| Contraintes CHECK | 20 |
| Index PostgreSQL, indexes de PK inclus | 24 |
| Sequences `BIGSERIAL` | 10 |
| Tables de jonction many-to-many | 0 |
| Tables sans relation FK | 0 |

Les tables ayant le plus grand nombre de tables voisines (degre de relation, sans compter deux fois une relation entre la meme paire) sont `alert_rules`, `hosts`, `incidents` et `services`, avec 4 chacune. Aucune table n'est isolee des relations FK.

## 6. Analyse architecturale

### Entites principales et dependantes

- **Entites principales** : `hosts` et `users` sont les points d'entree des domaines supervision et authentification. `services` depend d'un hote; `alert_rules` represente les seuils et regles de supervision.
- **Donnees dependantes/historiques** : `probe_results` depend d'un service; `metric_samples` depend d'un hote; `sessions` depend d'un utilisateur; `alert_events` depend obligatoirement d'un incident.
- **Gestion d'incident** : `incidents` conserve des references optionnelles vers la regle et les cibles host/service. Leur nullabilite permet de conserver l'historique lorsque ces objets sont supprimes (`ON DELETE SET NULL`).
- **Audit** : `audit_logs` peut garder une entree sans compte utilisateur lie, avec une FK nullable en `SET NULL`; les champs `actor_username` et `actor_role` permettent de conserver le contexte en tant que valeurs historiques.

### Jonctions, cycles et orphelins

- Aucune table de jonction many-to-many n'est presente. Les relations sont des FK un-a-plusieurs.
- Aucun cycle de dependances FK n'est observe dans le graphe dirige.
- Aucune table applicative sans relation n'a ete observee.
- Aucune table orpheline n'est identifiee par sa structure; cela ne remplace pas un audit des lignes et leur integrite referentielle.
- Les contraintes FK courantes garantissent l'existence des parents referencees pour les lignes soumises a ces contraintes. Les FK nullable autorisent intentionnellement l'absence de parent.

### Contraintes absentes ou relations inferees

Aucune colonne de reference evidente n'a ete trouvee sans FK parmi les relations determinees par la structure active. `audit_logs.actor_username` ressemble a une identite utilisateur, mais la presence simultanee de `actor_user_id` FK et de champs d'identite copiees indique qu'il ne faut pas traiter `actor_username` comme une relation non contrainte. Il n'y a donc pas de relation inferee ajoutee au diagramme.

### Normalisation et redondances possibles

- `audit_logs.actor_username` et `actor_role` peuvent repeter des attributs de l'utilisateur. Cela est compatible avec une capture d'identite historique, mais constitue une denormalisation volontaire a confirmer par le besoin metier.
- `incidents` stocke `rule_id`, `service_id` et `host_id`, tandis que `alert_rules` indique aussi la cible. Les contraintes imposent la forme de cible pour les regles; elles ne garantissent pas explicitement que toute cible renseignee sur un incident correspond a la cible de sa regle. C'est une coherence applicative inter-lignes, pas une redondance certaine.
- Les donnees de disque dans `metric_samples.disk_details` et le resume `disk_percent` coexistent; le JSONB peut apporter des details multi-volumes en plus du pourcentage resume. Le contenu JSON n'est pas inspecte ici.
- Aucun doublon de nom ou colonne manifestement redondante n'est etabli par le seul schema.

### Nommage

Les noms sont majoritairement en `snake_case` et les cles suivent souvent `<table>_id`. L'exception de style visible est l'usage des types expressifs PostgreSQL (`BIGSERIAL`, `TIMESTAMPTZ`, `JSONB`). Aucun ecart de nommage suffisamment problematique n'est constate.

## 7. Correspondance avec les fichiers de schema du depot

| Source | Role constate |
|---|---|
| `database/migrations/001_create_inventory_tables.sql` | Creation de `hosts`, `services`, `probe_results` et leurs contraintes/indexes. |
| `database/migrations/002_create_alert_tables.sql` | Creation de `alert_rules`, `incidents` et contraintes/indexes initiaux. |
| `database/migrations/003_auth_metrics_events.up.sql` | Ajout des utilisateurs, sessions, mesures, evenements, cibles CPU/RAM/DISK et cooldown. |
| `database/migrations/004_audit_log.up.sql` | Creation idempotente de `audit_logs` et de ses deux indexes fonctionnels. |
| `backend/src/config/database.config.ts` | Configuration du client `pg` a partir des variables d'environnement, sans credentials hardcodes dans le rapport. |
| `docker-compose.yml` | Injection de la configuration PostgreSQL dans le conteneur API; Compose ne declare pas de service PostgreSQL. |

Les contraintes et indexes du rapport ont ete extraits du schema PostgreSQL actif, pas uniquement deduits des migrations.
