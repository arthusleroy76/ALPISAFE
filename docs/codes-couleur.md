# Codes couleur des cotations

**23/12/2026 : les crans passent en gris** avec la palette « Nuances de gris » (demande de la personne). Le principe de l'option B ne change pas : une seule teinte, qui se renforce avec la place du degré. L'accueil garde le bleu ardoise. Inchangé avec « Braise » (26/12/2026).

30/11/2026. **Option B validée par la personne (« B, bleu ardoise ») et appliquée** : onglet « Sortie », comparaison et fiche. La teinte la plus pâle du thème clair a été légèrement foncée (`#5f80aa`) pour garder un contraste d'au moins 3:1 dans les trois directions (`src/ui/tests/tokens.test.ts`). Les crans apparaissent dès qu'un degré est reconnu, même si sa source reste « à vérifier » ; ils restent absents pour « non coté » ou un degré non reconnu. La FFRandonnée suit le même code (proposition non contredite) ; ses couleurs ne sont pas reprises.

Maquette avec exemples, clair et sombre : [maquettes/codes-couleur.html](maquettes/codes-couleur.html).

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
