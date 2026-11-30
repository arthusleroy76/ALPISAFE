# Codes couleur des cotations (à valider)

30/11/2026. **Rien n'est appliqué.** Maquette avec exemples, clair et sombre : [maquettes/codes-couleur.html](maquettes/codes-couleur.html).

## Commun aux trois options
- Le degré reste écrit ; la couleur ne porte jamais seule l'information.
- La place est comptée dans l'échelle choisie (« 5 sur 6 ») : aucune équivalence entre activités.
- « Non coté » et « à vérifier » restent vides, en pointillés.
- Rien ne colore la trace sur la carte (règle de `design-system.md`).
- Emplacements prévus : onglet « Sortie », comparaison des variantes, fiche.

## Options
| | Principe | Pour | Contre |
|---|---|---|---|
| A | Crans neutres, sans couleur | Aucune confusion avec le bulletin d'avalanche ; noir et blanc | Moins repérable ; pas vraiment un « code couleur » |
| **B (recommandée)** | Mêmes crans, bleu ardoise qui se renforce avec la place | Repérable, lisible sans distinguer les couleurs, hors des couleurs d'avalanche | Les nuances voisines se ressemblent : ce sont les crans qui comptent |
| C (déconseillée) | Quatre paliers façon pistes, forme et couleur | Familier | Vert et rouge se lisent comme un état des conditions ; paliers inventés par AlpiSafe |

Les contrastes des crans sur le fond du panneau dépassent 3:1 (mesurés sur les teintes extrêmes de la maquette) ; à passer dans `tests/unit/tokens.test.ts` à l'application.

## Questions
1. Quelle option : A, B ou C ?
2. FFRandonnée colore elle-même ses trois pictogrammes : garder notre code pour toutes les échelles (proposé), ou reprendre leurs couleurs après leur accord ?
