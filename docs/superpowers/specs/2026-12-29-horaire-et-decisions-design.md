# Horaire et points de décision dans « Préparer » (lot 67)

Étape Repli de `/fr/preparer`. Aucun nouveau calcul d'horaire ni de soleil : ceux de la carte (`schedule.ts`, `schedule-rules.ts`, `checkpoints.ts`, `turnaround.ts`, `soleil.ts`, `high-passage.ts`) et les mêmes champs (`timing`, `checkpoints`, `planB`). Aucun appel réseau, aucune source nouvelle.

## Ce que montre le bloc
Chargé à la demande (`HoraireBlock.tsx`), seulement avec une trace qui a des altitudes. Sinon une phrase dit ce qui manque et renvoie à « Lieu et date » ; les décisions déjà écrites restent lisibles.

Horaire estimé, jour et nuit, orage prévu à côté du passage au point haut (copie gardée de l'étape Météo), trajet, points de passage, points de décision.

## Champs ajoutés à `Prep`, facultatifs
- `decisions` : une décision par endroit d'une trace, sous la clé « empreinte de la trace : rang du point ». Nom, kilomètre, heure au plus tard, « ce que je regarde », « ce que je fais sinon ». Fusion point par point.
- `travel` : minutes saisies. Aucun domicile.

`SAVED_VERSION` reste à 1. Une sortie sans ces champs garde la même empreinte « Repli ».

## Choix
- La clé n'est pas l'identifiant du point : un point ajouté après un retrait reprend souvent le même (`ajout-1`).
- L'heure limite du point de demi-tour est `planB.limit`, saisie une seule fois en haut de l'étape.
- L'écran ne parle que d'une heure limite atteinte ou dépassée par la durée la plus longue, ou posée avant le départ.
- Plusieurs jours : ni heure d'arrivée, ni comparaison, ni retour à la maison, et c'est dit.
- Retour à la maison : même durée de trajet qu'à l'aller, calculé seulement si la fin de la trace est à 500 m au plus du départ à vol d'oiseau et à 100 m d'altitude au plus (avis `docs/audit/2026-12-29-avis-expert-horaire.md`). Ni sur plusieurs jours, ni avec une nuit en refuge notée ; l'écran et « Relire » disent pourquoi.
- Une limite n'est « avant le départ » qu'au-delà de 18 h d'écart. Ce changement et les phrases sans conseil valent aussi sur la carte et la fiche.
- Changer de point de demi-tour range l'heure avec l'ancien point et reprend celle du nouveau. Sur la carte, changer de point dans la liste garde l'heure affichée à côté.
- Retirer le point de demi-tour (carte ou parcours, `removePoint`) le délie ; dans une sortie ouverte dans le parcours, son heure part avec la décision.
- Retirer une décision s'annonce et s'annule.
- Date ou trace changée après une heure limite ou une décision : l'étape passe « À revoir » (`basis.repli.track`).
- Changement d'heure européen entre départ et arrivée : signalé, pas compté.
- Arrivée un autre jour : le lever et le coucher de ce jour-là sont ajoutés.

## Suite (29/12/2026) : repères, nombre de jours, carte
- Repères du GPX : bouton à l'étape Repli, avec les noms des repères à 200 m au plus qui ne sont pas déjà des points (même identifiant ou même point de la trace). Rien n'est repris sans ce geste, à une nouvelle trace comme pour une ancienne sortie. Les repères trop loin sont comptés.
- Nombre de jours : `details.days` se saisit à « Lieu et date » quand un jour est choisi, et reste visible s'il est déjà noté. Une saisie illisible n'est pas corrigée : l'écran et « Relire » disent que les heures comptent la trace d'une seule traite, sans retour à la maison.
- Changer le nombre de jours passe le repli à « À revoir » s'il porte une limite ou une décision (`basis.repli.days`), y compris depuis la carte, et retire les coches « Organisation » et « Repli ». Elles ne sont pas effacées en cours de frappe : retaper le même nombre les rend. Une coche posée avant que les jours soient comptés vaut pour les jours notés à la lecture (`upgradeChecks`, marque « j »).
- Un nombre illisible apparaît dans « À vérifier ».
- Zones des numéros de secours : la clé porte une version (`2|`), elles sont recalculées une fois ; sans réseau, les anciennes restent lues (`zonesKept`).
- Bouton des repères : le nombre et les trois premiers noms.
- Carte, sortie jamais ouverte dans Préparer : changer de point de demi-tour crée une préparation sans lieu pour garder l'heure de l'ancien point ; `openInPrep` y pose ensuite le départ de la trace. Retirer le point garde l'heure à l'écran, comme avant.
