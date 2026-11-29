# Matrice des preuves d’implémentation et de validation

## Méthode

- **Implémenté** : le code ou la configuration correspondante existe.
- **PASS (exécution observée)** : preuve d’exécution disponible dans l’historique technique.
- **HISTORICAL PASS** : réussite antérieure rapportée, non rejouée pour cette documentation.
- **NOT VERIFIED** : éléments insuffisants pour conclure sur l’exécution.
- **NOT IMPLEMENTED** : fonctionnalité absente du périmètre inspecté.
- **PROPOSED** : travail futur nécessaire pour satisfaire un critère, pas une fonction existante.

Aucun test, build, migration, redémarrage ni appel API n’a été exécuté lors de la production de ces documents.

## Inventaire de tests trouvé dans les sources

| Domaine | Fichiers | Ce qu’ils couvrent d’après l’emplacement/nom | Statut d’exécution disponible |
|---|---|---|---|
| Backend application | `backend/src/app.controller.spec.ts` | App controller | Historique de suites backend agrégé ; test non rejoué |
| Dashboard DB | `backend/src/repositories/dashboard.repository.spec.ts` | Repository dashboard | Non isolément vérifié ici |
| JWT | `backend/src/middleware/auth/jwt-auth.guard.spec.ts` | Guard JWT | Non isolément vérifié ici |
| Probe policy | `backend/src/services/probes/probe-target-policy.service.spec.ts` | Autorisation/validation de cible | Non isolément vérifié ici |
| Audit | `backend/src/services/audit/audit.service.spec.ts` | Service audit | Non isolément vérifié ici |
| Responses | `backend/src/views/api-response.view.spec.ts` | Helpers de réponse | Non isolément vérifié ici |
| E2E API | `backend/test/app.e2e-spec.ts` | `GET /api/v1` racine | Succès antérieur rapporté ; périmètre métier limité |
| Angular app | `frontend/src/app/app.spec.ts` | Composant app | Résultat indisponible |
| Angular dashboard | `frontend/src/app/pages/dashboard/dashboard.page.spec.ts` | Dashboard | Résultat indisponible |
| Angular data | `frontend/src/app/pages/data/data.page.spec.ts` | DataPage | Résultat indisponible |

## Matrice de preuve

| Domaine / exigence | Source d’implémentation | Preuve d’exécution disponible | État |
|---|---|---|---|
| Build backend | `backend/package.json`, sources Nest | `npm --prefix backend run build` rapporté réussi antérieurement | HISTORICAL PASS |
| Unit tests backend | Fichiers listés ci-dessus | `npm --prefix backend test -- --runInBand`: 6 suites, 13 tests rapportés réussis | HISTORICAL PASS |
| Auth login/refresh/logout | AuthController, AuthService, PasswordService, guards | Pas de scénario complet attesté | NOT VERIFIED |
| Autorisations ADMIN/READ_ONLY | RolesGuard et décorateurs contrôleurs | Test guard JWT présent, pas matrice intégrée | NOT VERIFIED |
| CRUD hôtes | HostsController/Service/Repository | Création hôte observée antérieurement ; CRUD complet non prouvé | PARTIAL |
| Ingestion métriques | MetricsController/Service/Repository, agent | Agent Ubuntu observé ; Windows non actif lors du diagnostic antérieur | PARTIAL |
| Probe HTTP/TCP réelle | ProbesService, target policy, demo script | Indisponibilité/rétablissement réels des services démo | PASS antérieur |
| Scheduler | ProbeSchedulerService | Incidents ont été créés automatiquement durant la démo | PASS antérieur pour instance unique |
| Alertes/incidents | AlertsService | #76/#77 et événements TRIGGERED/RESOLVED observés | PASS antérieur |
| Audit DB | Audit interceptor/repository/table/migration 004 | Table présente et GET audit réussi antérieurement, collection alors vide | PARTIAL |
| Docker health | Compose healthchecks | API et frontend rapportés healthy antérieurement | HISTORICAL PASS |
| Frontend tests | Trois fichiers specs | Aucun résultat d’exécution disponible | NOT VERIFIED |
| Backup | Sauvegarde antérieure à migration rapportée | Existence seule ne valide pas le contenu/restauration | PARTIAL |
| Restore | Aucune procédure exécutée attestée | Aucune preuve | NOT VERIFIED |
| Rate limit | Aucun mécanisme relevé | Aucun test | NOT IMPLEMENTED |
| Charge | Aucun test k6/Artillery relevé | Aucun rapport | NOT IMPLEMENTED |
| CI/CD | Aucun workflow `.github` trouvé | Aucun pipeline exécuté | NOT IMPLEMENTED |
| Agent Windows service/autostart | Script Node agent présent, service non identifié | Aucun démarrage au boot vérifié | NOT IMPLEMENTED / NOT VERIFIED |

## Lacunes de preuve prioritaires

1. Authentification, rotation refresh et contrôle de rôles en intégration.
2. Ingestion réelle Windows corrélée à la mesure visible dans le dashboard.
3. Écriture d’un audit après opération sensible et contrôle des données exclues.
4. Restauration d’une sauvegarde sur une base isolée.
5. Couverture mesurée, tests de charge et pipeline CI.
6. Scénario d’acceptation complet Windows + Ubuntu, API, incidents, recovery et audit.

## Historique sans réexécution

Les tests/builds et scénarios manuels mentionnés ci-dessus proviennent de validations antérieures documentées dans l’historique de travail. Aucune sortie brute nouvelle n’a été générée pendant cette inspection en lecture seule.
