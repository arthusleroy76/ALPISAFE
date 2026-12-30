# Sortir de l'ancienne carte (29/12/2026)

L'ancienne carte (`/fr/carte/outils`) est sortie du menu. En y arrivant, la personne croit tomber sur une vieille version du site. Elle reste en ligne pour les anciens liens, les alertes et les sorties enregistrées. Plan validé par la personne le 29/12/2026.

## Les six lots

1. Recherche « Aller à » et page d'outil Refuges.
2. Profil sous la trace dans Préparer.
3. Parkings et transports dans Préparer, étape Organisation.
4. Radar et cartes animées sous `/fr/meteo/cartes`.
5. Pentes, bouton et légende sur la carte de Préparer ; `/fr/carte` reste nue.
6. Contours des glaciers dans la page Glaciers, puis sac pesé et déclaration DVA dans Organisation.

## Lot 1

- « Aller à » ne propose plus « Outils de la carte » ni « Lieux et couches ». « Itinéraires », « ski », « ski de rando » et « raquettes » mènent à `/fr/preparer`. « Parking », « pentes », « radar », « 3D », « calques », « tracer » et « dessiner » ne donnent aucun résultat tant que leur écran n'existe pas (lots 3 à 5).
- `/fr/outils/refuges` mène à `/fr/refuges` et décrit ce catalogue (OpenStreetMap, fiches d'organismes publics). La note dans la sortie, les commentaires de refuges.info, la recherche le long de la trace et la fiche imprimable n'existent que dans l'ancienne carte : ils sortent du texte.
- Catalogue éteint (`NEXT_PUBLIC_CATALOGUE_ENABLED=false`) : la page garde l'ancien texte et ses liens vers l'ancienne carte, seule voie restante.

## Lot 2

- Sous la trace jointe, à l'étape Lieu et date : distance, montée, descente (calculées), point haut (« du fichier » ou « du relief »), nombre de points et de segments, seuil du dénivelé, avertissements du fichier. Une altitude absente s'écrit « Inconnue » et aucun profil n'est dessiné. Une trace gardée devenue illisible est dite.
- Profil lié à la carte de la page : au doigt, à la souris et au clavier sur le profil, et par un appui sur la trace. Cet appui ne propose pas « Prendre ce point ». Sans altitude, l'appui sur la carte garde son comportement d'avant.
- Ordinateur et tablette (768 px et plus) : le profil est dans le bandeau, sous les chiffres. Téléphone : il suit la carte, pour que le point choisi reste visible.
- Le code des chiffres et du profil (`TrackBlock`) se charge quand une trace existe.
- Les chiffres et les avertissements sont communs avec l'ancienne carte (`TrackFigures`), dont l'affichage ne change pas.
- `/fr/outils/gpx` mène à `/fr/preparer` par un seul bouton et ne décrit que ce que fait Préparer. Variante, horaire estimé, météo aux heures de passage, « Ce qui a changé » près des glaciers et pente la plus forte sur 100 m sortent du texte.
- « Aller à » : « profil » et « dénivelé » mènent aussi à `/fr/preparer`.
- Hors lot : variante, croisement avec le bulletin. La comparaison au relief et les altitudes d'un tracé qui n'en a pas sont venues ensuite : `2026-12-30-altitudes-dans-preparer-design.md`.

### Corrections après relecture (29/12)

- Un appui sur la trace retire « Prendre ce point » et son repère, posés par un appui hors trace.
- Le profil n'est recalculé que si la trace ou la largeur change.
- Au clavier, flèches et Page haut/bas avancent ou reculent d'au moins un point, ici et dans l'ancienne carte. Sans point choisi, le relevé dit « Choisis un point du profil. ».
- Tant que le code du profil n'est pas à l'écran, un appui sur la trace propose le lieu, comme ailleurs sur la carte. Son échec de chargement ne dit pas que recharger ferme la trace : elle est enregistrée.
- Comptes allumés, `/fr/outils/gpx` dit que « Garder aussi dans mon compte » copie la sortie et sa trace chez Supabase, et ne reprend plus « AlpiSafe ne l'envoie nulle part ». Les pages d'outils météo et refuges (catalogue éteint) et le bas de l'ancienne carte font de même depuis le lot « confidentialité de la trace » : les deux textes sont dans `frExplorateur.privacy(comptes)`, et celui des comptes éteints n'a pas changé. La section « Variante » de l'ancienne carte dit la même exception, car la variante est copiée avec la sortie. La page sac et checklist ne reprenait pas la phrase : elle cite déjà la sortie gardée dans un compte.

## Lot 5

- Un bouton « Pentes » sur la carte de l'étape Lieu et date, éteint à l'arrivée : aucune image de pente ni calcul avant qu'on le touche. L'état reste tant que la page reste en mémoire ; il n'est pas enregistré.
- Une seule couche à la fois, choisie sur la partie visible (coins et milieux des bords de l'écran ; le centre tant que la carte ne les a pas donnés), dans `carte/logique/slopes-choice.ts`. Tout en France (contour simplifié) : la carte des pentes de l'IGN, dès le zoom 10,5. Rien en France : la pente calculée sur le relief, dès le zoom 12. À cheval : la pente calculée au zoom 12 ou plus, l'IGN en dessous. Source IGN ou relief coupée : l'autre est montrée. L'ancienne carte n'avait pas de règle : deux cases, l'IGN par-dessus quand les deux sont cochées.
- Pas de repli automatique sur le calcul quand une image de l'IGN échoue : la panne est dite avec « Recharger les pentes ». Une couche qui change seule de finesse serait moins lisible.
- Sur la carte : le message (zoom, zone, image en échec), « Chargement des pentes… » tant que les images sont en route, puis la clé en degrés. La phrase « Sans couleur… » n'est affichée que quand les images sont là. Avec la couche IGN, « Carte faite pour la France… » est toujours affichée. Source et limites dans un bloc repliable.
- Ordinateur et tablette : tout est sur la carte, à côté du bandeau. Téléphone : la clé sur la carte, les phrases longues dessous ; après un appui sur la carte (« Prendre ce point »), la clé et le message passent aussi dessous.
- L'échec d'une image est oublié quand la couche change, quand les coordonnées du lieu changent (les images sont alors redemandées) et quand la carte est reconstruite. Relire la sortie ne l'efface pas.
- « Recharger » rend le clavier au bouton « Pentes ».
- Worker du calcul tombé : les tuiles en attente échouent, la panne est dite, la demande suivante relance un worker. Vaut aussi pour les orientations et l'ancienne carte.
- Le code des légendes (`SlopesInfo`) se charge au premier allumage.
- `MapCanvas` signale désormais aussi les échecs de la pente calculée.

### Textes, après avis de `mountain-expert` (29/12)

Repris dans les deux légendes, donc aussi sur l'ancienne carte : phrase « Sans couleur… » commune aux deux couches, pentes au-dessus et en dessous de l'itinéraire, date du relevé ; avertissement hors de France pour l'IGN ; plus de comparaison « moins fine que la carte de l'IGN » (non établie en Suisse, relief à 0,5 m), y compris page Sources et panneau des couches. Sources de l'avis, telles que rapportées : aide-mémoire « Attention avalanches ! » (SLF, CAS, 8e édition, 2022) ; page d'attribution de Mapterhorn lue le 29/12/2026.

## Lot 6, sac

Le bloc « Matériel » de l'étape Organisation reprend les composants de l'ancien atelier (`ChecklistSection`, `ReminderSection`, `PackSection`, `PartySection`). Il est replié, et son code arrive à part (`KitBody.tsx`), demandé dès l'ouverture de l'étape pour que le bloc s'ouvre encore si le réseau tombe ensuite. La déclaration se fait par prénom du « groupe » de l'étape : aucune seconde liste de personnes.

### Une donnée par sujet

| Donnée | Enregistrée dans | Lue par |
|---|---|---|
| Lignes de la checklist | la sortie, `checklist` | Préparer, ancienne carte, fiche imprimable, programme partagé (si la case est cochée), préparation donnée, comptes |
| Sac et poids | la sortie, `pack` | Préparer, ancienne carte, fiche, préparation donnée, comptes |
| Prénoms et déclarations DVA, pelle, sonde | la sortie, `details.participants` et `details.checks` | Préparer, ancienne carte, fiche, comptes ; la préparation donnée les retire |
| Modèles de liste | l'appareil, `alpisafe.modeles-checklist` | Préparer, ancienne carte |
| Matériel gardé | l'appareil, `alpisafe.materiel` | Préparer, ancienne carte |
| Cases du rappel | l'appareil, `alpisafe.rappel-checklist` | Préparer, ancienne carte |

« Relire » ne montre aucune de ces données. La fiche se lit depuis Préparer par `/fr/hors-ligne`, pour une sortie avec trace.

La liste « Matériel » de Préparer et la checklist de l'ancien atelier étaient déjà le même champ : elles n'en font plus qu'une à l'écran, sans migration. Le sac pesé reste une liste distincte (objet, quantité, poids, sans case à cocher) : les réunir demanderait de convertir des sorties enregistrées, ce qui n'est pas fait.

### Ce qui change aussi

- Retirer une personne du groupe dans Préparer efface ce qu'elle avait déclaré (comme dans l'ancien atelier).
- « Rien de noté » ne s'affiche plus quand la checklist ou le sac ont des lignes.
- La coche « J'ai vérifié » d'Organisation tombe quand une déclaration change : les états entrent dans son empreinte, dans l'ordre des participants et des pièces, seulement s'il y en a. Une sortie sans déclaration garde sa coche ; une sortie qui avait à la fois une coche et des déclarations la perd une fois. La checklist et le sac n'y entrent pas.
- Deux écrans ouverts sur la même sortie : les déclarations se fusionnent par personne et par pièce, le sac par ligne, une suppression restant faite.
- Le rappel, sans activité connue, le dit et demande de la choisir. Une sortie sur une période prend la saison de son début.
- `/fr/outils/sac-et-checklist` : un seul bouton vers `/fr/preparer`, plus de lien vers l'ancienne carte.
- « Aller à » : « sac », « matériel », « checklist » et « DVA » mènent aussi à `/fr/preparer`.

## Lot 6, première moitié : les contours dans la page Glaciers

La page `/fr/climat/glaciers-suisses` porte sa propre carte. Le lien « Voir ces glaciers dans les outils de la carte » et son texte disparaissent.

- Section « Contours de 1973 et de 2023 », au sommaire sous « La carte », avant le tableau. Rien de la carte (MapLibre, fond, 2,4 Mo de contours) ne part avant « Afficher la carte ».
- Les deux années sont affichées ensemble, chacune avec sa case. La légende est écrite : 1973 vert tireté, 2023 cyan plein, comme dans `style.ts`. La glace d'OpenStreetMap est masquée : son contour tireté se confondrait avec celui de 1973.
- Vue de départ sur le rectangle des deux fichiers. Dans le tableau, le nom d'un glacier cadre la carte sur l'emprise de ses contours de 1973 et de 2023 réunis (`glacierBounds`), et charge la carte si besoin. Sans JavaScript, le nom reste un simple texte.
- Au doigt, un seul doigt fait défiler la page, deux déplacent la carte. À la molette, il faut Ctrl ou ⌘.
- Choisir un glacier l'annonce (« Glacier choisi : … »), place le clavier sur le groupe « Carte des contours » et offre « Retour à sa ligne du tableau ».
- Pannes écrites : fichier de contours (décocher puis recocher le redemande), fond ou relief (« Réessayer » recrée la carte), WebGL absent, code de la carte non chargé. Revenir sur la page oublie les pannes d'avant et redemande tout.
- « Chargement des contours… » reste tant qu'un fichier affiché n'est pas arrivé. La page demande donc chaque fichier avant de poser sa couche, puis la carte le redemande et le navigateur le revalide. MapLibre redemande aussi un fichier déjà posé à chaque changement de style : au premier affichage, les deux couches sont posées ensemble.
- « Réessayer » recrée la carte parce que `refreshTiles` de MapLibre 6.20 ne redemande pas une tuile vectorielle en échec (vu le 29/12/2026). Le même bouton de l'ancienne carte a sans doute ce défaut : à vérifier par `carte-trace`.
- `MapCanvas` gagne deux options sans effet ailleurs : `onGlacierError` et `cooperativeGestures`. Sans `onGlacierError`, l'erreur reste écrite dans la console.

L'ancienne carte et ses deux cases ne changent pas. Non fait : essai sur un vrai téléphone.


## Lot 7, noter un refuge dans la sortie

Plan validé par la personne le 29/12/2026. Jusqu'ici, seule l'ancienne carte notait un refuge avec ses informations. Préparer le fait maintenant, dans le même champ `huts` de la sortie (`logique/sortie/huts.ts`) : aucune seconde donnée, aucune migration.

- Bloc replié « Refuges et abris notés » à l'étape Organisation, présent même sans nuit en refuge. Il liste les refuges notés et cherche dans refuges.info autour du tracé, ou du lieu sans tracé. Rien ne part avant « Chercher un refuge ». Son code se charge à l'ouverture de l'étape, comme celui du matériel.
- « Noter dans ma sortie » est aussi dans la recherche de « Une nuit en refuge ? », à côté de « Choisir ». Noter n'est pas choisir : le refuge de la nuit et sa réservation ne changent pas.
- Chaque refuge noté montre type, altitude, places, état, jour de la copie et lien vers sa fiche. Le crédit « © Les contributeurs de Refuges.info », la licence CC BY-SA 2.0 avec son lien, et « un refuge noté ici n'est pas un refuge ouvert » sont écrits une fois sous la liste.
- « Relire » montre les refuges notés dans une partie à part, en ligne, hors ligne et à l'impression, seulement s'il y en a.
- Deux écrans ouverts sur la même sortie : la liste se fusionne refuge par refuge, une suppression restant faite, 20 au plus.
- Source refuges.info coupée (`providers.refuges`) : la recherche disparaît, les refuges déjà notés restent lisibles et se retirent.

Lue par : Préparer, « Relire », l'ancienne carte et sa synthèse, la fiche imprimable, la copie dans le compte. La préparation donnée la retire ; le programme partagé ne la contient pas.

Limites acceptées :

- Refuges.info seulement. Le champ exige un numéro et un lien de refuges.info : les lieux du catalogue (OpenStreetMap) n'ont pas le bouton, sinon leur source serait fausse.
- La date gardée est celle de la copie. La date de modification de la fiche n'est pas dans le champ.
- Changer de lieu ne retire aucun refuge noté. Noter un refuge ne retire pas la coche « J'ai vérifié », comme le sac et la checklist.
