# Donner sa préparation (lot 44)

## Le fichier d'une sortie
- Même format que la copie des sorties (`copie.ts`, format 1), avec une seule sortie et `given: true`. Pas de second format : « Reprendre une copie » l'accepte avec les mêmes contrôles, et `given` ajoute seulement la phrase « écrite par quelqu'un d'autre ».
- Contenu : ce que `startAgain` garde, sous un nouvel identifiant (une sortie reçue n'écrase rien). Sans date ni période : elle arrive dans « Un jour ».
- La trace est relue puis réécrite par `buildGpx` : points, altitudes, noms des traces et des points, crédit de la source. Partent : heures de passage, auteur, adresse, descriptions, extensions de l'appareil, nom du fichier. Une trace illisible n'est pas donnée.
- Restent des textes libres (nom, accès, seuils, repli, points, sac, checklist, noms dans la trace) : ils peuvent contenir un prénom. L'écran demande de les relire.
- Le menu de partage du téléphone sert quand il accepte le fichier ; sinon téléchargement (Chrome refuse le partage d'un `.json`).

## L'événement d'agenda
RFC 5545, lu le 28/12/2026 (https://www.rfc-editor.org/rfc/rfc5545.txt) : pliage § 3.1, texte § 3.3.11, date-heure § 3.3.5, VEVENT § 3.6.1, VALARM § 3.6.6 et § 3.8.6.3.

- Heure « flottante », sans fuseau : 7 h reste 7 h à la montre.
- Un jour avec une heure : début à cette heure, fin seulement si un retour prévu est écrit (programme). Plusieurs jours ou heure non notée : journées entières, fin exclue.
- Deux rappels facultatifs, aucun coché d'avance, chacun un événement à part (il a son titre) qui sonne à son heure : la veille à 18 h, et le matin 1 h avant l'heure de départ saisie (absent sans heure). Ces deux heures sont un choix d'AlpiSafe, dit à l'écran et réglable. Heures flottantes : aucun calcul de durée, un changement d'heure ne les décale pas.
- Heures de parution citées dans le rappel : Météo-France vers 16 h, SLF et Euregio à 17 h, mise à jour possible à 8 h (avis montagne du 28/12/2026, pages lues ce jour-là). Aucune heure pour AINEVA ni le Val d'Aran : non lues. Phrases reprises de l'avis.
- Sortie gardée : lien vers sa météo, lisible sur l'appareil qui la garde. Programme reçu : liens vers la météo et le bulletin seulement. Le lien du programme n'entre pas dans le fichier : il porte le contact, les prénoms et le plan, et un agenda se synchronise et se partage.

## À l'écran
C'est un rappel, pas une alerte : il ne sait pas si la météo ou le bulletin ont changé. Il ne suit pas un changement de date ou d'heure.

## Relecture du 28/12/2026
- Partage refusé par le navigateur (tout sauf un menu fermé) : le fichier est téléchargé.
- La sortie donnée est construite par liste permise, champ par champ. Vitesses remises par défaut ; heures, pauses et heure limite gardées et annoncées. Refuges notés non donnés : leur fiche porte le jour de la copie.
- Le nom interne du GPX, des segments et d'un lieu venu d'un GPX est remplacé par le titre. Les noms de points de passage restent.
- Agenda : un rappel dont l'heure est passée n'est pas proposé ; heure vidée ou passée : le fichier n'est pas créé ; une tabulation devient une espace.
