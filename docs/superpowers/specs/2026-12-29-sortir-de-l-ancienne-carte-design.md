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

