# Débits hors de France et vigilance crues (lot 27)

28/12/2026. Suite de `2026-12-22-conditions-hors-neige-design.md`. Licences, adresses et dates de lecture : `docs/sources-et-licences.md`. Avis de `mountain-expert` du 28/12/2026 (Vigicrues et débits).

## Ce que la personne voit

Le bloc « Cours d'eau près du départ » (page `/fr/outils/debits-et-glace` et synthèse de sortie) couvre la France, la Suisse, l'Autriche et la province de Bolzano. Un seul bouton ; rien ne part avant le clic.

- Seuls les pays proches du point sont interrogés. Près d'une frontière, plusieurs répondent ; la panne de l'un laisse les autres.
- Chaque pays a son bloc : stations, source, licence. Trois stations au plus **par pays** dans 15 km : une liste unique de trois aurait pu effacer un pays entier à la frontière.
- Ancienne après 3 h (ou quand l'Autriche signale plus de 24 h), valeur cachée après 48 h. Hors de France, une station sans mesure de moins de 48 h est écartée (station arrêtée).
- Suisse : débit seul, et l'écran dit pourquoi. L'unité se lit station par station (`logique/units-ch.ts`) : le cube annonce des m³/s partout alors que neuf stations publient des l/s. Unité non établie : pas de valeur, le nom, la distance et le lien.
- Chaque réponse s'affiche dès son arrivée ; la fin de la recherche est annoncée, avec les sources restées muettes.
- Une source coupée sur le site se dit ; « rien n'a été demandé » ne vaut que loin de tous les pays couverts.
- Autriche et Bolzano : débit et « niveau à l'échelle ». La limite « ce n'est pas la profondeur » est écrite une fois.
- Les limites ajoutées (fonte l'après-midi, centrales et barrages, débit réservé) apparaissent une fois. La phrase du Tyrol (orages) suit les stations du service du Tyrol.
- Liste vide : la source et le rayon cherchés, et « cela ne dit rien des cours d'eau ».

## Vigilance crues (France)

- Tronçons de Vigicrues à 15 km au plus du point, tous (en couper un pourrait cacher le plus haut niveau).
- Niveau en mots. Couleur écrite de 2 à 4 seulement, avec la définition officielle ; au niveau 1, ni « vert » ni « pas de vigilance ». Aucune pastille.
- Rien après 24 h. Pour une sortie datée, le niveau se montre le jour de la publication, même si le départ la précède (la sortie est peut-être en cours), ou quand le départ tombe dans les 24 h qui la suivent. Sans heure de départ le jour où le bulletin finit, l'écran dit que l'heure manque.
- La fin de validité est écrite à côté du niveau. Pour une sortie de plusieurs jours, l'écran dit quand le bulletin s'arrête et que la suite n'est pas couverte.
- Débits et niveaux : quand la sortie est prévue un autre jour, l'écran dit que l'eau peut changer d'ici là.
- Un fichier sans aucun tronçon lisible est une panne.
- « Ancien » quand une publication de 10 h ou 16 h manque depuis plus d'une heure.
- Mention « © VIGICRUES » avec la date, lien vers vigicrues.gouv.fr.

Choix d'AlpiSafe, non scientifiques : rayon de 15 km, marge d'une heure, cache de 15 minutes, seuils de 3 h et 48 h.

## Relais

| Route | Source | Ce qu'elle reçoit | Cache |
|---|---|---|---|
| `/api/hydro/ch` | LINDAS | rien du point | 10 min, échec compris |
| `/api/hydro/at` | pegel_aktuell | rectangle autour du point arrondi | 10 min |
| `/api/hydro/it-bz` | Bolzano | rien du point | 10 min, stations 1 jour |
| `/api/hydro/fr/vigilance` | Vigicrues | rien du point | 15 min |

Les pays proches viennent de contours très simplifiés (`logique/countries.ts`), avec 25 km de marge : ils peuvent interroger une source de trop, et ne disent jamais dans quel pays est un point.

## Limites

- Le cache est par instance du serveur : « une demande toutes les 10 minutes » vers LINDAS vaut pour chaque instance.
- Bolzano : la neige et l'eau lisent le même fichier de capteurs, chacune avec son cache.
- Aucun essai sur le terrain ; aucune relecture par un pratiquant.
