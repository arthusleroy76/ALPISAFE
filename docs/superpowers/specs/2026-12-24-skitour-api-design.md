# API Skitour, éteinte tant que la clé n'existe pas (24/12/2026)

**Jamais essayé avec une vraie clé.** Le format des réponses vient de la documentation (`https://skitour.fr/api/`, lue le 24/12/2026) et de ses exemples JSON publics (`/api/json/*.json`). Aucune demande authentifiée n'a été faite.

## Ce qui est construit

- Clé `SKITOUR_API_KEY`, lue par le serveur seulement, envoyée en en-tête `cle` à `https://skitour.fr/api`, sans suivre de redirection. `next.config.ts` n'expose au navigateur qu'un oui ou non (`SKITOUR_ON`), figé au build : après avoir posé la clé, relancer le build.
- Relais `/api/itineraires/skitour` : `?lat=&lng=` (Alpes et Pyrénées, arrondi à 0,01°) ou `?topo=<n>`. Sans clé : 404. Réponses gardées une heure en mémoire ; plafonds de 30 demandes par minute et 900 par 24 h, **par instance de serveur**.
- Explorer, sous la liste des itinéraires d'une zone (activité « toutes » ou ski de randonnée) : un bloc « Topos de ski sur Skitour ». Un clic demande `/topos?ll=` ; vingt au plus, par distance du départ. Un clic sur un topo demande `/topo/{id}` (sommets, auteur) puis `/sorties?t={id}&l=5` (date et lien).
- Rien n'est repris des textes, photos, notes de neige ni pseudos des sorties (CC BY-NC-ND 4.0). Du topo-guide (CC BY-SA 4.0) : des faits courts, aucun texte de description.
- Cotations : `dif_ski` (1 à 5 d'après le filtre `k` de la documentation), `difficulte` et `expo` sont dites « échelle de Skitour » ; la documentation ne les décrit pas.
- Skitour et camptocamp restent deux listes nommées. Le lien vers la page des sorties de Skitour, dans la fiche d'un itinéraire de ski, ne change pas.

## À vérifier avec la vraie clé

- Forme réelle des réponses (champs, types, erreurs, entités HTML).
- Rayon et nombre de topos renvoyés par `ll` ; aucun n'est documenté.
- `/sorties?t=` sans `j` : ancienneté des sorties rendues et ordre.
- Sens de `difficulte` et `expo`, valeur d'un champ non renseigné (le code traite vide et « 0 » comme absents).
- Adresses des pages `https://skitour.fr/topos/{id}` et `/sorties/{id}` (répondent 200 le 24/12/2026 sur un exemple).

## Avant une ouverture publique

Les plafonds valent par instance : le même manque que pour camptocamp (limite par adresse ou anti-robot, `demandes-en-attente.md` 3.4). N'importe qui peut épuiser les 1 000 demandes par jour en variant les positions.
