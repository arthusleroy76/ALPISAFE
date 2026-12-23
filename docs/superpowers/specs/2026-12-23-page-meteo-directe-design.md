# Page Météo directe : Météo, Avalanche, Retours (23/12/2026)

Demande de la personne : un accès direct au bulletin météo « pour regarder juste ça », la possibilité d'ajouter un bulletin plus récent à une préparation enregistrée, et des sous-catégories météo, avalanche et retours. Conception validée le 23/12/2026 (« Oui, construis »).

## Pourquoi
« Météo » ouvrait la carte : il fallait la charger et y choisir un point pour lire un bulletin. Les retours n'existaient que dans le parcours de préparation.

## Ce que la personne voit
- Trois adresses : `/fr/meteo`, `/fr/meteo/avalanche`, `/fr/meteo/retours`. L'entrée « Météo » du menu mène à la première et reste courante sur les trois.
- Une recherche de lieu ou de massif, puis les trois catégories. Le lieu reste choisi de l'une à l'autre.
- **Météo** : prévision sur 7 jours, jour par jour, détail par heure, comparaison des modèles, heure de lecture, source, licence et limites.
- **Avalanche** : le bulletin officiel (`AvalancheBulletin`), avec sa source et sa validité.
- **Retours** : liens sortants vers les récits, sans lecture de leur contenu, et un lien pour noter un retour dans une sortie.
- Un lien « Ouvrir sur la carte » ; l'onglet Météo de la carte ne change pas.

## Ajouter un bulletin à une sortie
1. Choisir une sortie enregistrée sur l'appareil.
2. La prévision est demandée au lieu et à la date de la sortie, jamais au point affiché.
3. L'écran montre l'heure du bulletin gardé et celle du nouveau. Rien n'est remplacé avant la confirmation.
4. La sortie est relue juste avant l'écriture : si son lieu ou sa date a changé entre-temps, rien n'est écrit et l'écran le dit. Les notes restent.

Sans date, le jour lu est aujourd'hui ; avec une période, son premier jour à venir. Date passée ou au-delà de 7 jours : aucune demande, l'ancien bulletin reste et l'écran le dit. Sortie sans lieu : lien vers l'étape Lieu. Échec de la demande ou de l'enregistrement : l'ancien bulletin reste et l'écran le dit.

Le bulletin d'avalanche se garde en le lisant à l'étape Conditions (`2026-12-23-fiche-relire-avalanche-pdf-design.md`) : la catégorie Avalanche y mène, sortie par sortie.

## Règles
- Rien ne part avant un geste, et le lieu n'est jamais écrit dans l'adresse.
- Un seul bloc par page, nappes de gris arrondies, pas de filets ; la couleur est réservée aux informations.
- Si la météo n'est pas branchée, les trois pages répondent 404 et sortent du menu et du plan du site.

## Approches écartées
- Des catégories dans le panneau de la carte : il faudrait toujours charger la carte.
- Une préparation créée en silence pour lire la météo : elle encombrerait les sorties enregistrées.

## Hors champ
Sorties présentes seulement dans le compte, enregistrement du bulletin d'avalanche depuis la page Météo, lecture des récits d'autres sites.
