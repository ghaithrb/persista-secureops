# Mise à jour et régénération de la documentation technique

## Livrables

- `PERSISTA_SECUREOPS_CONCEPTION_TECHNIQUE.docx` : rapport académique.
- `RAPPORT_DOCKER_PERSISTA_SECUREOPS.docx` et `RAPPORT_DOCKER_PERSISTA_SECUREOPS.md` : rapport détaillé sur la configuration Docker, l’état observé des conteneurs/images et les consignes prudentes de nettoyage.
- `ARCHITECTURE_OVERVIEW.md` : synthèse des architectures, sécurité, déploiement et limites.
- `API_INVENTORY.md` : routes et contrats observés dans contrôleurs/DTO.
- `DATA_DICTIONARY.md` : tables, colonnes, relations, contraintes et indexes des migrations.
- `IMPLEMENTATION_EVIDENCE.md` : séparation code/test/résultats historiques.
- `diagrams/*.mmd` : sources Mermaid, pas des exports d’images. Dix-sept diagrammes requis et huit diagrammes complémentaires d’activité/séquence/états sont fournis.

## Règles d’actualisation

1. Relire le code courant, toutes les migrations, DTO, contrôleurs et tests avant de modifier les descriptions.
2. Lire uniquement les noms de variables de configuration ; ne jamais inclure les valeurs de `.env`, secrets, tokens ou données personnelles.
3. Distinguer implémentation source, tests automatisés présents, résultats exécutés, résultats historiques et éléments non vérifiés.
4. Ne pas traiter une route UI, un bouton, un fichier de test ou une migration comme preuve d’exécution.
5. Confirmer les noms de route dans `backend/src/routes/api-routes.ts` et les méthodes/roles dans les contrôleurs.
6. Confirmer les colonnes, FK, indexes et contraintes dans `database/migrations/*.sql`.
7. Préserver toutes les données et bases ; ne jamais lancer une migration ou restauration pour mettre à jour cette documentation.
8. Les images Mermaid peuvent être générées uniquement si un renderer déjà disponible est explicitement vérifié. Aucun outil ne doit être installé sans autorisation.

## Rapport Word

Le document Word est un artefact compilé ; les sources Mermaid et documents Markdown restent les références éditoriales. Après modification, vérifier le package OOXML (ZIP), les sections, styles, table des matières/champs et marqueurs de figures avec un lecteur DOCX. La table des matières Word peut exiger `Mettre à jour toute la table` dans Word/LibreOffice si le lecteur ne recalcule pas les champs automatiquement.

Les marqueurs de captures d’écran sont intentionnels. Les remplacer uniquement par des captures réellement prises, en vérifiant qu’aucun secret ou identifiant sensible n’est visible.

## Limites de validation connues

À la création, aucun `mmdc`, Graphviz `dot`, `python-docx` ou PIL n’était disponible dans l’environnement vérifié ; aucun paquet n’a été installé. Par conséquent, les sources Mermaid ne disposent pas d’exports PNG/SVG intégrés. Les tests applicatifs n’ont pas été relancés pour la documentation.
