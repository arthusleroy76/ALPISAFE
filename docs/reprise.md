# Note de reprise (3 décembre 2026, après l'ergonomie « Brun et sauge »)

**Décisions de la personne le 4/12 (à ne pas redemander)** : (1) modèle économique : **marketplace à commission d'abord** (`business-model.md`, hypothèses seulement) ; (2) base de données : **Supabase, région UE** (relevé dans `sources-et-licences.md` ; coût et DPA à confirmer, rien n'est branché ; la région ne se change pas) ; (3) mesure d'audience : **aucune pour l'instant** ; (4) site d'essai : fermé le 4/12 à 23 h 58 par la session, à sa demande (« prends le contrôle pour le faire ») : Vercel Authentication sur **All Deployments**, vérifié par une demande anonyme (302 vers la connexion Vercel) ; pour le rouvrir : même réglage, « Standard Protection » ou désactivé. **CI n°27 (`57564af`) rouge** : 1 parcours en échec après rejeu et 4 instables sur « locator.click: timeout » en 37 min (machine lente, pas de régression locale : 176 parcours verts avec `CI=1`) ; la CI n°28 a été annulée par un nouvel envoi, la n°29 (`f41cdff`) est à lire.

**4/12 (suite, vérifié : `npm run check` 479 tests unitaires, 176 parcours avec `CI=1`)** : lot « heure de départ de chaque jour » (arrivée estimée du jour, saisie sous le tableau des étapes, dans la fiche et la sortie enregistrée ; `stageClock`, `readStarts`, `setStart` dans `stages.ts` ; conception : fin de `superpowers/specs/2026-12-02-etapes-par-jour-design.md`). Quatre brouillons de documents écrits : `safety-policy.md`, `responsibility.md`, `analytics-plan.md`, `launch-plan.md` (jamais relus par un juriste). **Reste** : `business-model.md`, `moderation-policy.md`, `seo-netlinking.md`, `content-plan.md`, confidentialité et conditions ; altitudes du tracé à la main ; autres bulletins (licences).

**Dernier lot (3/12, commit 5cd0a26, non poussé par moi : la personne pousse)** : refonte de l'ergonomie hors accueil, d'après une référence de style collée par la personne. Choix à ne pas redemander : disposition A (barre d'onglets en bas sur téléphone), complémentaire **sauge** (essayée à sa demande), **couleurs de la référence** (fond `#101010`, sauge `#a0ca92`, orange `#ee6018` pour l'alerte). Pages de texte (Sécurité, Sources, Marketplace, 404) : toujours fond sombre (`pageCss`) avec cartes claires `.paper` ; boutons neutres ; libellés en monospace ; panneau de carte sur ordinateur en blocs à trait fin (le panneau reste sans cadre : un test l'exige). Détails : `docs/design-system.md`, `docs/superpowers/specs/2026-12-03-ergonomie-brun-et-sauge-design.md`. Vérifié : 472 tests unitaires, e2e `CI=1` en deux passes (170 verts, puis les trois fichiers touchés par le dernier correctif), captures ordinateur clair et sombre et téléphone. **Non vérifié** : rendu en ligne (rien n'est poussé), Safari, Firefox, vrais téléphones. Pièges : `innerText` suit `text-transform` (comparer sans la casse) ; le panneau mobile doit rester à 48 % de hauteur *avec* la barre d'onglets, sinon les commandes de la carte se chevauchent.
**Reste de cette demande (4/12)** : fait pour le panneau Explorer sur ordinateur (« Chercher un lieu » en bloc, légende des traces sans bloc imbriqué : classe `.plain`) ; le panneau Météo était déjà en blocs. Vérifié : 472 tests unitaires, 174 parcours avec `CI=1`. Rendu en ligne vu le 4/12 (fond `#101010`, cartes `.paper`). Non fait : la page `/fr/design` ; la fiche imprimable garde son style.

**Dernier lot : préparation en étapes, lot 4** (2/12) : quatre onglets (Trace, Préparer, Explorer, Météo) ; « Explorer » réunit Lieux et Couches, les anciennes adresses l'ouvrent encore. Avant : lot 3 (météo et bulletin dans l'étape Conditions), lot 2 (participants en cartes, onglet « Préparer »), lot 1 (cinq étapes, `useOuting.step`, `goToStep` dans `tests/e2e/support.ts`). **Fiche imprimable faite** (2/12) : `@page` A4 14 mm, `break-after:avoid` sur les titres ; pages vues en PDF rendu par un script swift/PDFKit (`pdftoppm` absent) : 5 pages sur une sortie riche. **Prochain lot** : autres bulletins quand leur licence sera confirmée. Vérifié : `npm run check` (450 tests unitaires), 164 parcours avec `CI=1`, rendu vu sur le build en vue téléphone. Non vérifié : Safari, Firefox, vrais téléphones, prévision réelle. Piège : un texte qui nie un verdict (« ne veut pas dire sûr ») déclenche nos propres tests « pas de verdict » ; écrire « ne dit rien du danger ».

## Sac et poids (2/12)
Section « Sac et poids » de l'onglet « Sortie » : objets, quantités, poids saisis « pesé » ou « estimé » ; pesé et estimé jamais additionnés ; lignes sans poids comptées à part ; « Mon matériel » gardé sur demande (`alpisafe.materiel`) ; suit la sortie enregistrée et la fiche. Aucun verdict. Conception : `superpowers/specs/2026-12-02-sac-et-poids-design.md`. Code : `src/domain/outing/pack.ts`, `PackSection.tsx`.

## Checklist (1er/12)
Choix de la personne, à ne pas redemander : « B : CAS, FFRandonnée », puis, après lecture de leurs conditions (reprise interdite sans autorisation écrite), « **Oui, construis A** » : lignes écrites par la personne, liens vers les listes publiées, **rien de recopié**. Leurs listes ne s'ajoutent qu'après accord écrit, demandé par la personne (brouillons prêts, **non envoyés** : `demandes-autorisation.md`). Section « Checklist » de l'onglet « Sortie » ; modèles dans `localStorage` (`alpisafe.modeles-checklist`) ; la liste suit la sortie enregistrée et la fiche. Code : `src/domain/outing/checklist.ts`, `ChecklistSection.tsx`. Conception : `superpowers/specs/2026-12-01-checklist-design.md`. Piège : après un rechargement, l'adresse garde `?onglet=sortie` ; revenir à « Trace » avant d'importer dans un parcours.

## En ligne (constaté par une autre session le 1er/12)
**Chaque envoi sur `main` met à jour la production Vercel** : https://alpisafe.vercel.app, accessible sans connexion (`deploiement.md`). Un « Push origin » publie donc le site : le dire à la personne, et traiter les points « avant ouverture publique » (licences, services) avec cela en tête.

## Webcams (1er/12)
Choix de la personne : **B, images de Windy** (à ne pas redemander). Section « Webcams » de l'onglet « Lieux », **présente seulement si `WINDY_WEBCAMS_API_KEY` est dans `.env.local` au moment du build**. La personne crée la clé elle-même (https://api.windy.com/webcams) et ne la colle pas dans la discussion ; ne jamais lire ni afficher sa valeur. Ensuite : `npm run build`, essayer sur le build, comparer le format réel des réponses à `src/domain/webcams/webcams.ts` (écrit d'après la documentation), vérifier les images et la publicité éventuelle. Code : `src/domain/webcams`, `src/lib/webcams-server.ts`, `src/lib/webcams.ts`, `/api/webcams`. Les parcours utilisent une clé factice et un relais simulé. Conception et conditions : `superpowers/specs/2026-12-01-webcams-design.md`, `sources-et-licences.md`.

## Refuges et cabanes (premier lot, 1er/12)
Choix de la personne : **A, à la demande depuis le navigateur** (à ne pas redemander). Onglet « Lieux » : recherche autour du centre (8 km) ou le long de la trace (3 km), liste puis fiche, repère sur la carte. Conception : `superpowers/specs/2026-12-01-refuges-design.md` ; conditions : `sources-et-licences.md`. Code : `src/domain/refuges`, `src/lib/refuges.ts`, `useRefuges`, `RefugesSection`. Variable `NEXT_PUBLIC_REFUGES_URL`, « off » retire la section. Les parcours simulent le service.
**Refuges notés dans la sortie (fait le 2/12)** : bouton « Noter dans ma sortie » dans la fiche d'un refuge (seulement avec une trace), liste « Refuges et abris notés » dans l'étape Itinéraire, section dans la fiche exportée, enregistrés avec la sortie (`src/domain/outing/huts.ts`, `HutsSection`). On copie les faits (nom, type, altitude, places, état écrit) avec le jour de la copie, jamais les textes des contributeurs ni les coordonnées ; aucun lien dans la fiche, attribution CC BY-SA 2.0 ; jamais « ouvert ». 20 refuges au plus. **Repères sur la carte (fait le 2/12)** : les hébergements trouvés se posent sur la carte (carré plein, `.hut-marker`, décoratifs pour le clavier et la lecture d'écran), case « Montrer les hébergements trouvés sur la carte », un toucher ouvre la fiche dans Explorer ; ils ne sont pas gardés après la page. Reste : autres sources (camptocamp, DATAtourisme avec une clé à demander par la personne). Avant ouverture publique : prévenir refuges.info.

## Bulletin d'avalanche (fait le 1er/12)
Onglet « Météo », section « Bulletin d'avalanche », à la demande. Relais `/api/avalanche/ch` (dix minutes de cache, une minute après un échec), zone cherchée sur l'appareil (le point ne part pas). Degré sans couleur d'échelle. Expiré, hors zone, zone sans bulletin ou panne : aucun degré, lien officiel. Les parcours simulent le relais, jamais le SLF. Premier lot qui exige un serveur Next.js. Détail et conditions : `sources-et-licences.md`.

**Avant (1er/12) : les onglets importants en haut du site** (vérifiés : `npm run check`, 356 tests unitaires, 123 parcours en local et avec `CI=1`) (demande du 30/11 : « fait en sorte d'avoir les onglets important en haut genre meteo market place etc et continu la base du prompt dans un nouvel onglet et ferme les autres inutiles »), après le premier lot météo. **Puis**, mots pour mots le 1er/12 : « continue sans que je te demande » et « mais continu le prompt de base » : enchaîner les lots dans l'ordre de `reste-a-faire.md` sans attendre de relance (envoi, déploiement, achat et autres actions sensibles restent soumis à accord).

**Décision Open-Meteo (30/11/2026), à ne pas redemander** : « Oui, gratuit privé », en réponse à « Open-Meteo : gratuit tant que le prototype reste privé ? ». Sens annoncé : offre gratuite pour le prototype privé, sans publicité ni abonnement, puis offre payante avant toute ouverture publique. Cela n’autorise ni déploiement, ni achat, ni envoi sur GitHub.

À lire en premier par la session suivante, avec `docs/reste-a-faire.md`. Cahier des charges complet : « ALPISAFE, prompt maître », copie locale hors dépôt `../ALPISAFE-prompt-maitre.md`.

30/11/2026 : « continue dans l’ordre alors », après la liste des manques par rapport au prompt maître. Points 1.1 à 1.8 faits (voir ci-dessous). Le point 1.9 (fiches topo) reste bloqué faute de source autorisée. Code couleur : **B validé et appliqué**.

**Envoi sur GitHub : c’est la personne qui clique « Push origin »** (contrôle de GitHub Desktop refusé le 30/11, elle a choisi de pousser elle-même). Vérifier avec `git status -sb`. Un nouvel envoi annule la CI en cours : attendre sa fin.

Une autre session travaille parfois dans ce dossier (commit `ecf82f8`, préparation Vercel, `docs/deploiement.md`) et peut laisser un serveur de développement sur le port 3123 : ne pas l’arrêter ; vérifier alors sur le build (`alpisafe-prod`, port 3201, dans `.claude/launch.json` du dossier parent).

30/11/2026 (après-midi) : demande mot pour mot « continu la prepa de sorties, et le plan integre le direct a la page je veux pas un plan encadré ». Fait : carte à même la page et préparation de sortie (voir ci-dessous). Défilement doux de l’accueil **validé** (« Oui, parfait ») : ne pas le retoucher sans demande. Les retours sur l’aspect restent attendus : ne pas le changer sans demande.

## Onglets du haut et Marketplace (faits le 1er/12)
- En-tête : Carte, Préparer une sortie (« Préparer » sur petit écran), Météo, Marketplace ; « Sources » et « Sécurité » en retrait à droite. Sous 768 px, les quatre onglets passent sur une seconde ligne (`--header-h` : 5,75 rem). Entrées dans `src/domain/nav.ts` ; un onglet n'est proposé que s'il mène à quelque chose.
- Adresse du panneau : `/fr/carte?onglet=sortie|couches|lieux|meteo` (`domain/map/panel-tab.ts`, `PanelUrl`), « Trace » sans paramètre. L'adresse suit le panneau (`replaceState`), la trace reste en passant d'un onglet à l'autre.
- `/fr/marketplace` : page « pas encore ouverte » et ce qui est prévu (§10), sans annonce ni formulaire, `noindex`, hors sitemap. La carte « Acheter ou vendre » de l'accueil n'a pas été touchée.
- Sur téléphone, la clé des pentes prend la place du rappel « Fond affiché » ; panneau en grand : bande de carte de 4,4 rem sous l'en-tête.

## Demandes de la personne (à respecter)
- Parler français. Ton « partenaires de cordée » (`docs/tone-of-voice.md`).
- Enregistrer sur GitHub au fil de l'eau : dépôt **privé** `ALPISAFE`, branche `main`, push après chaque lot, **jamais** de force push, ni PR ni déploiement sans accord.
- Passer à une nouvelle session vers **400 k** de contexte (« change de discussions a 400k contexte », 1er/12 ; remplace 500 k) : mettre ce fichier à jour, committer, démarrer une session neuve ; l’envoi sur GitHub reste son clic.
- Valider les décisions visuelles par jalon, 1 à 3 questions ciblées, sans bloquer.

## Accueil de nuit (fait le 29/11/2026)
Deux demandes successives de la personne : un accueil 3D avec chaîne interactive et fil rouge au défilement, puis (mot pour mot) « met tout ca en noir et amime tout avec du motion design interactif de lettre de la souris, fait avancer le poiunt rouge glow au fur et a mesure de la descente de la molette, le trait dois etre lumineux et plus fin, tout dois etre sur fond noir et dans un 3d ultra buen fait et pro ».

En place sur `/fr` (détail : `design-system.md`, conception : `superpowers/specs/2026-11-29-accueil-3d-design.md`) : fond noir, relief des Écrins en 3D plein écran, fil fin lumineux dont le point avance à la molette de la Barre des Écrins à la Meije, caméra qui se pose à chaque étape, titres animés sous la souris, cartes inclinées, rotation à la souris, au doigt et au clavier. Replis : sans JavaScript, sans WebGL, « réduire les animations ».

Trace (30/11, demande mot pour mot : « met les trace encire plus realiste sur le relief et fait en sorte que ca suive exactementn le relief ») : cheminement au moindre coût (`src/domain/home/trail.ts`), cuit par `node scripts/make-trace.mjs` (à relancer si les points de passage ou les coûts changent, un test le vérifie), posé à 14 m de la surface triangulée. **Illustratif, pas un itinéraire** : réaliste, il peut être pris pour un vrai chemin, garder la mention.

Défilement (30/11, « quand on descend ca soit pas desagreable a l'oeil, plus smooth ») : caméra sur un trajet moyenné (`cameraTrack`), ressort amorti (`glide`, réglage `rate`, 4), vues calmes à 13 km. Adouci une seconde fois à sa demande (« Encore plus doux ») : apparitions des textes dans `accueil.css` (`.revele`, `.kinetic`).

Code : `src/components/home/` (contrôleur, scène, mouvement), `src/domain/home/` (parcours, caméra, relief, tracé, lettres), `src/app/[lang]/accueil.css`, relief cuit par `scripts/make-relief.mjs`. Réglages faciles : vues dans `journey.ts` (`HOME_JOURNEY`), éclat dans `mountain-scene.ts` (`UnrealBloomPass`, `THREAD`), exagération et hauteur du fil dans `route.ts` (`EXAGGERATION`, `THREAD_LIFT`), trace dans `trail.ts` (`TRAIL_WAYPOINTS`, `GRADE`, `TURN`), force des lettres dans `motion.ts` (`RADIUS`) et `accueil.css` (`.lettre`).

Pièges rencontrés : dans les shaders, jamais de `pow()` sur un nombre qui peut être négatif (écran noir sur puce Apple ; le test « sur la puce graphique d'un Mac » le vérifie, il ne tourne que sur macOS). La CI n’a pas de carte graphique : la 3D complète saturait la machine, le rendu s’y allège (`quality.ts`). Un décor qui déborde élargit la page sur téléphone (`overflow-x: clip` et test mobile).

## Carte et préparation de sortie (faites le 30/11)
Conception : `superpowers/specs/2026-11-30-carte-a-meme-la-page-et-preparation-design.md`.
- Carte : toute la fenêtre, en-tête et panneau posés sur un voile (`--veil`, `--fade` dans `globals.css`, voir `design-system.md`) ; cadrage sur la partie dégagée (`src/domain/map/frame.ts`).
- Onglet « Sortie » : horaire estimé (DIN 33466, `schedule.ts`), points de passage (`checkpoints.ts`), plan B (`turnaround.ts`, des alertes seulement), variante (`compare.ts`, trait mixte), cotation saisie (`rating.ts`, sans couleur), sortie enregistrée en IndexedDB sur demande (`saved.ts`, `src/lib/outing-store.ts`). Interface : `src/components/outing`, état dans `useOuting`.
- Textes de l’accueil et de la page Sécurité ajustés pour dire ce qui existe (le défilement n’a pas été touché).

## Recherche, détails et export (faits le 30/11 en fin de journée)
- Onglet « Lieux » (ex « Massifs ») : géocodage IGN pour les départements alpins français, Photon (OpenStreetMap, komoot) pour tout l’arc. Envoi au lancement seulement. Code : `src/domain/search`, `src/lib/place-search.ts`, `PlacesPanel`, `usePlaceSearch`. Conception : `superpowers/specs/2026-11-30-recherche-de-lieux-design.md`.
- « Ta sortie » : activité (sortie de la section Cotation), date, nombre de jours, prénoms. Plus d’un jour : aucune heure de passage.
- « Emporter la sortie » : GPX (trace, repères, points ajoutés) et fiche HTML autonome (`export-gpx.ts`, `sheet.ts`, `src/lib/files.ts`).

## Tracé à la main (fait le 30/11 au soir)
`src/domain/outing/draw.ts`, `DrawPanel`, couche `gpx-draft`. Lignes droites, sans altitude. Détail dans la conception de la préparation.

## Cotations, comparaison et couches (points 1.6 à 1.8, faits le 30/11 au soir)
- Cotations : `src/domain/outing/scales.ts` (CAS, FFME, FFRandonnée, chacun lu dans le document de l’éditeur ; registre dans `sources-et-licences.md`). Référentiel choisi, degré recopié et expliqué, « à vérifier » sinon. Code couleur B (bleu ardoise) appliqué : tokens `grades`, `GradeGauges`, places calculées dans `scales.ts` (`codes-couleur.md`).
- Comparaison : `compare.ts`, trois groupes, statut et raison par valeur, cotation par trace (`RatingFields`), aucun classement. Seuil « information ancienne » à 5 ans, **provisoire**. Pente le long de la trace : `domain/track/slope.ts`.
- Couches : points d’eau, abris, crêtes et arêtes, gares et arrêts (éteintes par défaut), stations de remontées avec les remontées. Pentes : voir ci-dessous.

## Couche des pentes (faite le 30/11 au soir)
« Pentes de plus de 30° (IGN) » dans l’onglet « Couches », éteinte par défaut, sur les deux fonds, dès le zoom 10,5, France seulement. Clé écrite sur la carte, légende et limites dans l’onglet, messages hors de France, en vue large et en cas d’images en échec (à part de la santé du fond IGN). Code et constats : `etude-pentes-orientations.md`, `sources-et-licences.md`. **Licence** : aucune fiche propre à la couche ; usage fondé sur la clause des CGU (Licence Ouverte par défaut), à faire confirmer par l’IGN avant ouverture publique.
Pièges : les tuiles en 404 sont silencieuses dans MapLibre (il montre la tuile parente) ; la mention des sources doit rester courte, sinon elle recouvre l’échelle sur téléphone ; la simulation des tests porte maintenant la mention OpenFreeMap à sa longueur réelle ; changer la hauteur du panneau pendant un vol de la carte l’arrête en route.

## Météo d'un point (faite dans la nuit du 30/11 au 1er/12)
Onglet « Météo » : toucher la carte (ou « Prendre le centre de la carte »), puis « Demander la prévision ». Rien ne part avant ce bouton ; l'écran dit que les coordonnées partent chez Open-Meteo. Tableau heure par heure sur 7 jours (temps, nuages, température, isotherme 0 °C, vent, rafales, précipitations, neige), altitude retenue, période, heure de la demande, heures de calcul des quatre modèles ICON, attribution CC BY 4.0. Prévision signalée après 3 h ; panne et quota dits ; « n. f. » pour une valeur non fournie. Rien n'est gardé après la page. Variable `NEXT_PUBLIC_OPEN_METEO_URL`, « off » retire l'onglet.
Code : `src/domain/weather/forecast.ts`, `src/lib/weather.ts`, `useWeather`, `WeatherPanel`. Lectures à la source : `sources-et-licences.md`.
Pièges : Open-Meteo est passé aux grilles ICON natives le 30/11, les fiches `meta.json` des anciens noms sont figées ; Next.js garde une alerte vide (`next-route-announcer`), limiter `getByRole("alert")` au panneau.
**Météo aux heures de passage faite (2/12)** : dans la prévision du point choisi (onglet Météo et étape Conditions), un tableau « Aux heures de passage » lit, pour chaque point de passage, l'heure de prévision la plus proche (à 30 min près) du passage estimé ; une seule prévision, celle du point choisi, dite comme telle (`src/domain/weather/passage.ts`, `src/domain/outing/passage-input.ts`). Sans date, sans heure de départ valable ou sur plusieurs jours : une phrase, aucune heure. Fuseau : celui du point. Pas fait : prévision propre à chaque point de passage (choix : un seul envoi de coordonnées), cartes animées, radar, comparaison de modèles, visibilité (retirée par le fournisseur), limite pluie/neige, vent en altitude.

## Couleurs et mouvement (fait le 2/12)
Palette « Crépuscule » (choix C de la personne) dans `src/design/tokens.ts` (identifiant `releve`), mouvement en fin de `globals.css`. Détails et limites : `docs/design-system.md`. Piège : un fondu sur un message d'alerte fait échouer le contrôle de contraste d'axe (mesuré en pleine animation) ; ne pas animer l'opacité des `.notice`. Ne pas mettre `reducedMotion: "reduce"` par défaut dans la config e2e : les parcours de l'accueil en dépendent.

## Étapes par jour (fait le 2/12)
Quand « Nombre de jours » dépasse 1, l'étape Itinéraire propose « Étapes par jour » : on coche, parmi les points de passage, où l'on dort (au plus jours moins un). La trace est coupée à ces points ; chaque journée a sa distance, sa montée et sa durée estimée (cumuls de la feuille de route, pauses au prorata, rien deviné sans altitude : « non estimée »). Si le nombre d'étapes ne correspond pas aux jours notés, le texte le dit sans corriger. Même tableau dans la fiche. Les nuits sont enregistrées avec la sortie (`nights`) ; un point retiré retire sa nuit. Code : `src/domain/outing/stages.ts`, `StagesSection`. Pas fait : heure de départ propre à chaque jour, hébergement par nuit (les refuges notés restent à part), horaires des passages sur plusieurs jours (toujours des durées cumulées), repos et dénivelé de la veille non comptés.

## Plan principal et plan B (fait le 30/11 au soir)
« En faire le plan principal » (`src/domain/outing/swap.ts`) : chaque trace garde ses points de passage et son demi-tour.

## État
1er/12, 00 h 40 : CI n°14 (`4d5d952`, couche des pentes) vue **verte** (11 min 21 s). La personne a poussé jusqu'à `3079034` à 00 h 50 : CI n°16 vue **verte** (16 min 35 s). 2/12 : la personne a poussé jusqu’à `7ba7600` (refuges, webcams et checklist inclus) ; CI n°19 (`7ba7600`) vue **verte** (19 min 4 s) sur le site GitHub ; les n°17 et n°18 avaient été annulées par les envois suivants. Le terminal ne peut pas lire `origin` (pas d’identifiants) : `git status -sb` peut paraître en retard.
Vérifié sur le lot météo : `npm run check` (350 tests unitaires) et 105 parcours Playwright en local, aussi avec `CI=1`. Vu sur le build (port 3201) avec le vrai service : prévision réelle sur ordinateur, rien d’envoyé avant le bouton (une demande de prévision et quatre `meta.json`), format téléphone en thème sombre sans débordement, pages Sources et Sécurité, aucune erreur en console.
Vérifié le 30/11/2026 sur le lot des pentes : vu sur le build dans le navigateur intégré, avec les vraies tuiles : Topo Alpes et Plan IGN, 2D et 3D avec une trace, clair et sombre, hors de France, format téléphone.
Pas vérifié : appareils physiques, Safari et Firefox, partage natif sur un vrai appareil (simulé dans un parcours), impression de la fiche, Lighthouse.
Pièges rencontrés plus tôt : « Aucune sortie enregistrée sur cet appareil » contient la phrase de confirmation (attendre le rôle `status` avant de recharger) ; un marqueur MapLibre en `pointer-events: none` passe pour recouvert dans les tests ; relancer l’aperçu après un `npm run build` ou des parcours (le serveur ne suit plus les fichiers) ; sur la CI, `synthesizeScrollGesture` se réduit à un appui (balayage envoyé pas à pas) ; attendre que la caméra soit posée avant d’appuyer sur la carte dans un test ; un élément `sr-only` dans une zone qui défile exige `position: relative` sur elle ; viser une liste par son rôle `combobox` quand un groupe porte un nom voisin ; les fixtures GPX ont des points très espacés, donc des valeurs « à vérifier ».

## En attente de la personne
0. Recherche : nom d’onglet « Lieux » et forme du repère à valider. Photon public (usage raisonnable, sans garantie) gardé pour le prototype : héberger une instance avant l’ouverture publique ?
1. « Le plan » : compris comme la carte de `/fr/carte`. À confirmer, ainsi que l’aspect du voile.
2. Sortie enregistrée dans le navigateur seulement, sur demande : à confirmer (l’export GPX et la fiche existent maintenant).
3. Code couleur des cotations : B validé le 30/11, appliqué ; FFRandonnée avec le même code.
3 bis. Seuil « information ancienne » de 5 ans : le garder ?
3 quater. Carte des pentes : faire confirmer sa licence par l’IGN avant l’ouverture publique (rien d’écrit propre à la couche).
3 quinquies. Bulletins hors de Suisse : licence d’avalanche.report non trouvée, Météo-France et autres à vérifier (peut demander de leur écrire).
3 ter. Licences de réutilisation des échelles (CAS, FFME, FFRandonnée) : rien d’écrit dans les documents, à demander avant l’ouverture publique.
4. Retours encore ouverts sur l’accueil : trace sur le relief, intensité des animations, aspect du relief, éclat du fil, noir sur les autres pages.
5. Direction visuelle réglée : **A, « Relevé »** (ne pas reposer la question).
6. GitHub : dépôt privé `arthusleroy76/ALPISAFE`. Le terminal n’a pas d’identifiants : pousser avec GitHub Desktop (« Fetch origin » puis « Push origin », vérifier avec `git status -sb`). Jamais de force push, ni PR ni déploiement sans accord. Résultat de la CI : onglet Actions du site.

## Ensuite
Ordre et détail : `reste-a-faire.md`. Dettes : analyse GPX dans un worker, altitude manquante complétée par le modèle (étiquetée), en-tête CSP (inclure `data.geopf.fr` et `photon.komoot.io`), budget de performance, textes légaux, découpage par jour d’une sortie de plusieurs jours, sur petit téléphone le départ d’une trace cadrée peut passer sous l’échelle et les sources de la carte.

## Environnement
- Dépôt : `ALPISAFE/ALPISAFE`. Node 26.13.1 (`/usr/local/bin/node`, installé par la personne ; copie identique dans `~/.local/node`). `gh` : `~/.local/bin/gh`.
- Port 3000 occupé par un autre projet : aperçu `alpisafe-dev` sur 3123 (`.claude/launch.json`, aussi copié dans le dossier parent), parcours sur 3200.
- Connexion probablement mobile (partage d'iPhone) : éviter les gros téléchargements inutiles.
- Next.js 16 a ses propres règles (voir `AGENTS.md` et `node_modules/next/dist/docs/`) ; MapLibre 6 est en ES modules (`setWorkerUrl`).
- Dans un onglet en arrière-plan, la carte reste « loading » tant qu'aucune image n'est demandée : normal.
