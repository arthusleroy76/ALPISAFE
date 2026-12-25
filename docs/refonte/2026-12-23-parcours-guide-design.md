# Parcours guidé de préparation (`/fr/preparer`, 23/12/2026)

Demande : § 24 du prompt maître, prioritaire sur le § 23 (configurateur de `/fr/carte`). Premier lot : un prototype dans le code, avec trois pages poussées (Lieu et date, Météo, Relire) et trois pages simples mais réelles (Conditions, Organisation, Repli). **À montrer à la personne avant de figer.**

Mis à jour le même jour : la personne a fait réécrire le § 24. Les six pages, la barre et les trois premières pages ne changent pas. Ce qui change est repris dans « Précisions du § 24 réécrit », plus bas, et dans les parties concernées.

## Le questionnaire utilisé

La personne a choisi le 23/12/2026 l'enquête « Améliorer la préparation des sorties en montagne » (pratiquants) : 53 réponses ce jour-là, contre 51 dans `docs/analyse-questionnaire-2026-12.md`. Seuls les totaux et les thèmes sont repris ici ; aucun nom, aucune adresse. **Aucune réponse de guide n'est utilisée** : l'ordre des étapes est une hypothèse tirée des réponses de pratiquants, dont 38 encadrent en club.

| Étape | Décision à prendre | Ce qui la justifie | Ce qui peut attendre |
|---|---|---|---|
| 1. Lieu et date | Un secteur, un sommet, un itinéraire ou un GPX, et si possible une date | Horaires et dénivelé 47/53 ; accès fermé ou secteur sans retour récent : on change de lieu | La date, le tracé |
| 2. Météo | Garder la date, la changer, ou noter ce qu'il faut surveiller | Météo 52/53 ; fiabilité en altitude 23 ; plan B de dernière minute | Tout, tant que la date est loin |
| 3. Conditions | Garder l'itinéraire ou le revoir | Estimer les conditions 28 (première difficulté) ; BERA 46, neige 39, récits 37 | Les retours, tant qu'il n'y en a pas |
| 4. Organisation | Nuit en refuge ou non, avec qui, accès, départ | Refuges 28, accès 38 ; un refuge complet fait « tout reprendre à zéro » | Le groupe, l'heure |
| 5. Repli | Ce qui déclenche un repli, un report ou un renoncement | 41/53 ont déjà annulé, modifié ou reporté | Le choix du repli |
| 6. Relire | Ce qu'il reste à vérifier | « La synthèse de toutes » ; informations peu fiables, motif d'abandon pour 17 | Rien |

Deux écarts avec la base du § 24 : la date tient sur la première page (pas d'étape calendrier) ; le refuge passe en tête d'Organisation, car il fait bouger l'itinéraire.

Saisi, affiché, calculé ou noté : lieu, date, groupe, réservation et heure sont **saisis** ; prévision et bulletin sont **affichés depuis une source** ; états des étapes, âge d'une observation et portée de la prévision sont **calculés** ; ce qu'on surveille, accès, déclencheurs et repli restent des **notes libres**.

## Adresses

- `/fr/preparer` : page Lieu et date, nouvelle préparation, avec la liste « Reprendre » s'il y en a.
- `/fr/preparer/<etape>` : `meteo`, `conditions`, `organisation`, `repli`, `relire`. `lieu` renvoie à la première page.
- `?sortie=<id>` : la préparation ouverte. Identifiant inconnu : « Cette préparation n'est pas sur cet appareil. » et un lien pour en commencer une.
- « Préparer une sortie » dans l'en-tête mène ici. `/fr/carte` et ses adresses ne changent pas : c'est l'atelier du tracé.

## Données

Une seule liste de sorties, dans IndexedDB (`outing-store.ts`). `SAVED_VERSION` reste 1 : une ancienne page encore ouverte ignore un brouillon sans trace au lieu de l'effacer.

- `SavedOuting.main` devient `… | null` : `null` pour un brouillon sans tracé.
- `SavedOuting.prep: Prep | null` : ce que le parcours ajoute. `null` pour une sortie d'avant ; elle s'ouvre dans le parcours avec le départ de sa trace comme lieu.
- Une sortie sans trace **et** sans lieu lisible est refusée, comme aujourd'hui une sortie sans trace.
- `/fr/carte` transporte `prep` sans y toucher : enregistrer depuis la carte ne perd rien du parcours.
- Le parcours transporte de même tout ce qu'il n'affiche pas (points de passage, variante, sac, checklist…).
- Réutilisés tels quels : `details.date`, `details.participants`, `details.area`, `timing.start`, `planB.note`, `planB.limit`, `title`.

```ts
type PrepStepId = "lieu" | "meteo" | "conditions" | "organisation" | "repli" | "relire";
type PrepPlace = { kind: "massif" | "lieu" | "itineraire" | "gpx" | "carte"; name: string; where: string; lat: number; lng: number; zoom: number; source: "alpisafe" | "ign" | "osm" | "c2c" | "gpx" | "carte"; url: string | null };
/** Ce qui valait quand l'étape a été remplie : le lieu, et la date ou la période. */
type Basis = { place: string; placeName: string; when: string };
/** Copie de la journée lue : jamais montrée comme actuelle, jamais montrée pour un autre lieu ou une autre date. */
type WeatherCopy = { runAt: number | null; elevation: number | null; timezone: string; slots: SlotCopy[] };
type TerrainNote = { id: string; kind: "terrain" | "perso"; text: string; observedOn: string; area: string; source: string; addedOn: string };
type Prep = {
  place: PrepPlace | null;
  period: { from: string; to: string } | null;        // jamais en même temps que details.date
  step: PrepStepId;                                   // dernière page ouverte, pour reprendre
  visited: PrepStepId[];
  later: PrepStepId[];                                // « Compléter plus tard »
  weather: { read: { askedAt: number; day: string; copy: WeatherCopy | null } | null; note: string };
  terrain: TerrainNote[];
  access: string;
  night: { planned: boolean; hut: string; booking: "a-faire" | "demandee" | "confirmee" | "complet"; bookedFor: string; bookedHut: string };
  triggers: string;
  basis: Partial<Record<PrepStepId, Basis>>;
  checked: Partial<Record<PrepStepId, number>>;       // « Vérifié par toi », heure du geste
  checkedFor: Partial<Record<PrepStepId, string>>;    // empreinte de ce qui était écrit alors : la coche ne vaut que pour ça
};
```

La journée lue est gardée en copie compacte (quatre créneaux, altitude du modèle, heure du calcul) pour pouvoir relire sans réseau. Elle s'affiche toujours avec « Copie de la prévision lue le 23 décembre à 14 h 05. » et un bouton « Relire la prévision ». Si le lieu ou la date changent, la copie n'est plus montrée : seule la raison « à revoir » reste.

L'état de la sortie existant (`status.ts` : en préparation, reportée, annulée) sert tel quel. Reporter vide la date, annuler garde tout ; la préparation reste modifiable dans les deux cas.

**Enregistrement.** Le brouillon naît au choix du lieu, puis s'enregistre tout seul à chaque changement (500 ms) et à chaque changement de page. La page dit où : « Gardée sur cet appareil à 14 h 05. » Un échec se dit en `role="alert"` et n'efface rien à l'écran. C'est un écart avec la règle d'avant (« seulement quand la personne le demande »), voulu par le § 24 : revenir en arrière ne perd rien. La suppression est au bas de Relire.

**Deux écrans, une sortie.** La carte et le parcours (ou deux onglets) écrivent la sortie entière, chacun depuis sa copie. Chaque écriture lit, fusionne et écrit dans la même transaction (`src/domain/outing/merge.ts`) : un champ que l'écran n'a pas changé vient de la version gardée, sinon le sien l'emporte, sans dialogue de conflit. Le tracé et ce qui désigne ses points viennent d'un même côté. Au retour sur la page, sans changement en attente, la version gardée remplace celle à l'écran. Une sortie supprimée ailleurs n'est pas réécrite, et la page le dit. Sur la carte, un tracé changé ailleurs n'est pas rechargé : un message demande de rouvrir la sortie.

## États d'une étape

Calculés par `prepStates(outing)`, jamais par un pourcentage.

| État | Mot affiché | Signe sur la barre |
|---|---|---|
| `jamais` | (aucun) | petit cercle fin |
| `ouverte` | À compléter | cercle vide |
| `plus-tard` | À compléter | cercle vide |
| `renseignee` | Renseignée | disque plein |
| `verifiee` | Vérifié par toi le 23/12 | disque plein barré d'une coche |
| `a-revoir` | À revoir | losange à trait orange |

Chaque état porte une phrase (`detail`), et `a-revoir` ses raisons (`reasons`). Visitée, renseignée et vérifiée sont trois états différents : « Renseignée » veut dire que la personne a écrit quelque chose ; « Vérifié par toi » qu'elle l'a cochée elle-même sur la page Relire, avec la date du geste. La coche existe pour Conditions, Organisation et Repli. Pas pour la météo : une prévision se relit. Elle tombe si le contenu de l'étape, le lieu ou la date changent. AlpiSafe ne coche jamais rien.

Passage à « À revoir » :

- **Lieu et date** : une trace jointe, puis un autre lieu. « Trace importée pour [ancien lieu]. Ton lieu est maintenant [nouveau lieu]. » Deux gestes : « Garder la trace » ou « Retirer la trace ». Elle n'est jamais retirée toute seule. `basis.lieu` retient le lieu de la trace.
- **Météo** : une prévision lue, puis un lieu ou une date différents. « Prévision lue pour le samedi 2 janvier. Ta date est maintenant le samedi 9 janvier. » Une prévision lue sans date, puis une date posée, est aussi à revoir. Il en va de même d'une lecture qui ne couvre pas la date choisie, par exemple changée pendant l'attente : la base porte le jour réellement lu.
- **Conditions** : des notes, puis un autre lieu, ou une date changée pour une autre (poser une première date ne suffit pas).
- **Organisation** : une réservation demandée ou confirmée pour une autre date, ou notée avant de fixer la date ; un accès ou un refuge notés pour un autre lieu.
- **Repli** : un texte écrit pour un autre lieu.

Un nom de refuge réécrit à la main, au-delà d'une ou deux lettres (sans compter casse, accents et espaces), remet la demande à « À faire » à la sortie du champ, et la page le dit.

Rien n'est effacé ni réécrit. Deux façons d'en sortir : relire la prévision (Météo), ou « C'est toujours valable » (les autres). Modifier une seule note ne vaut pas une relecture de l'ensemble.

## La barre, dans les trois cas demandés

1. **La météo est sautée.** Le point actif glisse vers Conditions. Météo garde un cercle vide et « À compléter ». L'étape reste ouverte à tout moment.
2. **La date est modifiée.** Le point revient sur Lieu et date. Météo jamais lue : toujours « À compléter », avec « Date fixée : tu peux lire la prévision ». Météo déjà lue : losange orange, « À revoir » et la raison. Même chose pour une réservation notée pour l'ancienne date.
3. **Le récapitulatif s'ouvre.** Le point va au bout. Les autres étapes gardent leur signe ; le trait ne se remplit pas et rien n'annonce une fin.

## Direction artistique

Carnet de préparation et carte topo contemporaine : Inter, une page = un bloc (voir la décision ci-dessous). Pas de photo, de dégradé ni de cartes empilées.

**Couleurs : nuances de gris**, demandées par la personne le 23/12/2026 à la place du chocolat et du bleu glacier. Le parcours n'écrit aucune couleur en dur : seulement les variables `--as-*`. Le gris le plus fort (`--as-cta`) va à l'action principale et à l'étape ouverte. Le violet `--as-trace` garde son sens : une trace réelle sur la carte, rien d'autre. L'orange `--as-warn` reste réservé à « À revoir » et aux alertes. Jamais de vert.

**Rien d'important derrière un geste** : une incertitude, une alerte, une limite, une date ou une source ne va ni dans le bouton « i » ni sous un pli.

### La barre de parcours

- Ordinateur : un trait fin irrégulier, comme un itinéraire sur une carte, en pointillés (code du site pour une route prévue). Six points, libellés courts dessous, mot d'état en petit. L'étape ouverte : disque à l'encre, plus grand que les autres, libellé en gras. Les actions sont à droite, derrière un trait vertical, en pilules ; la navigation n'a jamais de pilule.
- Téléphone : « 2 / 6 · Météo », tracé miniature et « Toutes les étapes », qui ouvre une feuille (`<dialog>`) avec les six étapes, leur état et leurs raisons. La barre est fixée en bas, au-dessus de `env(safe-area-inset-bottom)`. Les actions restent dans la page, à la fin du contenu. La barre s'efface quand le clavier est ouvert. À 360 px, aucun libellé n'est coupé : « Toutes les étapes » tient sur une ligne et le nom de l'étape a la place de « 4 / 6 · Organisation ».
- Mouvement : le point actif glisse en 600 ms (`--ease`). Mouvement réduit : il est déjà à sa place.

### 1. Lieu et date

- Titre : « Où veux-tu aller ? ». Phrase : « Un massif suffit pour commencer. La date et le tracé peuvent venir plus tard. »
- Composition : la carte occupe tout l'écran ; un bandeau étroit posé à gauche porte la recherche, puis la date.
- Avant de défiler : ordinateur, la carte entière, titre, recherche, massifs ; téléphone, titre, recherche, haut de la carte et la barre.
- Interaction principale : chercher ou toucher la carte. Un point touché se propose d'abord (« Prendre ce point »), il ne remplace rien sans accord.
- « Rechercher dans cette zone » apparaît après un déplacement de la carte, et cherche les itinéraires de la zone.
- Attribution camptocamp (23/12/2026) : chaque itinéraire camptocamp de la liste a un lien « Fiche camptocamp » et la liste porte son crédit ; une trace jointe nomme ses contributeurs (sans noms lus, renvoi à la page), avec le texte de la licence CC BY-SA et la page. Sur Relire, ce crédit accompagne les cotations ; une fiche non cotée y garde un bloc « Trace lue sur camptocamp » avec avertissement, date, page et crédit. Depuis le 24/12/2026, Relire a aussi un bloc « Trace lue sur OpenStreetMap » (attribution ODbL, date, page, licence) et un bloc « Itinéraire sans tracé » (nom, attribution, page, licence ; la date de la source n’est pas gardée sans trace, le bloc renvoie à la page).
- Liste de la zone : 12 itinéraires au plus, à parts égales entre camptocamp et OpenStreetMap (une place non remplie revient à l'autre source), triés par distance ; une ligne dit « 12 affichés sur N reçus ».
- Se déplie : « Importer un GPX », résultats de recherche.
- « Aucun tracé fourni » et « Tracé contributif, à vérifier » restent deux états distincts.
- Date, sous le lieu : « Une date », « Une période », « Pas encore décidé » (choix de départ).
- Vide : « Aucun lieu choisi. » Sans date : « Date pas encore fixée. Tu peux continuer et revenir à la météo plus tard. »
- Recherche en panne : l'alerte existante ; les massifs et la carte restent utilisables. Sans WebGL : la recherche et les massifs suffisent.
- Itinéraire sans tracé chez sa source : « Fiche sans tracé. La carte montre seulement son point. »

### 2. Météo

- Titre : « Quelle météo surveiller ? ». Phrase : « La prévision du lieu, de la nuit au soir, en quatre créneaux. »
- Trois niveaux : la journée en quatre créneaux, à lire d'abord ; « Heure par heure », à comparer ; « Comparer les modèles », à approfondir. L'écart entre modèles est une incertitude : tant qu'il n'est pas demandé, une ligne visible dit « Un seul assemblage de modèles lu. L'écart avec les autres n'est pas affiché. », avec le bouton à côté.
- Composition : pleine largeur. Une ligne de jours, puis la journée de gauche à droite : le profil de l'isotherme 0 °C au-dessus de quatre créneaux alignés (nuit 0 à 6 h, matin 6 à 12 h, après-midi 12 à 18 h, soir 18 à 24 h). Téléphone : les créneaux se suivent de haut en bas, avant le profil, pour qu'une première valeur se lise sans défiler à 375 px.
- Chaque créneau : phénomènes écrits, températures, rafale la plus forte et son heure, précipitations, isotherme. « non fournie » pour une valeur absente, et le nombre d'heures manquantes.
- Sous le titre de la journée, avant les valeurs : heure de la demande, source, licence, « Calcul de modèle, pas une mesure. » et, pour un massif, le point lu. Sous les créneaux, jamais plié : heure du calcul, point et altitude du modèle, et la limite complète. Pour un massif : « Point lu : centre approximatif du massif. Il ne vaut pas pour tout le secteur. »
- Se déplie : « Heure par heure ».
- Rien ne part avant « Lire la prévision ».
- Note : « Ce que je surveille ».
- Cinq états distincts : lecture en cours, service sans réponse, donnée non fournie, lecture ancienne, date ou zone non couverte.
- Vides et manques : pas de lieu ; pas de date (« Date pas encore fixée… ») ; date au-delà de 7 jours, avec le jour à partir duquel revenir ; date passée ; service en panne ou saturé ; prévision lue à revoir.

### 6. Relire la préparation

- Titre : « Relire la préparation ». Phrase : « Ce que tu as noté, ce qu'il reste à vérifier, et ce que personne n'a évalué. »
- Composition : une feuille de carnet, étroite et centrée, sans carte. En tête, le nom de la sortie en grand (modifiable), le lieu et la date. Puis trois parties, titre dans la marge et lignes à droite :
  1. « À vérifier », en premier, avec le nombre en grand ;
  2. « Pas évalué » ;
  3. « Renseigné ».
- Chaque ligne : l'étape, le fait, sa source et sa date, un lien (« Compléter », « Revoir », « Modifier »). Les lignes de Conditions, Organisation et Repli portent une case carrée, vide puis cochée : « Vérifié par toi le 23 décembre à 14 h 05. »
- Sans réseau, la même feuille s'ouvre depuis la page de repli (`/fr/hors-ligne`), y compris quand l'adresse demandée est celle du parcours. Lecture seule, avec la date de chaque donnée.
- « À vérifier » : date absente, météo non lue ou à revoir, aucune observation de terrain, réservation à faire, heure de départ, repli non noté. Une prévision lue y figure aussi : « Lue le 23 décembre à 14 h 05. À relire avant de partir. »
- « Pas évalué » dit ce qu'AlpiSafe ne sait pas : danger d'avalanche sur le tracé, état réel du terrain, pentes et horaire quand il n'y a pas de tracé, prévision hors de portée.
- Vide : « Rien à relire pour l'instant. Commence par un lieu. »
- Jamais « prêt », jamais « complet ». Quand la première partie est vide : « Rien de noté à vérifier ici. Cela ne dit rien des conditions du jour. »

Les trois pages suivantes viennent après, avec chacune leur composition.

### 3. Conditions

- Titre : « Que sait-on des conditions ? ». Phrase : « Ce que dit le bulletin, ce qui a été vu sur place, et ce que tu en penses. »
- Composition : une comparaison des sources, sur deux colonnes inégales. À gauche, le bulletin d'avalanche. À droite, les retours de terrain sur une ligne de temps, aujourd'hui en haut, le plus ancien en bas, avec la source dans la marge. Les notes personnelles sont dessous, dans une rubrique à part. Téléphone : bulletin, retours, notes.
- Avant de défiler : ordinateur, le bulletin avec sa validité et son massif, les premiers retours et la petite carte ; téléphone, titre, puis le bulletin ou la raison de son absence.
- Interaction principale : « Ajouter un retour » (ce qui a été vu, date d'observation, secteur, source). Sans date d'observation, le retour se garde, avec « Date d'observation inconnue ».
- Tout de suite visible : validité et secteur du bulletin, âge et secteur de chaque retour (« Observé il y a 12 jours, secteur du lac »). Se déplie : le détail du bulletin par altitude et exposition.
- Boutons : « Lire le bulletin », « Ajouter un retour », « Ajouter une note », « Modifier », « Supprimer », « C'est toujours valable ».
- Vide : « Aucun retour de terrain noté pour ce secteur. Cela ne dit rien de l'état du terrain. »
- Données manquantes : zone sans bulletin, saison sans bulletin et source sans réponse restent trois phrases différentes. À revoir : « Retours notés pour [ancien lieu]. Ton lieu est maintenant [nouveau lieu]. »

### 4. Organisation

- Titre : « Comment s'organise la sortie ? ». Phrase : « De la veille au départ, avec qui tu pars et ce que tu emportes. »
- Composition : une ligne verticale dans l'ordre de la sortie : « La veille » (nuit en refuge), « L'accès », « Le départ », puis « Le groupe ». Le matériel est replié à la fin.
- Avant de défiler : la question du refuge, puis l'accès ; sur ordinateur, la petite carte à droite.
- Interaction principale : « Une nuit en refuge ? », « Oui » ou « Non ». Les champs de réservation n'existent que sur « Oui » : refuge, nuit réservée, et où en est la demande (« À faire », « Demandée », « Confirmée », « Complet »).
- Se déplie : « Matériel », en cases carrées, vides puis cochées.
- Boutons : « Chercher un refuge », « Changer de lieu », « Ajouter une ligne », « C'est toujours valable ».
- Vide : « Rien de noté. L'accès et l'heure de départ peuvent attendre. »
- Refuge complet : « Complet pour le samedi 2 janvier. Changer de lieu garde le groupe, la date et tes notes. » À revoir : « Réservation notée pour le samedi 2 janvier. Ta date est maintenant le samedi 9 janvier. »

### 5. Repli

- Titre : « Qu'est-ce qui ferait changer le plan ? ». Phrase : « Décide-le maintenant, au calme. Ce sera plus simple sur place. »
- Composition : deux pages de carnet en regard, « Si… » à gauche et « Alors… » à droite, avec l'heure limite entre les deux. Téléphone : l'une sous l'autre.
- Avant de défiler : les deux zones d'écriture ; sur téléphone, « Si… » et le début de « Alors… ».
- Interaction principale : écrire ce qui déclenche le changement, puis ce qu'on fait. À côté de « Si… », les points encore à vérifier des autres étapes, en liste simple. AlpiSafe ne propose aucun repli.
- « Reporter la sortie » et « Annuler la sortie » sont visibles sur la page, au même niveau que le reste. Reporter demande une nouvelle date ou « Sans date » ; annuler garde tout. Aucune autre sortie n'est proposée ensuite.
- Boutons : « Reporter la sortie », « Annuler la sortie », « Reprendre cette sortie », « C'est toujours valable ».
- Vide : « Aucun repli noté. Tu peux reporter ou renoncer sans plan de rechange. »
- À revoir : « Repli écrit pour [ancien lieu]. Ton lieu est maintenant [nouveau lieu]. »

### La carte hors de la page Lieu

Une seule carte pour tout le parcours, montée dans le layout : grande sur Lieu, petite ailleurs. Elle garde donc son centre, son zoom, sa trace et ses couches d'une page à l'autre. Sur Conditions et Organisation elle est ouverte en petit sur ordinateur ; sur Météo et Repli, et partout sur téléphone, elle est masquée derrière « Afficher la carte ». Elle se redimensionne à la poignée (pointeur et flèches), s'agrandit et se masque ; le choix est gardé. Relire n'a pas de carte. Rien ne se charge tant qu'elle est masquée. Jamais de 3D d'office.

### Boutons

« Retour », « Enregistrer et continuer » (principal), « Compléter plus tard ». Sur Relire : « Retour » et, s'il reste une étape à compléter ou à revoir, « Reprendre : Météo ». Ailleurs : « Lire la prévision », « Relire la prévision », « Choisir un lieu », « Changer de lieu », « Prendre ce point », « Ajouter une date », « C'est toujours valable », « Supprimer cette préparation ».

### Décision du 23/12/2026 : un bloc par page

Demande de la personne, en thème sombre : « j'aimerai que tu ne separe pas tout avec des lignes blanche carré faut tout un bloc armonise le tout ». Les filets et les cadres carrés sont retirés du parcours.

- Chaque page est posée sur une seule surface arrondie (`--as-surface`). L'espace et la taille des titres séparent les groupes.
- Au plus deux ou trois nappes `--as-surface-alt` par page : jours et créneaux (Météo), bulletin et saisie d'un retour (Conditions), cotations de l'itinéraire gardé (Lieu, après la date, et Relire), matériel (Organisation), « Si… » et « Alors… » (Repli).
- Champs arrondis, fond `--as-bg`, contour `--as-ink-muted`. Cases à cocher carrées, coins à peine adoucis.
- Les lignes du temps (retours, étapes) sont en pointillés gris (`--as-icon`), comme le sentier de la barre.
- Pictogrammes (`RiskIcon`, `AltitudeBand`, `DangerIcon`) : toujours à côté de leur texte. Le degré de danger est à gauche de sa phrase, la tranche d'altitude à droite. Signes d'avalanche facultatifs sur un retour, sans case « rien vu ».
- La barre d'étapes et les actions forment une seule nappe.
- Contraste forcé : les contours transparents des nappes deviennent visibles. Impression : feuille blanche.

Ces points remplacent les traits décrits plus haut (trait devant les actions, cadres des pages).

## Poids

La carte, les bulletins et la frise heure par heure se chargent à la demande. La feuille de style du parcours est à part (`preparer.css`). Les budgets de `/fr/carte` ne bougent pas ; `/fr/preparer` a le sien.

## Précisions du § 24 réécrit (23/12/2026)

| Demande | Où c'est traité |
|---|---|
| Nuances de gris ; le gris le plus fort réservé à l'action principale et à l'étape ouverte | Direction artistique |
| Carte grande sur Lieu seulement, petite et amovible ailleurs | La carte hors de la page Lieu |
| Cases carrées des listes | Relire, matériel d'Organisation |
| Incertitude, date et source jamais dans le « i » ni sous un pli | Direction artistique, Météo |
| Aucun libellé coupé sur téléphone | La barre de parcours |
| Refuge complet | `night.booking: "complet"`, Organisation |
| Aucun retour récent | Conditions, Relire |
| Relecture sans réseau | Copie de la prévision, page de repli |
| Reporter et annuler faciles à trouver | Repli, `status.ts` |

**Pyrénées.** Environ 15 des 50 réponses sur les massifs les citent. Depuis la PR 64 (23/12/2026), la recherche de lieux couvre les Alpes et les Pyrénées, Andorre comprise. Une des deux zones peut ne pas répondre (`missing`) : la page Lieu montre les lieux trouvés et dit laquelle manque, avec les phrases de `fr.search.partial`. La liste des massifs reste alpine : un massif pyrénéen se choisit par la recherche ou sur la carte. Aucun bulletin d'avalanche n'est branché pour le versant espagnol ; la page Conditions le dit comme une zone non couverte. Quand rien n'est trouvé : « La recherche couvre les Alpes et les Pyrénées. Ailleurs, touche la carte ou importe un GPX. »

## Tests

- Unitaires : lecture d'un brouillon sans trace, d'une sortie d'avant sans `prep`, d'un `prep` abîmé ; états des étapes et raisons ; contenu de Relire ; créneaux de la météo ; portée de la prévision.
- Parcours `tests/e2e/preparer.spec.ts` : les quatre scénarios du § 24 (secteur sans date ; refuge complet ; aucun retour récent ; relecture sans réseau), avec un rechargement de page ; date changée après une lecture ; pannes ; mouvement réduit ; clavier. Téléphone, à 360 et 375 px : `tests/e2e/preparer-mobile.spec.ts`.

## Laissé pour après

- Faire de la carte l'atelier du tracé depuis l'étape 1 (ouvrir la bonne sortie, retirer le rail du § 23 s'il fait doublon) : à décider avec la personne.
- Ajouter des massifs pyrénéens à la liste de départ : à décider avec la personne.
- Vérifier l'ordre des étapes auprès de guides.
- Une liste changée sur deux écrans à la fois (participants, sac, points de passage, refuges) : celui qui écrit en dernier gagne. Une sortie ouverte depuis le compte puis enregistrée remplace celle de l'appareil.
