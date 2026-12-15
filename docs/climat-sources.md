# Climat et transformation de la montagne : sources trouvées (15/12/2026)

Étape de recherche du §7 du prompt maître (fonction « Ce qui a changé depuis la publication de ce topo »). Aucun code écrit, aucune donnée branchée. Les licences ci-dessous viennent de recherches web : chacune est à relire sur la page de la source avant d'intégrer quoi que ce soit.

## Ce qui est utilisable

| Source | Contenu | Licence annoncée | À confirmer |
|---|---|---|---|
| GLAMOS, inventaires suisses des glaciers (doi.glamos.ch) | Contours de tous les glaciers suisses pour 1850, 1931, 1973, 2016 et 2023 (versions 2021-2024), avec couverture de débris et lignes de partage | CC BY 4.0 (page d'accueil des DOI de GLAMOS) | Le format du fichier 2023 est décrit de deux façons (ASCII par glacier ou shapefile) : ouvrir le zip avant de bâtir dessus |
| GLAMOS, glaciers disparus (1973-2016) | Liste des glaciers disparus entre deux inventaires | CC BY 4.0 | Même vérification |
| PERMOS, éboulements d'origine périglaciaire (WSL-SLF) | Éboulements documentés, signalés par des guides, gardiens, alpinistes ou sismographes | CC BY 4.0, citation obligatoire selon la politique de données de PERMOS | Biais d'observation signalé par PERMOS : plus de monde en montagne et plus de téléphones donnent plus de signalements. À ne jamais présenter comme une tendance. **Vérifié le 15/12/2026** : le portail (permos.ch/data-portal/rock-falls) montre les événements dans une carte interactive, sans fichier à télécharger ni API annoncés, et recommande de contacter le bureau PERMOS avant d'utiliser les données. Rien n'est branché : demander au bureau PERMOS un export et son accord (lettre à envoyer par la personne) |
| Randolph Glacier Inventory 7.0 (NSIDC) | Un contour par glacier, vers l'an 2000, pour tout l'arc alpin | CC BY 4.0 selon le Climate Data Store de l'ECMWF | Lire la licence sur la page NSIDC (doi 10.5067/F6JMOVY5NAVZ) avant usage. Un seul millésime : pas d'avant/après à lui seul |

## Ce qui manque

- **France** : pas de contours de glaciers avec licence ouverte trouvés pour le Mont-Blanc (la Mer de Glace est un site GLACIOCLIM, mais aucune licence de contours n'est apparue). À chercher sur data.gouv.fr et le portail OZCAR avant de promettre quoi que ce soit.
- **Fermetures, points d'eau indisponibles, accès de refuge déplacés** : aucune source ouverte trouvée. Le prompt maître prévoit des contributions datées de gardiens et de clubs : cela dépend des comptes et de la modération, donc pas avant la phase des comptes.
- **Photos d'archives** : aucun fonds avec droits clairs n'a été examiné.
- **Enneigement, décalage des saisons** : non étudié.

## Proposition de massif pilote

Un massif suisse, parce que c'est le seul cas où l'on trouve ensemble plusieurs dates de contours sous CC BY 4.0 (GLAMOS), des éboulements documentés (PERMOS) et des refuges déjà branchés (refuges.info, Valais compris). Le Valais (Mont-Rose, Saas, Zermatt) ou l'Oberland bernois conviennent ; le choix reste à faire.

## Ce que le premier prototype pourrait montrer

Pour un glacier proche du tracé choisi : son contour en 1973 ou 1931 et son contour de 2023, côte à côte sur la carte, avec la source, la date de chaque contour et la limite suivante : un contour ne dit rien du passage praticable aujourd'hui. Les éboulements PERMOS viendraient en second, en points datés, sans compteur ni tendance.

## Règles à tenir

Séparer observation, tendance historique, scénario et prévision à court terme. Ne jamais attribuer un événement isolé au réchauffement sans source qui l'établit. Une donnée historique ne valide jamais la praticabilité du jour.
