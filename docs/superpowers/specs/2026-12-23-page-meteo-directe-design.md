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
3. Avant la confirmation, l'écran montre les valeurs de la nouvelle prévision (quatre créneaux, altitude du modèle, heure du calcul, source) et, si elle en remplace une, celles de la prévision gardée, chacune avec son heure de lecture et son jour. Côte à côte quand la largeur le permet, l'une sous l'autre sinon. Si le lieu ou la date a changé depuis la lecture gardée, la raison est écrite et les valeurs restent affichées. Sans valeurs gardées, ou si le lieu de cette lecture n'est pas connu, une phrase remplace le tableau. Les limites de la prévision sont dites une fois. Aucun écart n'est calculé ni coloré. Rien n'est remplacé avant la confirmation.
   Le focus va à l'aperçu quand il arrive, revient au bouton de demande après un refus ou un échec, et va au lien « Ouvrir la météo de la sortie » après l'enregistrement. Il ne bouge pas si la personne est ailleurs dans la page.
4. La sortie est relue juste avant l'écriture : si son lieu ou sa date a changé entre-temps, rien n'est écrit et l'écran le dit. Les notes restent.

Sans date, le jour lu est aujourd'hui ; avec une période, son premier jour à venir. Date passée ou au-delà de 7 jours : aucune demande, l'ancien bulletin reste et l'écran le dit. Sortie sans lieu : lien vers l'étape Lieu. Échec de la demande ou de l'enregistrement : l'ancien bulletin reste et l'écran le dit.

Le bulletin d'avalanche se garde en le lisant à l'étape Conditions (`2026-12-23-fiche-relire-avalanche-pdf-design.md`) : la catégorie Avalanche y mène, sortie par sortie.

## Changer de lieu
- « Changer de lieu » ouvre la recherche et devient « Annuler ». Annuler referme la recherche : le lieu et la prévision affichée restent, aucune requête ne part.
- Le focus suit le geste : premier champ à l'ouverture, bouton à l'annulation, titre « Lieu : X » après un choix. Changer de catégorie ne le déplace pas sur ce titre.

## Position à l'arrivée (31/12/2026)
- Arriver sur une page Météo par un lien l'ouvre en haut, quelle que soit la position de la page quittée. Précédent rend la position.
- Next ne remonte la page que si le haut du contenu propre à la page est hors de l'écran. Le titre, la recherche et les catégories étant dans le layout, ce contenu commence vers 560 px : souvent déjà visible, il laissait la page décalée. Chaque page commence donc par `PageTop`, un repère vide placé tout en haut du document. Une nouvelle catégorie doit le poser aussi.
- D'une catégorie à l'autre, la page ne remonte pas (`scroll={false}` sur ces liens).

## Règles
- Rien ne part avant un geste, et le lieu n'est jamais écrit dans l'adresse.
- Un seul bloc par page, nappes de gris arrondies, pas de filets ; la couleur est réservée aux informations.
- Si la météo n'est pas branchée, les trois pages répondent 404 et sortent du menu et du plan du site.

## Approches écartées
- Des catégories dans le panneau de la carte : il faudrait toujours charger la carte.
- Une préparation créée en silence pour lire la météo : elle encombrerait les sorties enregistrées.

## Hors champ
Sorties présentes seulement dans le compte, enregistrement du bulletin d'avalanche depuis la page Météo, lecture des récits d'autres sites.
