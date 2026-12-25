# Bulletin d'avalanche français complet (24/12/2026)

## Demande

Afficher tout le contenu du BRA de Météo-France, pas seulement les degrés et les textes de synthèse (lot 1 de `avalanche-france-couverture.md`). Aucune nouvelle source ni nouvelle demande : tout vient du XML déjà reçu par le relais.

## Rubriques ajoutées

| Rubrique à l'écran | Champs XML | Présentation |
|---|---|---|
| Situations avalancheuses typiques | `STABILITE/SitAvalTyp` | Pictogramme AlpiSafe et mots de Météo-France, avant le texte de stabilité |
| Neige fraîche | `NEIGEFRAICHE` (`SS24Min`, `SS24Max`, `RR24`) | Tableau par jour, cumul en 24 h à 6 h, « analyse » ou « prévision » ; pluie en mm quand elle est publiée |
| Épaisseur de neige hors-piste | `ENNEIGEMENT` | Altitude de la neige continue, puis tableau par altitude et versant |
| Qualité de la neige | `QUALITE/TEXTE` | Texte reproduit |
| Météo du bulletin | `METEO` | Tableau nuit, matin, après-midi, soir |
| Degré maximal des sept derniers jours | `BSH/RISQUES`, `BSH/NEIGEFRAICHE` | Tableau par jour |

`RR24` n'est pas décrit dans la notice technique. Il est lu comme la pluie en mm d'après la légende du graphique du PDF officiel (« Neige (cm) / Pluie (mm) »), comparée au XML de Capcir-Puymorens du 23/12/2026.

Non repris : images, météo et enneigement des jours passés (`BSH/METEO`, `BSH/ENNEIGEMENTS`), `TexteMeta`.

## Règles

- Chaque rubrique est facultative. Absente ou illisible, elle ne s'affiche pas et le bulletin reste lisible. Valeur vide, -1 ou hors bornes : « non publié ». Code de situation ou de temps inconnu : rien n'est deviné.
- « Prévision » : jour de la ligne postérieur au jour de `DATEBULLETIN`, tel qu'écrit (heure de Paris).
- `PLUIENEIGE="-1"` : « temps sec ». Direction du vent : celle d'où il vient ; « Vrb » ou « _ » : « variable ».
- Une réserve accompagne la neige fraîche et les épaisseurs : estimation pour tout le massif, pas une mesure à un endroit précis.
- L'extrait gardé avec la sortie, la fiche imprimée et le croisement avec la trace ne changent pas.

## Code

`domain/avalanche/bra-details.ts` (lecture des rubriques), `bra-read.ts` (lecture commune des valeurs), champ facultatif `Bra.details`, `components/map/BraDetails.tsx`, styles `.bra-*`.
