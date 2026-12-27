# Refuges & Abris : les champs du modèle que la source écrit déjà

Conception du 27/12/2026. Domaine `itineraires-refuges`, branche `itineraires-refuges/champs-du-modele`.

## Pourquoi

La section 5 du cahier des charges demande sur chaque fiche le nombre de couchages, la cuisine, les moyens de paiement, les animaux, la description, l'adresse et les couvertures. Le bilan du 27/12/2026 (`docs/reste-a-faire.md`) les note tous « manquants ». Or OpenStreetMap, déjà lu sous ODbL, en écrit une partie. Ce lot affiche ce que la source dit, avec sa date, sans rien déduire.

## Ce que la source contient

Compté le 27/12/2026 dans le cache de l'import (`build/refuges-cache/`, données du 23/12/2026), sur les 8 052 objets qui ne sont pas d'accès privé :

| Balise | Objets | Valeurs |
|---|---|---|
| `beds` | 602 lisibles | 376 refuges, 169 cabanes, 57 abris ; « 0 » sur 66 objets, non lu |
| `capacity:winter_room` | 255 | nombres. Le code lisait seulement `winter_room:capacity`, portée par 5 objets |
| `kitchen` | 253 | refuge : yes 112, no 64 ; cabane : yes 47, no 24 ; abri : yes 2, no 3 |
| `dog` | 128 | on_request 114, no 7, yes 5, leashed 1, presque tous des refuges |
| `payment:cash` | 229 | yes 214, only 15 |
| `payment:credit_cards` | 205 | yes 150, no 54 |
| `payment:debit_cards` | 101 | yes 58, no 43 |
| `payment:cards` | 27 | yes 10, no 17 |
| `fee` | 853 lisibles | yes : refuge 209, cabane 132, abri 10 ; no : cabane 433, refuge 41, abri 28 |
| `locked` | 119 | yes : cabane 25, abri 14, refuge 4 ; no : cabane 60, abri 16 |
| `dinner` | 210 | yes, dont 10 objets sans balise `food` |
| `reservation` | 604 | no 164, members_only 29, en plus de required, recommended et yes déjà lus |

La catégorie de ce tableau suit la balise (`alpine_hut`, `wilderness_hut`, abri), sans le reclassement en bivouac. Recompté le 27/12/2026 au moment du codage.

5 215 de ces objets n'ont pas été modifiés depuis plus de 365 jours : la plupart des valeurs s'afficheront donc comme une « dernière information », pas comme une valeur actuelle.

## Avis de l'expert montagne

Demandé avant de coder (27/12/2026), d'après le wiki d'OpenStreetMap lu ce jour-là. Ses conclusions sont reprises dans les règles ci-dessous. Trois points sortent du lot simple :

- `reservation=no` veut dire « on ne peut pas réserver ». Le site le lisait comme l'état « Non nécessaire ». C'est un défaut en ligne, corrigé ici.
- « Places en hiver » peut se lire comme des places libres. Le libellé devient « Capacité du local d'hiver ».
- Un repas dépend de la saison et du gardien : sa durée de validité passe de 730 à 365 jours.

## Approches

1. **Une information par champ, lue à l'import** (retenue). Même mécanisme que les services actuels : source, date de modification, date de vérification et durée de validité viennent avec chaque valeur, et la fiche sait déjà dire « ancien » ou « les sources se contredisent ».
2. **Garder les balises brutes et les lire dans le navigateur.** Écartée : fichiers plus lourds, et une règle métier jouée sur chaque téléphone.
3. **Attendre les déclarations des gardiens.** Écartée : le réseau des gardiens est éteint en ligne, et la source écrit déjà ces valeurs.

## Règles de lecture

Quand plusieurs balises donnent chacune la même valeur (`food` et `dinner`, deux cartes à `yes`), la date de vérification de l'une d'elles suffit. Un « non » qui tient à deux balises ensemble (les deux cartes à `no`, ni cheminée ni poêle) n'est vérifié que si les deux le sont, à la plus ancienne des deux dates. Aucun objet du cache n'est dans ce cas le 28/12/2026 : aucune balise `check_date:payment:*`, `check_date:fireplace` ni `check_date:stove`.

Règles communes, inchangées : une balise absente ou d'une valeur qui n'est pas dans le tableau ne donne rien, jamais « non ». Chaque valeur garde la date de modification de l'objet ; elle n'est « vérifiée » que par `check_date:<clé entière>` ou, à défaut, `check_date`. La clé entière remplace la partie avant les deux-points : `check_date:capacity` ne confirme pas `capacity:winter_room`.

| Champ | Balises | Lecture | Natures | Validité |
|---|---|---|---|---|
| `lits` (nouveau) | `beds` | entier de 1 à 9 999 ; « 0 » non lu | toutes | 730 j |
| `capaciteHiver` | `capacity:winter_room`, `winter_room:capacity` | entier ; deux valeurs différentes donnent deux informations | toutes | 730 j |
| `cuisine` (nouveau) | `kitchen` | yes : `oui` ; no : `non` | cabane, abri, bivouac | 730 j |
| `chiens` (nouveau) | `dog` | yes : `admis` ; no : `non-admis` ; leashed : `laisse` ; on_request : `sur-demande` | toutes | 365 j |
| `especes` (nouveau) | `payment:cash` | yes : `acceptees` ; only : `uniquement` | toutes | 365 j |
| `carte` (nouveau) | `payment:credit_cards`, `payment:debit_cards`, `payment:cards`, `payment:cash` | voir plus bas | toutes | 365 j |
| `nuitee` (nouveau) | `fee` | yes : `payante` ; no : `gratuite` | `payante` : toutes ; `gratuite` : cabane, abri, bivouac | 365 j |
| `fermeACle` (nouveau) | `locked` | yes : `oui` ; no : `non` | `oui` : toutes ; `non` : cabane, abri, bivouac | 365 j |
| `repas` | `food`, et `dinner` | `dinner=yes` : `oui`. `dinner` ne donne jamais `non`. `breakfast` n'est pas lu | toutes | 365 j au lieu de 730 |
| `reservationPossible` | `reservation` | yes : `oui` ; no : `non` ; members_only : `membres` | toutes | 180 j |
| `reservation` (état) | `reservation` | required et recommended seulement. `no` ne donne plus `non-necessaire` | toutes | 180 j |

**Carte bancaire.** `oui` si l'une de `payment:credit_cards`, `payment:debit_cards` ou `payment:cards` vaut `yes`. `non` si `payment:cards=no`, ou si `credit_cards` et `debit_cards` valent toutes deux `no`, ou si `payment:cash=only`. Quand les deux lectures sont vraies à la fois (espèces seulement et une carte acceptée), la fiche garde les deux et dit la contradiction. Une seule des deux cartes à `no`, sans rien d'autre, ne donne rien.

**Nature.** La restriction de nature vaut pour la fiche publiée, après réunion des doublons : aucune fiche de nature « refuge » ne porte `cuisine`, `nuitee=gratuite` ni `fermeACle=non`. Sur un refuge gardé, `kitchen` peut désigner la cuisine du gardien, et « gratuit » ou « non fermé » tromperaient.

**Doublons et identifiants.** Les nouveaux champs ne changent pas le choix de la fiche gardée dans une paire. Après l'import : mêmes 7 807 identifiants, aucun ajout, aucune disparition, aucune fiche fondue.

L'état « Réservation » garde la valeur `non-necessaire` : un gardien peut la déclarer. Seule la lecture d'OpenStreetMap change.

## Affichage

- **Services et équipements** : après les lignes actuelles, dans cet ordre quand la source dit quelque chose : Lits indiqués (juste après Capacité), Cuisine, Chiens, Espèces, Carte bancaire, Nuitée. Une valeur trop ancienne s'affiche comme aujourd'hui (« Inconnu », puis la dernière information et sa date). Les nouveaux champs n'entrent pas dans la phrase « Inconnu : … » : la fiche a été raccourcie le 27/12/2026 et un bivouac n'a pas à lister « carte bancaire ».
- **Ouverture** : « Fermé à clé », après la période habituelle. L'état « Ouverture » n'en est jamais déduit.
- **Espace hiver** : « Capacité du local d'hiver ». Le filtre « Local d'hiver signalé » retient un lieu quand `winter_room=yes` est en cours de validité, ou quand une capacité du local d'hiver l'est (730 jours, comme sur la fiche ; deux capacités différentes comptent aussi) et qu'aucune source n'écrit « pas de local d'hiver », même autrefois. La fiche n'en déduit aucun « Local d'hiver signalé : Oui ».
- **Réservation** : « Réservation possible : Oui », « Non » ou « Pour les membres seulement ».
- Une phrase de limite sous une valeur actuelle, par le même mécanisme que « Cela ne dit pas qu'il est disponible » pour le local d'hiver, rangé en table plutôt qu'écrit dans le composant.

Textes français :

| Champ | Libellé | Valeurs | Phrase de limite |
|---|---|---|---|
| `lits` | Lits indiqués | le nombre | aucune |
| `capaciteHiver` | Capacité du local d'hiver | « N places », « 1 place » | si la source écrit aussi « pas de local d'hiver » : La source se contredit : elle écrit aussi qu'il n'y a pas de local d'hiver. |
| `cuisine` | Cuisine | Oui, Non | sous « Oui » : La source ne dit pas si elle est en libre usage ni ce qu'elle contient. |
| `chiens` | Chiens | Admis, Non admis, Tenus en laisse, Sur demande | sauf « Non admis » : Cela ne dit rien des dortoirs ni des règles autour du lieu. |
| `especes` | Espèces | Acceptées, Uniquement | aucune |
| `carte` | Carte bancaire | Oui, Non | aucune |
| `nuitee` | Nuitée | Payante, Gratuite | sous « Gratuite » : Une participation ou un don peut être demandé. |
| `fermeACle` | Fermé à clé | Oui, Non | sous « Oui » : La source ne dit pas comment obtenir la clé. Sous « Non » : Cela ne dit pas que le lieu est ouvert. |
| `repas` | Repas | Oui, Non | sous « Oui » : La source ne dit pas à quelles dates. |
| `reservationPossible` | Réservation possible | Oui, Non, Pour les membres seulement | sous « Pour les membres seulement » : Cela ne dit pas que l'accès leur est réservé. |

Les quatre autres langues (`en`, `it`, `es`, `de`) reçoivent les mêmes mots. Aucune ne promet plus que le français. Elles restent fermées en ligne tant qu'une personne qui parle la langue ne les a pas relues.

## Hors du lot

| Champ demandé | Constat | Suite |
|---|---|---|
| Description | 1 182 textes libres de contributeurs (balise `description`), 255 caractères au plus, 61 avec un numéro, 14 avec un lien | À afficher seulement après relecture texte par texte (noms de personnes, codes de porte, prix, dates) : un lot à part, avec sa liste de textes acceptés |
| Adresse | 1 839 objets avec une commune ou un lieu-dit (`addr:city`, `place`, `village` ou `hamlet`) | À étudier à part : `addr:*` peut pointer le siège d'un club plutôt que le lieu |
| Couvertures | aucun objet ne porte `blanket` | Pas de source |
| Accès à internet | 642 objets | Laissé sur l'avis de l'expert : peu utile pour préparer la nuit, et « wifi » peut faire croire qu'on pourra joindre quelqu'un |
| Dortoirs | `rooms` sur 183 objets, valeurs peu lisibles (« separable_group ») | Pas lu |
| Montant de la nuitée | `charge` sur 48 objets | Pas lu : un prix vieillit vite |
| Bivouac possible | aucune balise portée par 15 objets ou plus | Pas de source |

## Ce qui change en ligne

- Les fiches gagnent les lignes ci-dessus quand la source les écrit.
- « Places en hiver » devient « Capacité du local d'hiver », et 253 fiches de plus l'affichent (5 avant, 258 après).
- 163 fiches ne montrent plus « Non nécessaire » à la réservation (162 en dernière information, 1 comme valeur actuelle), mais « Réservation possible : Non » (au 28/12/2026 : 21 valeurs actuelles, 142 en dernière information).
- Un « Repas : Oui » dont l'objet n'a pas été modifié depuis plus de 365 jours devient une dernière information.
- Le filtre « Local d'hiver signalé » retient 206 lieux de plus (138 avant, 344 après, comptés au 28/12/2026).
- Les fichiers des cases grossissent ; `points.json` garde son format, et sa colonne `winterRoom` porte aussi les capacités (610 067 à 657 246 octets, 194 228 à 196 670 compressé).

## Vérifications attendues

- Chaque règle a son test, vu échouer avant le code : valeurs lues, valeurs ignorées, natures, carte bancaire (toutes les combinaisons du paragraphe), deux capacités d'hiver différentes, `dinner`, `reservation=no` et `members_only`.
- Fiche : place de chaque ligne, phrase de limite sous une valeur actuelle seulement, phrase « Inconnu » inchangée.
- Import relancé depuis le cache, sans réseau, puis l'import des organismes publics : mêmes identifiants, comptes du rapport cohérents avec le tableau « Ce que la source contient ».
- Filtre du local d'hiver : capacité seule en cours ou trop ancienne, avec un « non » en cours ou ancien, deux capacités différentes, « oui » seul, « oui » trop ancien et capacité en cours ; colonne `winterRoom` de `points.json`.
- Les cinq langues ont les mêmes clés.
- `npm run typecheck`, `eslint`, `vitest`, `npm run build`, parcours `refuges-abris`, `refuges`, `outil-refuges`, `langues`, `panneau` et `performance`.
- Fiche regardée à 412, 768 et 1280 px, en clair et en sombre.

## Mots à faire relire

Écrits par Claude. Chaque langue reste fermée en ligne tant qu'une personne qui la parle ne les a pas relus.

- **Anglais** : « Card payment », « Beds listed », « Overnight stay » (Paid, Free), « Locked », « Cash » avec la valeur « Cash only », « On a lead », les phrases de limite de la cuisine et de la participation.
- **Italien** : « Posti letto indicati », « Capienza del locale invernale », « Pernottamento » (A pagamento, Gratuito), « Solo contanti », « Al guinzaglio », « Solo per i soci ».
- **Espagnol** : « Pernocta » (De pago, Gratuita), « Capacidad del refugio de invierno », « Atados », « Bajo petición », « Solo para socios ».
- **Allemand** : « Kartenzahlung », « Angegebene Betten », « Abgeschlossen », « Wird angenommen » et « Nur Bargeld », « An der Leine », la phrase de limite de la cuisine.
