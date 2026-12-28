# Journal de relecture de la refonte

Tenu par l'agent `refonte` (`.claude/agents/refonte.md`). Chaque passage part du dernier commit relu ci-dessous et relit ce qui est entré dans `main` depuis.

## Dernier commit de `main` relu

`067c1f4` (27/12/2026, relecture de « Mes sorties », #125). Le réseau des gardiens (#115, #118, #120, #122), le chargeur des comptes (#123) et « Mes sorties » (#124) sont relus.

## Passages

### 22/12/2026 (chef d'orchestre, avant la création de l'agent)

Écrans vus à 1440×900 et 375×812, avec les données factices des tests :

- `/fr/hors-ligne` (#12) : titre de la liste réduit par `.stack h2`, puces héritées, avertissement sur l'âge des données placé après les fiches. Corrigé (#23).
- Filtres d'itinéraires (#10) : formulaire ouvert d'office entre « Chercher » et la liste, premier résultat à 627 px sur téléphone. Bloc replié par défaut (#26).
- Parkings (#24) : lien coupé sur deux lignes, bouton décalé, pas de trait entre deux parkings, pas d'heure de demande. Corrigé (#27).
- Ouverture déclarée des refuges (#15), hauteur de neige (#11), synthèse de la sortie (#9, repliée en #20), météo par étages (#7) : conformes.

Non vérifiable ici : Safari, Firefox, vrais téléphones, vraie imprimante, vrai compte Supabase, testeurs, relecture qualifiée des textes météo, avalanche et neige.

### 22/12/2026 (agent `refonte`), de `290ad5d` à `43e2678`

Relu : #28 alertes locales (suivre une sortie sans compte), #29 tests, #30 agent. Écrans vus à 1440×900 et 375×812 (onglet Préparer, avis de suivi et alerte en tête de page, données factices de `tests/e2e/alertes.spec.ts`).

- Avis de suivi sous chaque sortie suivie : mur de gris de 8 à 10 lignes (comparaison, ce qui part, seuils), « Suivre les changements » aussi appuyé que « Ouvrir », « Ne plus suivre » coupé sur deux lignes sur téléphone. Corrigé : deux lignes visibles, le reste replié sous « Ce qui est comparé et ce qui part » (rien retiré), action de suivi discrète, boutons discrets alignés sur le texte, une ligne à 375 px.
- Alerte : « depuis ta dernière visite » répété dans chaque ligne, heure de demande sans « à » (« le 22/12/2026 12 h 29 », la règle demande « à HH h MM »), lignes de 1 200 px de large à 1440 px, « isotherme 0 °C maximale » mal accordé, boutons décalés. Corrigé.
- Laissé : l'alerte s'affiche en haut de toutes les pages et pousse le contenu de 180 px (1440) à 323 px (375) quand elle est là ; elle ne mène pas à la sortie concernée (aucun lien). **Traité le 23/12/2026** (`meteo/alertes-place-et-lien`) : bandeau d'une ligne de 40 px (rien sur l'accueil), détail à côté de chaque sortie gardée avec un bouton « Ouvrir cette sortie ».
- Non vérifiable ici : vrai téléphone, Safari et Firefox, durée de vie du stockage local sur iOS.

### 22/12/2026 (agent `refonte`, demande de la personne : « un i entouré pour les infos supplémentaires, et moins d'infos »)

Le « dernier commit relu » ci-dessus ne bouge pas : ce passage ne relit pas les fusions récentes, il applique la demande.

Écrans vus à 1440×900 (mesure des mots) et 375×812 (bulle) : `/fr/carte` (Trace sans et avec trace, Préparer étape Objectif, Explorer, Météo), `/fr/sources`, `/fr/securite`, `/fr/suivi`, `/fr/hors-ligne`. `/fr/compte` n'existe que comptes allumés : textes raccourcis, écran non vu.

- Défaut : les explications secondaires étaient des liens soulignés « Ce qui part + » qui ouvraient un pli sous le texte, ou des paragraphes toujours ouverts. Corrigé : `More` est devenu un bouton « i » entouré (cible 44 px), qui ouvre une bulle (attribut HTML `popover`, Échap, clic ailleurs, second clic ; focus au bouton). Placé en fin de la phrase qu'il complète, ou à droite d'un champ (`.field-tip`).
- Défaut : trop de texte par écran. Mots visibles sans clic, avant puis après (même compteur, texte affiché seulement, hors options de liste et texte réservé aux lecteurs d'écran) : Trace sans trace 83 → 59, Trace avec trace 144 → 100, Préparer (étape Objectif) 182 → 125, Explorer 60 → 43, Météo avant demande 138 → 89, Météo avec résultat 642 → 593 (non retouchée : trois niveaux de l'agent `meteo`), `/fr/sources` 2234 → 2003, `/fr/securite` 352 → 266, `/fr/hors-ligne` 111 → 85, `/fr/suivi` 60 → 60 (déjà minimal). Un test (`panneau.spec.ts`) garde les plafonds par onglet.
- Laissé en clair, jamais mis dans une bulle : « Couleurs : raideur du chemin, pas la pente du terrain », « Ne dit rien du danger de ta sortie », « Non coté… ne veut pas dire facile », le 112, les limites des cotations et des bulletins, la source et la licence de Météo-France.
- Laissé : `RoutesSection.tsx` et la fiche d'itinéraire (autre agent) gardent leur `<More>`, qui prend la nouvelle forme sans autre changement ; la table de `/fr/sources` garde ses quatre colonnes (source, usage, producteur, licence : rien à retirer sans perdre une source) ; les `<details>` de contenu (méthode et vitesses, détail heure par heure, modèles) restent des plis, ce ne sont pas des notes.
- Point d'attention : un texte ancré dans un `<p>` contient aussi le texte de la bulle fermée ; les tests qui cherchent un paragraphe entier utilisent `exact: false`.

### 22/12/2026 (agent `refonte`), de `43e2678` à `c4e18c4`

Relu : #31 à #57, dont les écrans des lots 9, 10, 12, 13, 18, 20, le bulletin français dans le croisement et le suivi, les alertes en bandeau. Survolés seulement, déjà relus : #40, #49, #57, commits de documentation. Page d'accueil (#43 compris) non relue. Écrans vus à 1440×900 et 375×812, données factices des tests : parkings, zones protégées, `/fr/outils/debits-et-glace`, croisement de la trace avec le bulletin, comparateur, rappel de matériel et checklist, suivi d'une sortie, bandeau et détail d'alerte.

Corrigé (affichage et textes, tests dans les parcours de chaque écran) :

- Bandeau d'alerte sur `/fr/carte` : caché sous l'en-tête posé sur la carte, donc ni lu ni cliquable, et la page défilait de 40 px (onglets du bas coupés sur téléphone). Il est maintenant sous l'en-tête et le panneau descend d'autant. Dans le détail, les lignes héritaient des traits de la liste des sorties gardées ; la croix était soulignée.
- Débits et gel : après « Choisir », rien ne changeait à l'écran (départ choisi à 1 125 px). La liste des lieux se ferme et les conditions viennent en tête de fenêtre. Titres « Choisir le départ » et « Conditions près de ce départ » à 15 px contre 45 px pour les suivants : même taille. Colonne « Heures sous 0 °C » hors champ sur téléphone. L'arrivée du tableau de gel faisait passer la page sur une colonne. Liste des lieux en retrait, boutons pleine largeur. Deux phrases réécrites.
- Comparateur : à l'ouverture, le tableau était sous la fenêtre. Le titre vient en haut du panneau, la météo au point haut (à la demande) passe sous le tableau, « Revenir à la liste » aligné sur le texte.
- Croisement avec le bulletin et massif du suivi : libellé plus gros que les autres champs, aide de cinq à sept lignes avalée dans le nom accessible de la liste. Libellé aligné, aide raccourcie ; la limite « hors de ce massif » reste visible.
- Rappel de matériel : « Ajouter à ma checklist » et la réserve venaient après 17 à 30 lignes ; ils sont au-dessus. Sans date de sortie, la saison « été et automne » était dite « choisie d'après ta sortie » : elle est dite affichée par défaut.
- Parkings : noms de balises (`access:conditional`) dits en français, valeurs inchangées ; titre des restrictions de routes collé à son texte.
- Zones protégées : conforme, rien changé.

Signalé, non corrigé (logique) :

- **Corrigé le 23/12/2026 (#59)**, agent `meteo` : dans le croisement avec la trace, un bulletin SLF ou Euregio en échec est traité comme une absence (`useAvalanche.ask()` rend `null`, `BulletinCrossing` en fait une liste vide). L'écran dit « Aucun bulletin en cours ne couvre cette trace » au lieu de dire que le service n'a pas répondu ; si une seule source échoue, le croisement se fait sans le dire.
- **Corrigé le 23/12/2026** : sans date de sortie, le rappel prenait « été et automne » même en plein hiver (`ReminderSection`). Il prend la saison du jour et le dit.
- **Corrigé le 23/12/2026** : `OffSnowConditions` suivait les deux demandes (stations, gel) avec un seul état ; lancer la seconde réactivait le bouton de la première encore en cours. Un état par demande.

Complément du 23/12/2026, vu à 1440×900 et 375×812 :

- Barre du bas sur téléphone : « 8 points à renseigner » coupé après « à » quand le nom de la case prend deux lignes. Interlignes resserrés, état entier à 360 et 375 px.
- Croisement avec le bulletin : « Réessayer » en retrait du texte. Aligné.
- Listes de matériel (rappel et checklist) : la case non cochée, un cercle avec un point plein (« Glacier », lot 5), se lisait comme déjà cochée. Sur accord de la personne, ces deux listes ont une case carrée vide, avec une coche une fois cochée ; les autres cases du site gardent la pilule.

Laissé :

- Sous une alerte, « Ouvrir » et « Ne plus suivre » se répètent (détail puis ligne de la sortie) : voulu par #33, à revoir avec la liste des sorties.
- Parkings : « Altitude : 2130 m » sans espace des milliers et « 2.1 m » avec un point, valeurs recopiées d'OpenStreetMap et testées telles quelles.
- Non vérifiable ici : vrais téléphones, Safari et Firefox, vraie réponse de Météo-France et de Hub'Eau, essai avec des pratiquants.

### 23/12/2026 (agent `refonte`), de `c4e18c4` à `4b9fd9e`

Relu : #56 (boutons de l'en-tête de sortie), #61 (conditions de camptocamp), #62 (« Ailleurs pour ta sortie »), #63 (documents), #64 (recherche et webcams des Pyrénées), #65 (parcours « Préparer une sortie » et relecture sans réseau). #58 à #60 étaient déjà notés ci-dessus : pas refaits. Écrans vus à 1440×900 et 375×812, données factices des tests : les six pages de `/fr/preparer`, `/fr/hors-ligne` (liste et préparation relue), l'entrée d'une préparation sans tracé sur `/fr/carte`.

Une autre conversation réécrit la mise en page de `/fr/preparer` : ni CSS, ni mise en page, ni pictogrammes touchés ici.

Corrigé (textes et affichage, un test e2e par défaut, vu échouer d'abord) :

- Page Lieu, itinéraires de la zone : deux sources en panne donnaient « Aucun itinéraire trouvé ici par ces sources ». La source sans réponse ou saturée est nommée, « aucun itinéraire » n'est écrit que si toutes ont répondu, et la demande porte son heure et ses sources.
- Copie gardée de la prévision (Relire et sans réseau) : un créneau sans aucune heure fournie disait « Aucun phénomène écrit ». Il dit « non fournie ». Neige et précipitations, gardées mais absentes du tableau, y sont.
- Itinéraire choisi sans tracé : la fiche source n'était plus liée nulle part. Crédit et lien « Voir ou corriger » affichés.
- Petite carte sans WebGL : cadre vide. Une phrase le dit.
- Textes faux ou inutiles : « revenir à la météo plus tard » sur la page Météo ; « du matin au soir » alors que la nuit est lue ; « danger d'avalanche sur le tracé » sans tracé ; « ce que personne n'a évalué » ; bouton « Sans date » (devient « Reporter sans date »).
- `/fr/hors-ligne` : « Ajoutes-en un pour la voir ici » (impossible sur cette page) et « quand le réseau revient » alors que le réseau est là.
- « Ailleurs pour ta sortie » : il n'était pas dit que les liens s'ouvrent dans un nouvel onglet.

Signalé, non corrigé :

- Mise en page (à traiter dans la réécriture en cours) : à la page Météo, la limite de la prévision et « centre approximatif du massif » viennent après les créneaux ; à 375×812, aucune valeur de créneau dans le premier écran après la lecture ; à 1440×900, la source de la prévision est sous la barre ; dans la copie gardée à 375 px, les mots se coupent en colonnes étroites (« phénomèn/e »).
- Logique, agent `itineraires-refuges` : conditions de camptocamp dans le parcours. La liste de la zone n'a pas de lien par itinéraire, et une trace jointe ne montre ni les noms des contributeurs ni le lien vers le texte de la licence. (Fait le 23/12/2026, branche `itineraires-refuges/attribution-parcours`.)
- Logique, agent `sortie` : au-delà de 7 jours, la ligne des jours reste cliquable alors qu'aucune lecture n'est proposée.
- Vu une fois, non reproduit sur 6 essais : contraste insuffisant relevé sur le titre replié « Ailleurs pour ta sortie » dans `tests/e2e/ailleurs.spec.ts`.
- Non vérifiable ici : vrais téléphones, Safari et Firefox, mode avion réel, vraies réponses de camptocamp, Overpass, refuges.info et Météo-France, lecteur d'écran.

### 23/12/2026 (agent `refonte`), de `4b9fd9e` à `502b482`

Relu : #67 (un bloc par page dans `/fr/preparer`, pictogrammes d'évaluation, nuances de gris). #66 était la relecture précédente : pas refaite. Écrans vus à 1440×900 et 375×812, en clair et en sombre, version construite et données factices : les six pages de `/fr/preparer` (avec l'impression de Relire), les cotations, les trois bulletins sur `/fr/carte`, les pages de texte, les outils, hors ligne, suivi et 404. Contraste du texte mesuré par axe sur ces écrans (bulletins compris) : aucune violation relevée.

Accueil : comparé avant et après #67 (`d05fb8d` contre `502b482`) à 1440 et 375 px, clair et sombre, page au repos : aucun pixel différent, mêmes couleurs et positions sur les 327 éléments.

Corrigé (un test e2e par défaut, vu échouer d'abord) :

- Page Météo à 1440×900 : l'isotherme 0 °C passait sous la barre (839 px pour une barre à 816). Courbe tassée sur les écrans larges et peu hauts : 793 px.
- Cotations camptocamp : dates sans année (« Fiche modifiée le samedi 2 octobre » pour une fiche de 2021). L'année est écrite et une fiche ancienne porte « ancienne », comme sur la carte. Le crédit mène aux auteurs.
- Jauge des cotations : crans vides blancs sur gris clair, presque invisibles, et toute la jauge effacée à l'impression. Contour ajouté, à l'écran, à l'impression et en contraste forcé (contraste forcé non essayé).
- Page Lieu sur téléphone, lieu choisi : bande blanche vide entre la carte et les boutons.

Signalé, non corrigé :

- Accueil (hors périmètre) : #67 a changé `themeColor` dans `layout.tsx`. La barre du navigateur du téléphone est maintenant grise (`#d8d8d8` en clair, `#212121` en sombre) au-dessus de l'accueil, qui est noir et blanc. Non vu sur un vrai téléphone.
- Page Lieu sur téléphone : avec sept cotations, le bloc repousse la carte et « Enregistrer et continuer » loin sous le premier écran. Replier le sens des cotations ou placer le bloc après la carte : choix de la personne.
- Page Météo à 1280×800 : les dernières valeurs des créneaux restent sous la barre. À 1440×900, la marge est de 23 px : deux phénomènes de plus dans un créneau la dépasseraient.
- Rose des orientations : lettres d'environ 7 px (la phrase à côté dit les mêmes orientations).
- Non vérifiable ici : vrais téléphones, Safari et Firefox, lecteur d'écran, contraste forcé, impression sur papier.

### 23/12/2026 (chef d'orchestre), de `502b482` à `2ec9999`

Relu : #68 (liens « Ailleurs » par massif), #69 (contributeurs camptocamp dans le GPX et la fiche imprimable), #72 (test), #73 (fiche Relire). #70 est de la doc, #71 la relecture précédente. Écrans vus à 1440×900 et 375×812, thème clair, version construite et données factices : Conditions et Relire ; impression de Relire en A4 ; fiche imprimable avec un itinéraire camptocamp ; sélecteur de la carte en contraste forcé.

Corrigé (test vu échouer d'abord) :

- Relire : le degré d'avalanche le plus élevé passait en second, à l'inverse de Conditions. Il vient en premier.
- Relire, impression et blocs de bulletin : heures écrites « 21:02 » quand le reste de la page dit « 21 h 02 ».
- Relire, impression : la source et le lien du bulletin partaient sur la page suivante, loin des degrés. L'extrait ne se coupe plus.
- Fiche imprimable : licence et page camptocamp écrites deux fois, dans le tableau puis dans une phrase. Les contributeurs ont leur ligne dans le tableau, la phrase est retirée.
- Fiche imprimable : crans de cotation restés bleu ardoise. Ils suivent les gris du site (`codes-couleur.md`).
- Rose des orientations : lettres de 7 px, portées à 11 px. Un itinéraire écrivait « SW » et « W », un bulletin « SO » et « O » : tout est en français.
- Contraste forcé, hors parcours : le choix coché d'un sélecteur (fond de carte, 2D ou 3D) ne se voyait pas.

Point du passage précédent sans suite : la barre du navigateur au-dessus de l'accueil est bien noire, en clair comme en sombre. `page.tsx` fixe sa propre couleur ; mesuré à l'ouverture et en revenant par le logo.

Signalé, non corrigé :

- Vocabulaire : « Risque 3 sur 5 » dans le bulletin français de Conditions, « Degré 3 sur 5 » dans Relire et les autres bulletins. **Tranché par la personne le 24/12/2026** : « Degré » partout (`meteo/degre-bulletin-francais`).
- Heures encore écrites « 21:02 » : webcams, partage de position, sorties gardées, `/fr/hors-ligne`, synthèse et croisement avec le bulletin.
- Fiche de Relire imprimée : première page remplie aux deux tiers quand le bulletin passe entier sur la seconde.
- Toujours ouverts : place des cotations sur la page Lieu du téléphone, page Météo à 1280×800.
- Non vérifiable ici : vrais téléphones, Safari et Firefox, lecteur d'écran, impression sur papier.

### 24/12/2026 (agent `refonte`), de `2ec9999` à `5bbbfd0`

Relu : #77 (carte réduite, pages Météo directes) et #75 (signes d'un site fait par une IA). #55 (glaciers du Haut-Adige), #74 et #79 (crédits camptocamp) relus rapidement ; #76 était la relecture précédente. Écrans vus à 1440×900 et 375×812, clair et sombre, version construite et données factices : `/fr/carte` (vide, résultats, lieu choisi, recherche et relief en échec), les trois pages `/fr/meteo` (sans lieu, avec lieu, échec, ajout à une sortie), `/fr/carte/outils` et les pages de texte. Les six pages de `/fr/preparer` et la liste « Ce qui a changé » : en clair seulement. Outils et pages de texte : captures dans les quatre combinaisons, regardées en partie (clair sur téléphone, sombre sur grand écran). Aucune violation axe (WCAG A et AA) ni débordement horizontal sur la carte réduite et les pages Météo après correction, dans les quatre combinaisons.

Corrigé (un test e2e par défaut, vu échouer d'abord) :

- Avalanche sans lieu : « Pose un point sur la carte », sur une page sans carte.
- Recherche sans réponse, carte réduite et météo : « La carte et les massifs restent disponibles », sans massifs à l'écran (ni carte sur la météo).
- Ajout à une sortie : la prévision météo était appelée « bulletin », à côté de « Lis un bulletin officiel » dans le même message. Elle est appelée « prévision » ; « bulletin » reste aux bulletins d'avalanche et officiels.
- Ajout à une sortie sans prévision gardée : « Le bulletin gardé n'a pas changé » alors que rien n'était gardé.
- Téléphone, choix de la source de la recherche : deux lignes empilées et le « i » seul dessous. Une ligne, comme sur la carte.
- Zone d'annonce vide : double blanc au-dessus de la prévision (56 px au lieu de 28).
- Page Avalanche : titre « Bulletin d'avalanche » répété sous le h1 (gardé pour les lecteurs d'écran), « i » seul sous la liste, degré coupé par le bas de l'écran à 375 px. Le degré est entier dans le premier écran.
- Retours : « AlpiSafe ne lit pas leur contenu » puis « AlpiSafe ne reprend pas leurs données » sur le même écran. La limite reste, avant les liens.
- « Changer de lieu » puis autre catégorie : la recherche restait ouverte et poussait la réponse sous l'écran.

Signalé, non corrigé :

- Ajout à une sortie : on confirme une prévision dont l'écran ne montre que l'heure et le jour (agent `meteo`).
- « Changer de lieu » n'a pas d'« Annuler », et le focus se perd quand le bouton disparaît (agent `meteo`).
- Noms d'onglets qui n'existent plus à l'écran : « onglet Explorer » (`/fr/outils/refuges`), « onglet Préparer » (`/fr/outils/sac-et-checklist`, `/fr/securite`). Le bouton de l'outil sac mène à « Organisation », qui demande d'abord une trace.
- Outils de la carte : le « i » de « Source du bulletin » reste seul sous la liste (déjà là avant ces PR).
- Bulletin français (`FrenchAvalancheSection`, en cours sur une autre branche) : « Massif » écrit deux fois, dans la liste puis dans les faits.
- Non vérifiable ici : vrais téléphones, Safari et Firefox, lecteur d'écran, vraies réponses des services.

### 27/12/2026 (deux agents `refonte`), de `5bbbfd0` à `b01b41a`

Non relu : Refuges & Abris, modifié au même moment par une autre session, et l'accueil. #96 n'a fait que déplacer des fichiers.

Écrans à 375, 412, 768, 1280 et 1440 px, clair et sombre, version construite et données factices, avec des sources en panne et des listes vides. Débordements mesurés partout, contraste contrôlé par axe, images regardées en partie. L'alerte de contraste relevée sur `/fr/carte` pendant le chargement n'est pas revenue une fois la page posée.

**Météo, avalanche et carte** : #48, #81, #84, #86, #88 à #91, #93, #94, #99, #100, #106 et la palette Braise (#107). Les points du 24/12 sur « Changer de lieu » (« Annuler », focus) et sur l'aperçu avant ajout sont réglés depuis #84.

**Préparer, programme et pages de texte** : #80, #83, #92, #95, #98, #110, #111 et la palette Braise. Les noms d'onglets disparus signalés le 24/12 sont retirés (#83), sauf un, corrigé ici. Les numéros de secours et les phrases qui disent quand appeler n'ont pas été touchés.

Corrigé (tests e2e ou unitaires vus échouer d'abord, sauf celui de la taille des titres de stations) :

- En-tête à 768 px : « Préparer une sortie » sur deux lignes, le trait barrait « sortie ». Libellés courts sous 900 px, sur toutes les pages, accueil compris.
- Cases de la carte à 768 px : « Organisation » et « Récapitulatif » dépassaient. Resserrées quand le panneau fait 460 px ou moins.
- Barre du bas de la carte, téléphone : l'heure de la prévision demandée était tronquée.
- Bulletin français : « Massif » écrit deux fois. Une fois suffit, un changement de massif retire le bulletin affiché. Le degré est entier dans le premier écran à 375 px.
- Pied des bulletins et choix de la source : le « i » ne passe plus seul à la ligne.
- Ajout à une sortie, téléphone : la nouvelle prévision restait hors de l'écran après la demande.
- Légendes « Photo aérienne » et « Relief fin » : titre répété sous la ligne de la couche, gardé pour les lecteurs d'écran.
- Frise heure par heure : ligne « Sortie » vide quand aucune sortie n'est datée ce jour.
- Mesures de stations : titres de groupe trop gros, « neige fraîche non fourni » accordé.
- Page Lieu, deux sources en panne : les deux avis se touchaient.
- Relire : « 0 » et « °C » séparés. Skitour et fiches : « 1 décembre » au lieu de « 1er décembre ».
- Débits et gel : renvoi à « l'onglet Météo », qui n'existe plus.

Signalé, non corrigé :

- `/fr/sources` annonce des vérifications « du 29 novembre au 8 décembre 2026 », alors que `docs/sources-et-licences.md` en note jusqu'au 26/12 : à revoir source par source.
- Relire avec une trace OpenStreetMap : « mountain_hiking · sac_scale » tel quel (`RouteSourceBlock.tsx`). Le traduire touche une cotation : agent `itineraires-refuges`, avec `mountain-expert`.
- Relire : « Donner le programme » commence 3,5 écrans plus bas à 375 px, sans rien qui l'annonce. Un nom de sortie long y est coupé et n'est écrit en entier nulle part.
- **Corrigé le même jour** : `/fr/outils/refuges` ne mène pas à l'onglet Refuges & Abris.
- Légende swisstopo : « sens recommandé », mot exclu par nos règles, décrit ici un symbole officiel (`SwissLegends.tsx`). À trancher avec `mountain-expert`.
- Ajout à une sortie, téléphone : les boutons de confirmation viennent plus d'un écran après les tableaux.
- Sans station de neige à moins de 40 km, l'écran ne dit pas quoi faire ensuite.
- À 375 px : la liste « Source du bulletin » coupe le nom choisi, le « i » de la recherche est seul sous le champ dans les outils de la carte, comme celui de `/fr/securite`.
- Heures « 01:48 » au lieu de « à 1 h 48 » (`OfflineOutings.tsx`, `SavedOutings.tsx`), déjà noté le 23/12.

Non vérifiable ici : vrais téléphones, Safari et Firefox, lecteur d'écran, contraste forcé, impression, vraies réponses des services. Non regardés à l'écran : l'échec de chargement d'un bloc de la carte (#48) et le comparateur, couverts par leurs parcours.

### 27/12/2026 (chef d'orchestre et agent `refonte`), Refuges & Abris, jusqu'à `cf7a9be`

Relu : #97, #101 à #105, #108, #112, #113, et les refuges de #92 dans Explorer. Écrans vus à 375, 768 et 1280 px, sombre à 375, débordements mesurés dès 320, avec le catalogue publié : liste, filtres et fiche de l'onglet, pages anglaise et allemande, refuges d'Explorer, refuges autour du tracé dans Préparer, `/fr/outils/refuges`. Code et dossier partenaires relus, rien à reprendre.

Corrigé (tests vus échouer d'abord, sauf la note de position) :

- Fiche : « Aucune information » répétait chaque « Inconnu », et neuf services inconnus prenaient neuf lignes. Les six états restent, chacun dit une fois ; les services inconnus sont tous nommés sur une ligne, après ceux que la source donne.
- Fiche, « Sources » : le site du refuge flottait à 170 px des autres liens.
- Liste : un guillemet en tête de nom (« "là de Gàvet" ») passait devant tous les autres.
- Note de position : la première phrase redisait le bouton. Il reste ce qui part et ce qui n'est pas gardé, dans les cinq langues.
- Pages traduites, téléphone : le lien vers le reste du site chassait le bouton de thème sur le titre.
- Explorer : nom de la fiche plus petit que ses faits, boutons en retrait, « Noter dans ma sortie » après « Voir sur la carte », « 2 100 m · 0 m » sans dire d'où la distance est comptée.
- Préparer : rien ne disait qu'un refuge trouvé se choisit ; « à 0 km du tracé », « Fermée » sans son sujet, deux lignes « aucune information » par lieu.
- `/fr/outils/refuges` mène à Refuges & Abris.

Signalé, non corrigé :

- **Corrigé le même jour, à la demande de la personne** (branche `refonte/refuges-cases-carrees`) : cases rondes des filtres, qui portaient un point une fois vides et se lisaient comme cochées. Elles prennent la case carrée des listes de matériel, vide puis avec une coche. Vu à 412 px clair et sombre, 768 px clair, 1280 px sombre, et essayé au clavier.
- Filtres ouverts : le libellé « Fiabilité » colle à la note du local d'hiver, sans l'écart qui sépare les autres champs.
- **Corrigé le même jour, à la demande de la personne** (branche `itineraires-refuges/liste-depuis-le-centre`, agent `itineraires-refuges`, relu par deux relecteurs) : sans position ni recherche, la liste, des milliers de lieux à l’ouverture, était alphabétique. Elle part du lieu le plus proche du centre de la carte, et la ligne d'état le dit à partir de deux lieux. Avec une position ou une recherche, rien ne change. Vu à 320 et 768 px en clair, 412 px en sombre, 1280 px après un zoom. Tri mesuré sur les 7 807 lieux : 3,7 ms depuis le centre, 12,5 ms par nom.
- « Refuge de Tête Routesse » : faute de la liste swisstopo, reprise telle quelle.

Non vérifiable ici : vrais téléphones, Safari et Firefox, lecteur d'écran, vraies réponses de refuges.info et de camptocamp, traductions lues par une personne qui parle la langue.

### 27/12/2026 (agent `refonte`), #124 seul (`c68dff7`, lot 15 « Mes sorties »)

Écrans vus sur un build à part, sorties fictives, à 412, 768 et 1280 px (clair et sombre) et à 320 px (débordement : aucun) : `/fr/sorties` vide, une sortie, page remplie, date passée, période en cours, titre et note très longs, stockage illisible, gestes ouverts, conflit de copie, copie trop grosse (taille des fichiers simulée) ; `/fr/preparer` sans sortie à reprendre ; « Relire » et `/fr/hors-ligne` d'une sortie faite. La carte (« Reprendre », en-tête, liste) n'a pas été regardée, seulement rejouée par les parcours.

Corrigé (affichage et textes, tests dans `carnet.spec.ts` et `carnet-mobile.spec.ts`, vus échouer) :

- Date passée au téléphone : « Plus » tombait seul sur une quatrième ligne et les trois réponses collaient au lieu. « Plus » est à côté du nom, comme sur les autres lignes, les réponses tiennent sur une ligne à 360 px, et le clavier suit le même ordre.
- Lignes : le nom était plus loin de sa date que la date du lieu.
- « Je l’ai faite » restait affiché sous la question du jour qu'il venait d'ouvrir.
- Suppression : rien ne disait que la trace et les notes partaient, et le clavier arrivait sur « Confirmer » (Entrée deux fois supprimait). La phrase se lit avant les boutons, le clavier attend sur « Annuler ».
- Reprise d'une copie : la réponse arrivait sous la fenêtre (bloc des conflits à 858 px pour 812). Elle est amenée à l'écran.
- Conflit : les deux versions l'une sous l'autre, heure écrite « à 10 h 30 » (et « à une date inconnue », au lieu de « le date inconnue »).
- « Noter » se lisait comme « mettre une note » : « Ajouter une note ».
- « Garder une copie » : la phrase sur l'application ajoutée à l'écran d'accueil passe derrière un « i » ; l'avertissement sur le contenu du fichier a sa ligne, au-dessus des boutons.
- « Préparer », première page : sans sortie à reprendre, un titre « Reprendre » coiffait une liste vide.
- Vu à la vérification (chef d'orchestre), à 412 px : un nom sur deux lignes touchait sa date, « Terminé » touchait le champ de la note, et un guillemet restait seul en fin de ligne dans un conflit.

Signalé, non corrigé (logique, agent `sortie`) : « Relire » d'une sortie faite affiche encore « À vérifier », propose « Reprendre : Météo » en action principale et « Donner le programme » avec un retour prévu à une date passée. **Corrigé le même jour** (branche `sortie/relire-sortie-faite`, agent `sortie`) : la feuille se lit au passé, « Voir mes sorties » est l'action principale.

Laissé : à 320 px, « Annulée » et le « Plus » de la prochaine sortie passent à la ligne, sans débordement ; un titre de 90 caractères prend sept lignes dans « Prochaine sortie », l'action principale reste dans le premier écran à 812 px de haut.

Non vérifiable ici : Safari (téléchargement, reprise, effacement après sept jours), vrai téléphone, vrai fichier de plus de 100 Mo.

### 27/12/2026 (chef d'orchestre et trois agents `refonte`), de `cf7a9be` à `067c1f4` : réseau des gardiens

Relu : #115 (base et droits), #118 (administration), #120 (bloc « Déclaré par le refuge »), #122 (espace gardien), #123 (chargeur Supabase, rien à reprendre). #119 et #121 sont des suites de relecture, #124 a son passage ci-dessus. Le réseau est éteint en ligne : les trois écrans ont été vus sur un build à part, base simulée et déclarations fictives, à 375, 768 et 1280 px en clair, à 375 px en sombre.

Corrigé (affichage et textes, tests vus échouer d'abord) :

- Administration : le formulaire d'accord, ouvert d'office, passait avant la liste des habilitations. Il est replié et se referme après « Accorder ». La confirmation d'un retrait vient à l'écran entière. Une habilitation expirée dit jusqu'à quel jour elle valait. Une seule alerte quand la lecture des déclarations publiées échoue. Le nombre de lieux trouvés est annoncé.
- Espace gardien : chaque refus dit quoi faire (« Nombre refusé. Écris un entier de 0 à 999. »), la date à reconfirmer est écrite, les limites se lisent avant les boutons. Après un geste, si la relecture échoue, « peut-être plus à jour » reste en haut de l'écran sans cacher le bouton atteint au clavier.
- Fiche publique : « Ne dit pas si elle est potable. » et « Accessible ne promet pas une place. » dans les cinq langues, « À venir » détaché des déclarations en cours, « Recharger la page » plus discret.
- Partout : un guillemet fermant passait seul à la ligne à 375 px.

Signalé, non corrigé (logique, droits et base) :

- **Corrigé le même jour, à la demande de la personne** (branche `itineraires-refuges/fiche-declaration-a-jour`) : une fiche publique laissée ouverte ne recalculait pas le jour et ne relisait pas la base. Une déclaration périmée y restait affichée comme actuelle, et le bloc « État », en ligne, avait le même défaut de jour. Les deux suivent le jour ; les déclarations sont relues au retour sur l'onglet et au changement de jour. Une fiche gardée à l'écran toute la journée n'est pas relue entre-temps.
- **Corrigés le même jour, à la demande de la personne** (branche `itineraires-refuges/gardiens-trois-defauts`), les trois points suivants. L'écran garde la réponse de la lecture partie en dernier ; l'administration a un onglet « Publiées », par refuge ; « À venir » offre « Toujours vrai » et dit la date de reconfirmation.
- Espace gardien : une relecture lente peut écraser celle qui suit un envoi (`HutDeclarations.tsx`).
- Administration : une déclaration publiée encore valable ne peut pas être retirée, alors que la conception le prévoit.
- « À venir » n'offre pas « Toujours vrai » au gardien, alors que la base l'accepte.
- **Corrigés le même jour, à la demande de la personne** (branche `itineraires-refuges/gardiens-defauts-mineurs`), les sept points suivants. Ce qui a été choisi est écrit dans la conception (`docs/superpowers/specs/2026-12-27-refuges-gardiens-design.md`, « Précisions des défauts mineurs »).
- Bibliothèque des comptes non chargée : l'espace gardien dit « non connecté », sans « Réessayer ».
- Texte libre : certains liens et numéros de téléphone passent le filtre.
- Proposition acceptée en même temps qu'une autre : l'erreur de la base s'affiche comme une panne.
- Habilitation retirée « avec ses déclarations » : ses reconfirmations des déclarations d'un autre restent.
- Fiches fusionnées : l'espace gardien ne lit que les identifiants habilités, et l'ordre d'un même jour suit la source.
- « Gardien sur place » : la fin proposée reste aujourd'hui quand le début passe à une date future.
- Le jour de Paris est calculé à trois endroits du code.

Signalé, non corrigé : fiches réunies, droit perdu sur l'une pendant un envoi. Les boutons se réactivent avant la relecture avec les bons identifiants, le relevé affiché reste l'ancien un court instant (`HutDeclarations.tsx`, `run`).

Laissé : au téléphone, « Retirer cette annonce » passe sous « Toujours vrai » et « Annuler » ; la case ronde de « Retirer aussi ses déclarations publiées » porte un point avant d'être cochée ; un texte long s'affiche en gras dans « À valider ».

Non vérifiable ici : vrais téléphones, Safari et Firefox, lecteur d'écran, vrai projet Supabase, traductions lues par une personne qui parle la langue.
