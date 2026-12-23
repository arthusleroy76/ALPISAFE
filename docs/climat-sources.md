# Climat et transformation de la montagne : sources trouvées (15/12/2026, complété le 22/12/2026)

Étape de recherche du §7 du prompt maître (fonction « Ce qui a changé depuis la publication de ce topo »). Aucun code écrit, aucune donnée branchée. Les licences ci-dessous viennent de recherches web : chacune est à relire sur la page de la source avant d'intégrer quoi que ce soit.

## Ce qui est utilisable

| Source | Contenu | Licence annoncée | À confirmer |
|---|---|---|---|
| GLAMOS, inventaires suisses des glaciers (doi.glamos.ch) | Contours de tous les glaciers suisses pour 1850, 1931, 1973, 2016 et 2023 (versions 2021-2024), avec couverture de débris et lignes de partage | CC BY 4.0 (page d'accueil des DOI de GLAMOS) | Le format du fichier 2023 est décrit de deux façons (ASCII par glacier ou shapefile) : ouvrir le zip avant de bâtir dessus |
| GLAMOS, glaciers disparus (1973-2016) | Liste des glaciers disparus entre deux inventaires | CC BY 4.0 | Même vérification |
| PERMOS, éboulements d'origine périglaciaire (WSL-SLF) | Éboulements documentés, signalés par des guides, gardiens, alpinistes ou sismographes | CC BY 4.0, citation obligatoire selon la politique de données de PERMOS | Biais d'observation signalé par PERMOS : plus de monde en montagne et plus de téléphones donnent plus de signalements. À ne jamais présenter comme une tendance. **Vérifié le 15/12/2026** : le portail (permos.ch/data-portal/rock-falls) montre les événements dans une carte interactive, sans fichier à télécharger ni API annoncés, et recommande de contacter le bureau PERMOS avant d'utiliser les données. Rien n'est branché : demander au bureau PERMOS un export et son accord (lettre à envoyer par la personne) |
| Randolph Glacier Inventory 7.0 (NSIDC) | Un contour par glacier, vers l'an 2000, pour tout l'arc alpin | CC BY 4.0 selon le Climate Data Store de l'ECMWF | Lire la licence sur la page NSIDC (doi 10.5067/F6JMOVY5NAVZ) avant usage. Un seul millésime : pas d'avant/après à lui seul |
| Paul et al., inventaire des Alpes depuis Sentinel-2 (PANGAEA 909133) | Contours de 4 395 glaciers de plus de 0,01 km² (1 805,9 km²) pour tout l'arc alpin : Suisse, Autriche, Italie, France ; 7,5 Mo | CC BY 4.0 (page PANGAEA, lue le 22/12/2026) | Un seul millésime, 2015 (scènes d'août 2015, 2016 pour une partie de l'Italie) : pas d'avant/après à lui seul. Les contours de 2003 (Paul et al. 2011) et ceux de Gardent ne sont pas dedans. Lien de téléchargement sans connexion annoncée, non essayé |
| Inventaires autrichiens GI 1, GI 2, GI 3 et GI LIA (PANGAEA 844988, Fischer et al. 2015) | Contours de l'Autriche pour 1969, 1998, 2006 et le maximum du Petit Âge glaciaire | CC BY 3.0 (page lue le 22/12/2026) | Version 3.0, pas 4.0 : attribution obligatoire, citation à reprendre telle quelle. GI 3 mis à jour les 18/07/2025 et 27/05/2026 (PANGAEA 844985, 11,1 Mo) |
| Inventaire autrichien GI 5 (PANGAEA 991106, Hartig et al. 2026) | Contours de l'Autriche pour 2021-2023 | CC BY 4.0 (page lue le 22/12/2026) | Publié le 28/04/2026. Mis en regard de GI 1 ou GI 3, il donne un avant/après autrichien. Format de téléchargement : texte tabulé en tête de page ; l'accès aux contours eux-mêmes n'est pas précisé |
| Inventaires homogénéisés du Haut-Adige (Galos, Klug, Dinale, Zenodo 7615565) | Contours de la province de Bolzano pour 1997, 2005 et 2017 (shapefiles, noms, codes WGMS/CGI, aire, altitudes) ; 7,7 Mo au total, dont 2,8 Mo pour 2017 | CC BY 4.0 (page Zenodo lue le 22/12/2026) | Accès ouvert. Ortles/Cevedale versant haut-adigeois, Ötztal et Zillertal côté sud. Le versant lombard et trentin de l'Ortles n'y est pas |
| Catasto dei ghiacciai de la province de Bolzano (geonetwork1.civis.bz.it) | Mêmes glaciers pour 1997, 2005, 2016/17 et 2023 ; échelle 1:5 000 | CC0 1.0 (fiche de métadonnées lue le 22/12/2026) | Pas de fichier à télécharger sur la fiche : seulement des services WMS et WFS. Rien n'a été interrogé |
| Gardent et al. 2014, inventaire multitemporel des Alpes françaises | Contours de 1967-71, 1985-86, 2003 et 2006-09 (surfaces : 369, 340, 300 et 275 km²) | Aucune licence ni lien de téléchargement trouvés | Article lu seulement par ses résumés (HAL bloqué par un anti-robot). Zenodo 3925378 (CC BY 4.0) contient seulement la liste CSV des 661 glaciers de 2003, sans contours. Piste restante : GLIMS, ou le laboratoire IGE (Grenoble), à interroger par la personne |
| GLIMS (NSIDC-0272) | Base mondiale de contours datés depuis 1850 (shapefile, KML, WMS) | Aucune licence nommée sur la page ; renvoie à la politique de citation de NSIDC | Page NSIDC-0272 lue le 22/12/2026 : ni licence ni exigence de connexion indiquées. Politique de NSIDC (https://nsidc.org/about/data-use-and-copyright) : citation demandée, rien sur la redistribution des données. Lesquels des contours français ou italiens y figurent : non vérifié |
| Moraines du Mont-Blanc et des Aiguilles Rouges (PANGAEA 971449, Portal et Buoncristiani 2024) | Polylignes des moraines, trois pays ; 45 Ko | CC BY 4.0 | Pas des contours de glaciers : pas d'années d'observation dans la page. À garder en réserve pour la mention des moraines |
| Lombardie, « Ghiacciai della Lombardia » (géoportail régional) | Existe d'après une fiche INSPIRE (années 1981-83 et suivantes) | Non lue : la page de conditions du géoportail cite CC BY 4.0 et CC BY-NC-ND 4.0, et un résultat de recherche cite aussi IODL 2.0 et CC BY-NC-SA | Fiche INSPIRE injoignable depuis ici, licence de ce jeu inconnue. Vallée d'Aoste : fiches INSPIRE trouvées, aucune licence de contours lue |

## Ce qui manque

- **France** (état vérifié le 22/12/2026) : aucun jeu de contours français avec années multiples et licence ouverte n'est publié là où j'ai pu lire. L'inventaire de référence (Gardent et al. 2014, 1967-71 à 2006-09) n'a ni lien de téléchargement ni licence trouvés ; data.gouv.fr ne renvoie aucun jeu de contours de glaciers (recherches « glacier » et « glaciers », une seule réponse hors sujet). Seul contour français ouvert lu : l'inventaire Sentinel-2 de 2015 (Paul et al., CC BY 4.0), un seul millésime, donc pas d'avant/après sans une seconde date. Détail : `docs/superpowers/specs/2026-12-22-glaciers-hors-suisse-sources.md`.
- **Fermetures, points d'eau indisponibles, accès de refuge déplacés** : aucune source ouverte trouvée. Le prompt maître prévoit des contributions datées de gardiens et de clubs : cela dépend des comptes et de la modération, donc pas avant la phase des comptes.
- **Photos d'archives** : aucun fonds avec droits clairs n'a été examiné.
- **Enneigement, décalage des saisons** : non étudié.

### RGI 7.0, lu le 16/12/2026
- Page du jeu (NSIDC-0770, version 7, https://nsidc.org/data/nsidc-0770/versions/7) : aucune licence nommée, seulement l'obligation de citer : « RGI Consortium (2023). Randolph Glacier Inventory - A Dataset of Global Glacier Outlines. NSIDC-0770, Version 7. doi:10.5067/F6JMOVY5NAVZ ».
- rgidata.org affiche « © RGI Consortium – CC BY 4.0 » en pied de page, et le dépôt du guide utilisateur est sous CC BY 4.0 : cela couvre le site et le guide, pas explicitement les contours.
- Téléchargement : le dossier NSIDC renvoie vers une connexion NASA Earthdata, donc un compte est requis. Contours datés « vers 2000 » à l'échelle du monde ; l'année des contours des Alpes françaises et italiennes n'est pas donnée sur les pages lues.
- Conclusion : usage commercial et redistribution d'une version simplifiée non confirmés. Rien n'est branché (demande 4.11 de `demandes-en-attente.md`).

## Proposition de massif pilote

Un massif suisse, parce que c'est le seul cas où l'on trouve ensemble plusieurs dates de contours sous CC BY 4.0 (GLAMOS), des éboulements documentés (PERMOS) et des refuges déjà branchés (refuges.info, Valais compris). Le Valais (Mont-Rose, Saas, Zermatt) ou l'Oberland bernois conviennent ; le choix reste à faire.

## Ce que le premier prototype pourrait montrer

Pour un glacier proche du tracé choisi : son contour en 1973 ou 1931 et son contour de 2023, côte à côte sur la carte, avec la source, la date de chaque contour et la limite suivante : un contour ne dit rien du passage praticable aujourd'hui. Les éboulements PERMOS viendraient en second, en points datés, sans compteur ni tendance.

## Règles à tenir

Séparer observation, tendance historique, scénario et prévision à court terme. Ne jamais attribuer un événement isolé au réchauffement sans source qui l'établit. Une donnée historique ne valide jamais la praticabilité du jour.
