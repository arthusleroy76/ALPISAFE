# Plan de tests par profil (22/12/2026)

Construit sur les personas de `analyse-questionnaire-2026-12.md` (section 3) et l'inventaire des parcours existants dans `tests/e2e/` (lu le 22/12/2026) et `playwright.config.ts` (projets `ordinateur`, `mobile`, `sans-camptocamp`). **Aucune information personnelle d'un volontaire ne figure dans ce document ni ailleurs dans le dépôt.**

## Ce que savent les projets Playwright existants

- `ordinateur` : Chrome bureau, 1280×800, WebGL activé, toutes les specs sauf `*.mobile.spec.ts` et `sans-camptocamp.spec.ts`.
- `mobile` : Pixel 7 (émulation), seulement `mobile.spec.ts`.
- `sans-camptocamp` : Chrome bureau, instance du site démarrée sans la variable camptocamp, seulement `sans-camptocamp.spec.ts` et les specs `*-sans-camptocamp.spec.ts`.
- **Aucun projet ne simule un réseau lent** (pas de limitation de bande passante trouvée dans les specs). Seul `hors-ligne.spec.ts` simule une coupure complète (`context.setOffline(true)`). Le réseau faible reste donc un test **manuel** dans tous les profils ci-dessous.

## P1 — L'encadrant de club, skieur-alpiniste confirmé

Besoins : synthèse sourcée, alertes, refuges, hors ligne, fiche pour le groupe (`analyse-questionnaire-2026-12.md`, 3.1).

| Scénario | Étapes | Résultat attendu | Appareil |
|---|---|---|---|
| Lire la synthèse de sortie en moins de 2 minutes | Ouvrir une sortie préparée avec un tracé ; lire météo, BERA, neige, refuges, webcams sans changer d'onglet | Chaque bloc affiche sa source et sa date ; aucune donnée sans l'un des deux ; un bloc « à vérifier par toi » liste ce qui reste incertain | Ordinateur et mobile |
| Partager la fiche au groupe | Préparer une sortie, générer la fiche ou le lien de lecture | Un participant sans compte peut ouvrir la sortie sur son téléphone | Mobile (lien de lecture : lot 11, `tests/e2e/programme.spec.ts` et `programme-mobile.spec.ts`) |
| Garder la sortie hors ligne | Ouvrir une sortie gardée, couper le réseau (mode avion), relire la sortie | La sortie s'ouvre avec sa date de mise à jour visible | Mobile, réseau coupé |

Carnet (lot 15) : dire une sortie passée « faite », noter ce qu'on retient, repartir de cette sortie, puis télécharger une copie et la reprendre. Automatisé : `tests/e2e/carnet.spec.ts` et `carnet-mobile.spec.ts`. Manuel : le fichier de copie sur un vrai iPhone et un vrai Android (où il se range, s'il se reprend).

Couverture e2e existante : `tests/e2e/synthese.spec.ts` (synthèse de sortie), `tests/e2e/hors-ligne.spec.ts` (coupure complète), `tests/e2e/refuges.spec.ts` et `tests/e2e/outil-refuges.spec.ts` (bloc refuges), `tests/e2e/avalanche.spec.ts` et `tests/e2e/avalanche-fr.spec.ts` (BERA), `tests/e2e/webcams.spec.ts` (bloc webcams).
Reste manuel : ouvrir un vrai lien de programme depuis WhatsApp, Messages et un SMS (iPhone et Android), puis le relire sans réseau ; la lecture en moins de 2 minutes (critère de temps humain, non automatisable) ; l'usage réel sur un téléphone en sortie, écran plein soleil.

## P2 — L'expert autonome multi-activités

Besoins : données brutes, comparaison de modèles météo, synthèse sans simplification (`analyse-questionnaire-2026-12.md`, 3.1).

| Scénario | Étapes | Résultat attendu | Appareil |
|---|---|---|---|
| Comparer les modèles météo à un point haut | Ouvrir la météo par étages d'altitude d'un tracé, cliquer la comparaison de modèles | Les 4 modèles (DWD, Météo-France, MétéoSuisse, ECMWF) s'affichent avec leur heure de calcul ; une valeur absente d'un modèle est dite absente, jamais devinée | Ordinateur |
| Lire la neige mesurée séparée de la neige modélisée | Ouvrir le bloc neige d'un point suisse proche d'une station SLF | « Mesure » (station, date) et « modèle » (maille, date) ne sont jamais mélangés | Ordinateur et mobile |
| Filtrer les itinéraires par cotation exacte | Filtrer une liste d'itinéraires par une cotation précise | Seuls les itinéraires portant cette cotation dans la source apparaissent ; aucune cotation déduite | Ordinateur |

Couverture e2e existante : `tests/e2e/meteo-etages.spec.ts` (étages d'altitude et comparaison de modèles), `tests/e2e/meteo.spec.ts` et `tests/e2e/outil-meteo.spec.ts` (bloc météo), `tests/e2e/itineraires.spec.ts` (filtres).
Reste manuel : jugement sur la lisibilité des écarts entre modèles pour un pratiquant exigeant ; aucun test automatisé ne vérifie qu'« aucune donnée n'est simplifiée abusivement », seulement la présence des champs.

## P3 — L'intermédiaire qui progresse

Besoins : recherche par niveau, checklist, explications (`analyse-questionnaire-2026-12.md`, 3.1).

| Scénario | Étapes | Résultat attendu | Appareil |
|---|---|---|---|
| Choisir un itinéraire de son niveau | Rechercher un lieu, filtrer par activité et cotation | Résultats cohérents avec le filtre ; itinéraires sans valeur de cotation affichés à part, jamais classés « facile » par défaut | Ordinateur et mobile |
| Préparer le sac avec la checklist | Ouvrir la checklist d'une activité et d'une saison, cocher les éléments | La liste correspond à l'activité choisie ; l'état cochée est gardé en rouvrant la sortie | Ordinateur et mobile |
| Comprendre une donnée avant de l'utiliser | Survoler ou ouvrir le détail d'une cotation ou d'un bulletin | Une explication ou un lien vers la source apparaît, jamais un verdict de risque | Ordinateur |

Couverture e2e existante : `tests/e2e/lieux.spec.ts` (recherche de lieux), `tests/e2e/itineraires.spec.ts` (filtres), `tests/e2e/checklist.spec.ts` et `tests/e2e/outil-sac.spec.ts` / `tests/e2e/pack.spec.ts` (checklist et sac).
Reste manuel : la compréhension réelle (« l'outil l'aide à comprendre, pas seulement à lire des chiffres ») ne se mesure qu'en observant un vrai testeur, pas par un test automatisé.

## P4 — Le pratiquant hors neige (grimpeurs, canyonistes, randonneurs, traileurs)

Besoins : météo (orages), accès et restrictions, débit des cours d'eau, horaires (`analyse-questionnaire-2026-12.md`, 3.1).

| Scénario | Étapes | Résultat attendu | Appareil |
|---|---|---|---|
| Lire l'horaire et le dénivelé d'un itinéraire sans ski | Ouvrir un itinéraire de randonnée ou de grimpe, lire l'horaire estimé | Horaire affiché avec sa méthode de calcul | Ordinateur et mobile |
| Vérifier une fermeture de site (quand la fonctionnalité existe) | Ouvrir la fiche d'un site d'escalade | Fermeture affichée avec sa source et sa date, ou « aucune info de fermeture connue » | Ordinateur (lot 18, restrictions d'accès, non livré au 22/12/2026) |

Couverture e2e existante : `tests/e2e/etapes.spec.ts` (horaire et points de passage), `tests/e2e/itineraires.spec.ts`.
Reste manuel : tout le bloc restrictions d'accès et conditions hors neige (lots 18 et 20) n'existe pas encore : aucun test, automatisé ou manuel, n'est possible avant leur livraison.

## P5 — Le pratiquant solo

Besoins : partage avec un proche, recherche de partenaires, hors ligne (`analyse-questionnaire-2026-12.md`, 3.1).

| Scénario | Étapes | Résultat attendu | Appareil |
|---|---|---|---|
| Partager sa position en direct | Démarrer un partage, ouvrir le lien depuis un autre appareil | La position apparaît avec sa date ; le partage est révocable et expire | Deux appareils réels, l'un mobile |
| Accéder à sa sortie sans réseau | Enregistrer une sortie, couper le réseau, la rouvrir | La sortie s'ouvre avec la date de ses données | Mobile, réseau coupé |

Couverture e2e existante : `tests/e2e/partage.spec.ts` et `tests/e2e/partage-sans-camptocamp.spec.ts` (partage en direct, contre une instance Supabase factice ou absente de camptocamp), `tests/e2e/hors-ligne.spec.ts`.
Reste manuel : essai sur deux vrais téléphones avec écran verrouillé (demandé explicitement par `suivi-questionnaire.md`, lot 14, « essai sur vrais appareils, écran verrouillé ») ; le partage reste éteint en ligne tant que les comptes ne sont pas ouverts, donc aucun essai réel n'est possible avant cette décision.

## Profil hypothétique — Le débutant (aucun dans l'échantillon, à recruter en bêta)

`analyse-questionnaire-2026-12.md` (3.2) : besoins supposés, non mesurés — explications, listes de matériel, itinéraires faciles, prudence renforcée. **À ne pas concevoir pour lui avant de l'avoir recruté et observé.**

| Scénario (à valider en bêta, pas encore un besoin mesuré) | Étapes | Résultat attendu | Appareil |
|---|---|---|---|
| Comprendre un premier itinéraire sans vocabulaire technique | Ouvrir un itinéraire coté facile, lire la fiche | Le débutant dit ce qu'il a compris sans aide, et ce qu'il a cru à tort | Mobile |
| Repérer un avertissement de prudence | Lire la synthèse d'une sortie à conditions limites | Le débutant ne confond pas une donnée sourcée avec un feu vert | Ordinateur et mobile |

Couverture e2e existante : aucune, faute de fonctionnalité dédiée aux débutants. Entièrement manuel, et seulement une fois ce profil recruté.

## Ce que montrent les tests déjà verts mais non liés à un profil précis

- `tests/e2e/comptes.spec.ts`, `tests/e2e/comptes-sans-camptocamp.spec.ts`, `tests/e2e/sorties-compte.spec.ts`, `tests/e2e/sorties-compte-sans-camptocamp.spec.ts` : création de compte et sorties liées au compte, utiles aux lots 11, 14, 15, 19 (tous les profils une fois les comptes ouverts).
- `tests/e2e/performance.spec.ts` : budget de poids des pages, seul filet contre une dégradation sur réseau lent (ne simule pas le réseau lent lui-même).
- `tests/e2e/mobile.spec.ts`, `tests/e2e/accueil-mobile.spec.ts` : parcours mobile général, hors profil précis.
- `tests/e2e/mentions-legales.spec.ts`, `tests/e2e/securite-entetes.spec.ts`, `tests/e2e/pages.spec.ts`, `tests/e2e/pages-texte.spec.ts`, `tests/e2e/navigation.spec.ts` : parcours transverses.
- `tests/e2e/pentes.spec.ts`, `tests/e2e/pentes-calculees.spec.ts`, `tests/e2e/orientations.spec.ts`, `tests/e2e/domaines-skiables.spec.ts`, `tests/e2e/glacier.spec.ts`, `tests/e2e/glaciers-suisses.spec.ts`, `tests/e2e/contours-glaciers-suisse.spec.ts` : couches cartographiques, pertinentes surtout pour P1 et P2 (zones à risque, lot 12, non livré).

## Protocole de test avec les 25 volontaires de la bêta

Les missions à donner aux volontaires sont sur la page `/fr/essai` (lot 46) ; l'invitation et l'ouverture de l'accès, dans `essai-volontaires.md`.

**Rappel** : aucune adresse, aucun nom, aucune donnée personnelle d'un volontaire ne doit entrer dans ce dépôt. Le recrutement et l'envoi des invitations restent faits par la personne, hors du code (`demandes-en-attente.md`, section 1).

1. **Répartition indicative** (hypothèse, à ajuster au recrutement réel) : des 25 volontaires déjà identifiés (23 adresses valides, section 1.5 de l'analyse), viser une couverture des profils mesurés — encadrants (P1), experts (P2), intermédiaires (P3) — en priorité, puisque ce sont les profils dominants de l'échantillon (37 encadrants, 10 experts, 10 intermédiaires sur 51). Compléter si possible avec des profils hors neige (P4) et solo (P5), sous-représentés.
2. **Avant le test** : mentions légales et brouillons relus par un juriste (`demandes-en-attente.md`, 1.6) ; comptes sécurisés si la fonctionnalité testée en dépend (CAPTCHA, confirmation d'e-mail) ; consigner uniquement un identifiant de session anonyme (par exemple « T1 », « T2 »), jamais un nom ni une adresse.
3. **Pendant le test**, reprendre les scénarios du profil assigné au volontaire (tableaux ci-dessus), sur son propre appareil quand c'est pertinent (mobile réel pour P1, P4, P5).
4. **Questions ouvertes après chaque scénario** (reprises de `launch-plan.md`) : Où as-tu hésité ? Qu'as-tu cru que l'application affirmait ? Qu'as-tu voulu faire sans pouvoir ?
5. **Après le test** : remplir la grille de retours (ci-dessous) avec l'identifiant de session, jamais de donnée personnelle.

### Grille de retours (modèle, un fichier par session, identifiant anonyme seulement)

| Champ | Exemple de contenu |
|---|---|
| Identifiant de session | T1 |
| Profil assigné | P1 à P5, ou « débutant » |
| Appareil | mobile / ordinateur, modèle si pertinent, réseau (normal / faible / hors ligne) |
| Scénario testé | référence au tableau du profil |
| Résultat | réussi / partiel / échoué |
| Hésitation observée | description courte |
| Donnée mal comprise ou prise pour un verdict | description courte, à remonter en priorité (règle AlpiSafe : jamais de feu vert) |
| Action voulue mais impossible | description courte |
| Temps pris pour le scénario | en minutes, si chronométré |

### Critères de réussite du protocole de bêta

- Au moins 15 des 25 volontaires ont testé au moins un scénario de leur profil.
- Pour le scénario « synthèse de sortie » (P1) : au moins 8 testeurs sur 10 trouvent météo, BERA et refuge d'une sortie en moins de 2 minutes sans changer d'onglet (critère déjà fixé par la matrice, `analyse-questionnaire-2026-12.md`, section 7).
- Aucun retour ne signale avoir pris une donnée affichée pour un feu vert ou un verdict de sécurité ; tout retour de ce type est traité comme un bogue bloquant (`launch-plan.md`, étape 3).
- Le scénario hors ligne (P1, P5) réussit en mode avion réel sur au moins un appareil mobile physique par profil testé, pas seulement en simulation Playwright.
- Toute erreur de donnée de sécurité signalée et non corrigée sous 48 h entraîne la coupure de la fonction concernée (critère déjà fixé par `launch-plan.md`).

## Limites de ce plan

Les critères chiffrés de réussite (« 8 sur 10 », « 2 minutes ») viennent de la matrice de l'analyse, pas d'une mesure déjà faite : ils restent des cibles, à ajuster après les premiers retours réels. Aucun projet Playwright ne simule un réseau lent : ce point reste un test manuel tant qu'aucun outil de limitation de bande passante n'est ajouté à la configuration. Les scénarios des lots non livrés (11, 12, 18, 20 notamment) ne peuvent pas être testés avant leur développement.
