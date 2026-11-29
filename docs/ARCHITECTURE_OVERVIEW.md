# Architecture technique — Persista SecureOps

## Résumé exécutif

Persista SecureOps combine une interface Angular, un backend REST NestJS, une base PostgreSQL externe et un agent Node.js. Le backend est organisé par domaines et couches, avec accès SQL via le paquet `pg`. Le déploiement Compose principal comporte deux conteneurs applicatifs : API et frontend/Nginx. Les agents et PostgreSQL ne sont pas des services de ce Compose.

Les éléments présentés comme « implémentés » sont ceux observés dans les sources. Les résultats d’exécution décrits sont historiques et ne sont pas rejoués pour cette documentation.

## Diagramme global

Voir `docs/diagrams/global-architecture.mmd`, `c4-context.mmd`, `c4-container.mmd`, `c4-component.mmd`, `backend-component-diagram.mmd`, `frontend-architecture.mmd` et `deployment-architecture.mmd`. Les séquences complémentaires de dashboard et d’audit ainsi que les diagrammes d’activité sont également dans ce dossier.

## Contexte et besoins

### Acteurs

| Acteur | Capacités attestées par les routes |
|---|---|
| Administrateur (`ADMIN`) | Bootstrap initial, comptes/rôles, CRUD hôtes/services/règles, token agent, exécution manuelle probe, ACK/résolution incident, lecture audit. |
| Lecteur (`READ_ONLY`) | Authentification et lecture des domaines sans restriction ADMIN explicite : dashboard, listes, métriques, probes, alertes/incidents. |
| Agent de supervision | Envoi métriques pour un hôte avec token dédié ; aucun JWT de compte. |
| Service externe supervisé | Cible HTTP/TCP de probes ; aucun endpoint d’administration depuis la cible n’est défini. |

### Exigences fonctionnelles observées

| ID | Besoin | Priorité indicative | Module | État source / preuve |
|---|---|---|---|---|
| F-01 | Authentifier comptes et sessions | Élevée | Auth | Implémenté ; cycle e2e complet non vérifié. |
| F-02 | Gérer utilisateurs et rôles | Élevée | Users | Implémenté ; matrice complète de permission non vérifiée. |
| F-03 | Gérer hôtes et agents | Élevée | Hosts/Metrics | Implémenté ; CRUD complet partiellement observé. |
| F-04 | Créer et activer services HTTP/TCP | Élevée | Services | Implémenté ; démonstration de sondes réelle observée. |
| F-05 | Recevoir et historiser les mesures | Élevée | Agent/Metrics | Implémenté ; chaîne complète Windows non vérifiée. |
| F-06 | Programmer des probes | Élevée | Probes/Scheduler | Implémenté ; probes automatiques vues lors d’une démonstration. |
| F-07 | Gérer règles et incidents | Élevée | Alerts | Implémenté ; incidents de démonstration déclenchés/résolus antérieurement. |
| F-08 | Consulter audit | Moyenne | Audit | Route et table présentes ; écriture d’événement à retester. |
| F-09 | Voir santé et dashboard | Élevée | Dashboard/Health | Implémenté ; résultats HTTP antérieurs, UI non entièrement vérifiée. |

### Exigences non fonctionnelles et contraintes

- Validation des payloads via DTO, whitelist, rejet de champs inconnus.
- Séparation agent-token/JWT utilisateur ; stockage hashé des jetons.
- Allowlist explicite des cibles de probes ; port de démonstration publié sur loopback.
- PostgreSQL externe et préservation de ses données ; aucune migration automatique Compose.
- Fraîcheur de métriques déterminée par timestamp et seuil configurable.
- Limitation : le scheduler suit sa planification en mémoire de processus, sans coordination multi-instance constatée.
- Absence constatée dans le périmètre : rate limiting et service Windows automatique pour l’agent.

## Matrice synthétique des rôles

| Domaine | ADMIN | READ_ONLY | Agent |
|---|---|---|---|
| Login/refresh/logout | Oui | Oui | Non |
| Lecture dashboard, hôtes, services, métriques, incidents, événements | Oui | Oui | Non |
| CRUD hôte/service/utilisateur/règle | Oui selon décorateurs | Non selon décorateurs | Non |
| ACK/résoudre incident | Oui | Non selon décorateurs | Non |
| Lire audit | Oui | Non | Non |
| Ingestion métrique | Non substituable | Non substituable | Oui, token hôte |

Cette matrice résume annotations/controllers et guards ; elle ne remplace pas un test complet des permissions.

## Architecture backend

`backend/src/app.module.ts` assemble `AuthModule`, `DashboardModule`, `HealthModule`, `HostsModule`, `ServicesModule`, `AlertsModule`, `MetricsModule`, `ProbesModule`, `UsersModule`, `AuditModule` et `DatabaseModule`.

| Couche | Rôle | Exemples |
|---|---|---|
| Modules/routes | Assemblage providers/controllers et constantes API | `backend/src/routes/*.module.ts`, `api-routes.ts` |
| Controllers | HTTP, path/query/body, réponse normalisée | `backend/src/controllers/*/*.controller.ts` |
| Services | Règles applicatives, orchestration, transitions | `backend/src/services/` |
| Repositories | Requêtes de domaine avec pg | `backend/src/repositories/` |
| DTO/validators | Validation des corps et paramètres | `backend/src/validators/` |
| Models | Types de résultat et domaine | `backend/src/models/` |
| Guards/interceptors/filter | Auth, rôles, agent, audit et erreurs | `backend/src/middleware/` |
| Configuration | Config DB et pool injecté | `backend/src/config/` |
| Views/utilities | Réponses et crypto | `backend/src/views/`, `utils/crypto.util.ts` |

Les repositories ne couvrent pas encore tous les domaines : des requêtes sont effectuées directement dans certains services auth, users et alerts. L’injection NestJS relie les dépendances ; `DatabaseModule` fournit globalement `PostgresRepository` et le pool `pg`.

## Architecture Angular

Le frontend utilise composants standalone. `app.routes.ts` déclare le shell authentifié et les pages. Le login et le dashboard sont spécialisés ; la plupart des entités métier passent par `DataPage`. `AuthService` maintient l’access token en mémoire avec signal utilisateur ; `authInterceptor` ajoute le bearer et renouvelle la session par cookie. Les guards filtrent les routes côté interface, mais le backend reste la barrière d’autorisation effective.

## Architecture de déploiement

`docker-compose.yml` lance `api` et `frontend` sur le réseau bridge `secureops`. API écoute dans le conteneur sur 3001 et est publiée sur `127.0.0.1:${API_PORT:-3001}`. Frontend Nginx écoute sur 80, publié sur `127.0.0.1:${WEB_PORT:-8080}`. Nginx proxy `/api/` vers `api:3001`. PostgreSQL est externe, par défaut accessible via host Docker et port 5433. Pas de volume DB ni de migration automatique dans ce Compose.

L’agent Ubuntu est construit séparément avec `agent/Dockerfile.ubuntu` et peut utiliser le réseau Compose nommé `project_secureops` d’après la procédure README. L’agent Windows est exécuté comme processus Node manuel dans les instructions existantes ; service Windows/Task Scheduler non vérifié.

## Sécurité réelle

| Mécanisme | Implémentation | Fichiers | Limites constatées |
|---|---|---|---|
| Mot de passe | bcrypt cost 12, vérification legacy scrypt et migration au login | `services/auth/password.service.ts`, `auth.service.ts` | Tests complets auth non disponibles. |
| Access JWT | Bearer vérifié puis user relu DB | `jwt-auth.guard.ts`, `auth.module.ts` | Révocation immédiate du JWT avant expiration non observée. |
| Refresh | cookie HttpOnly/SameSite Strict, Secure prod, session hashée, rotation transactionnelle | `auth.controller.ts`, `auth.service.ts`, `sessions` | Test rotation/replay non démontré. |
| Agent | opaque token, hash SHA-256, comparaison par hôte actif | `metrics.service.ts`, `host-agent.guard.ts` | Expiration du token non identifiée. |
| RBAC | rôles `ADMIN`, `READ_ONLY` | `roles.guard.ts`, contrôleurs | Matrice complète non vérifiée. |
| Probe target | allowlist exacte hostname/port, résolution et validation | `probe-target-policy.service.ts` | La liste autorisée doit être administrée prudemment. |
| Entrées | DTO, global ValidationPipe | `main.ts`, `validators/` | Tests exhaustifs limites/abus absents. |
| CORS | origines paramétrées, credentials activés | `main.ts` | Configuration de production à vérifier. |
| Audit | mutations réussies, métadonnées sans body | `audit.interceptor.ts` | Certaines routes exclues ; écriture en DB à vérifier pour chaque action sensible. |
| Erreurs | message générique pour 500, logs serveur | `http-exception.filter.ts` | Journalisation centralisée/rétention non documentées. |
| Réseau Docker | ports de l’API/UI bindés loopback | `docker-compose.yml` | Accès distant demande un frontal/réseau approprié. |
| Rate limiting | Non identifié | — | Manquant par rapport à l’exigence Week 6. |

## Flux de métriques et de sondes

Voir `agent-metrics-sequence.mmd`, `metric-collection-activity.mmd`, `probe-sequence.mmd`, `monitoring-workflow.mmd` et `incident-lifecycle.mmd`.

Le scheduler s’exécute par `@Interval(5000)`, choisit services actifs et respecte leur intervalle avec un minimum de 60 s. L’exécution est mono-processus en mémoire. Probe HTTP produit UP si code 200–399, sinon DOWN ; socket TCP UP après connexion, sinon DOWN sur erreur/timeout. Résultats écrits dans `probe_results`, puis les règles sont évaluées. Pour availability, le service consulte les résultats récents et ouvre l’incident après échecs consécutifs correspondant au seuil. Pour métriques, il compare le champ ciblé avec le seuil. Cooldown est géré via `last_alert_at` ; un événement répétitif `REPEATED` est enregistré lorsque le cooldown est écoulé. Récupération/résolution et actions humaines écrivent les événements associés.

## Structure de code

```text
backend/src/
  config/ controllers/ middleware/ models/ repositories/
  routes/ services/ utils/ validators/ views/
frontend/src/app/
  components/ contexts/ layouts/ middleware/ models/
  pages/ routes/ services/ utils/
agent/
database/migrations/
scripts/
docs/
```

Les fichiers générés, node_modules, caches et secrets sont exclus. Un inventaire des endpoints est dans `docs/API_INVENTORY.md`; le schéma détaillé dans `docs/DATA_DICTIONARY.md`.

## Problèmes relevés dans l’historique

| Symptôme | Cause confirmée / diagnostic | Correction et preuve disponible | Limite |
|---|---|---|---|
| `GET /api/v1/audit` relation absente | Migration d’audit manquait dans la base | migration 004 appliquée après backup ; table et GET ensuite vérifiés | backup restore non testé |
| HTTP et TCP ne tombent pas séparément | Port partagé 4000 | TCP 4001 ; démos loopback séparées ; script PowerShell | validation historique, non rejouée |
| `host.docker.internal` ne résout pas sous Windows | Nom destiné à l’accès conteneur->hôte | probes depuis API testées, DNS Windows non nécessaire | dépend Docker Desktop |
| Agent payload rejeté | champ hostname supplémentaire | champ retiré ; image Ubuntu ajustée | build courant non rejoué |
| Résolution SQL incidente avec règle NULL | type PostgreSQL ambigu | cast explicite dans `alerts.service.ts` | une correction ciblée, pas couverture générale |
| Hôte Windows `STALE` | agent absent et dernière mesure trop ancienne (> seuil 180s) | diagnostic ; pas d’agent automatique fourni | lancer/configurer agent reste requis |
| Chargement UI bloqué | historique frontend | états loading/error et logique de requête présents | test browser complet non disponible |
| Docker/WSL | Information non disponible | Aucune solution revendiquée | — |

## Déploiement et exploitation (procédures documentées, non exécutées ici)

Prérequis : Node/NPM compatibles, Docker Desktop Compose et PostgreSQL externe accessible depuis Docker. Variables de configuration repérées : `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `PORT`, `JWT_ACCESS_SECRET`, TTL, `CORS_ORIGINS`, `PROBE_ALLOWED_TARGETS`, `METRIC_MAX_AGE_SECONDS`, `PROBE_MAX_AGE_SECONDS`, `AGENT_API_URL`, `AGENT_HOST_ID`, `HOST_AGENT_TOKEN`, `AGENT_INTERVAL_SECONDS`, `NODE_ENV`. Ne jamais documenter leurs valeurs sensibles.

```powershell
docker compose --env-file .env.docker up --build
docker compose --env-file .env.docker ps
Invoke-RestMethod http://localhost:3001/api/v1/health
```

UI locale : `http://localhost:8080`; API : `http://localhost:3001`; Swagger : `/api/docs`. Créer le premier ADMIN via `/api/v1/auth/bootstrap`, puis hôte et token d’agent. Appliquer les migrations dans l’ordre seulement après vérification de l’état du schéma et sauvegarde ; elles ne sont pas lancées par Compose.

Démos HTTP/TCP : voir `scripts/ServiceDemo.ps1` et README. Les commandes Setup/Status/Stop/Start n’ont pas été exécutées pendant l’audit de documentation.

## Tests et preuve

Les tests backend découverts sont `app.controller.spec.ts`, `dashboard.repository.spec.ts`, `jwt-auth.guard.spec.ts`, `probe-target-policy.service.spec.ts`, `audit.service.spec.ts`, `api-response.view.spec.ts` ; E2E est dans `backend/test/app.e2e-spec.ts`. Frontend : app, dashboard, data page. L’historique rapporte 6 suites/13 tests backend réussis et backend build réussi ; non rejoués. Des pannes réelles ont généré/résolu les incidents #76/#77. Aucune couverture 70%, restauration, charge, CI/CD ou suite auth e2e n’est démontrée.

## Points restant à vérifier

- Parcours complet auth/refresh/role, audit d’écriture, CRUD et tests API.
- Agent Windows actif et démarrage automatique, non identifié.
- Restauration réelle, couverture, tests de charge, CI/CD.
- Disponibilité simultanée des hôtes Windows/Ubuntu et scénario d’acceptation.
- Validation visuelle complète dans navigateur.
- Déploiement multi-réplica : scheduler non coordonné.

## Emplacements des figures

Les sources Mermaid sont sous `docs/diagrams/`. À l’inspection, aucun `mmdc`, Graphviz `dot`, module `python-docx` ou PIL n’était disponible ; aucun outil n’a été installé. Le DOCX contient donc des légendes et espaces de figures explicites, pas d’images Mermaid prétendument rendues.

## Captures à insérer manuellement

Les marqueurs du rapport DOCX couvrent : connexion, dashboard, hôtes, services, métriques, règles, incidents, audit, Swagger, conteneurs Docker, logs d’agent et ERD PostgreSQL. Aucun faux screenshot n’est inclus.
