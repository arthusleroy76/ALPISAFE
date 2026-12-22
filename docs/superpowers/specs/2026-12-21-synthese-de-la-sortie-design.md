# Synthèse de la sortie (lot 1 du suivi du questionnaire)

Date : 21 décembre 2026. Besoin le plus demandé de l'enquête (`docs/analyse-questionnaire-2026-12.md`, § 1.8, 2, 6, 7) : 84 % veulent la météo et les conditions centralisées, 41 % consultent au moins quatre sites pour une sortie. Proposition de valeur : « toutes les infos au même endroit, chacune avec sa source et sa date ; ce qu'on sait, ce qu'on ne sait pas, ce que tu dois vérifier ».

## Ce qui est construit
Un bloc **Synthèse** en tête de l'onglet Préparer (au-dessus des étapes), dès qu'une trace est chargée. Six rubriques, chacune avec son état (« Chargé », « Non chargé », « Rien trouvé », « Périmé »), sa source et ses dates :
1. **Météo aux heures de passage** : point demandé, date de la demande, derniers calculs des modèles ICON, nombre de passages couverts, avertissement après trois heures.
2. **Bulletin d'avalanche** : France (massif choisi dans le bloc), SLF, Euregio. Niveau, diffusion, validité, altitudes et orientations **citées par le bulletin**, puis altitudes de la trace (fichier) et versants à 25° ou plus sous la trace (modèle de relief, `aspect.ts`), côte à côte, avec « à croiser toi-même ». Aucun recoupement calculé, aucun verdict. Bulletin absent : « aucun bulletin pour ce point », jamais comblé. Périmé : dit, et ni niveau ni détail repris.
3. **Refuges de la sortie** : ceux déjà ajoutés (refuges.info, date de la copie).
4. **Webcams proches** : nombre, date de l'image la plus récente, lien vers Explorer.
5. **Récits et retours** : liens seulement, vers la fiche camptocamp si l'itinéraire en vient, sinon une recherche générique. Aucune date inventée.
6. **Ce qu'AlpiSafe ne sait pas** (état de l'itinéraire, hauteur de neige mesurée, refuges, accès) et **À vérifier par toi** (la liste du Briefing).

## Décisions
- **Briefing réutilisé, pas dupliqué** : `buildBriefing` fournit déjà « À vérifier » ; la Synthèse l'appelle et ne le recalcule pas. Le Briefing (étape Fiche : glaciers, relecture finale) reste ce qu'il est : il porte sur des données locales, la Synthèse sur des données chargées. Les fusionner mêlerait deux moments (préparer / relire avant de partir).
- **Aucun nouveau fournisseur ni hook** : les hooks `useWeather`, `useAvalanche`, `useFrenchAvalanche`, `useWebcams` restent dans `MapExplorer` et sont passés à la Synthèse. Seul ajout : `weather.ask(at?)` accepte un point, pour choisir et demander dans le même geste.
- **Confidentialité** : rien ne part avant le clic sur « Rassembler les infos ». Le bouton lance les mêmes demandes que les boutons existants : météo (départ de la trace, arrondi à 11 m comme aujourd'hui), webcams (départ, arrondi à 1 km), bulletins (zone entière, aucune coordonnée), tuiles de relief (coordonnées de tuiles seulement). Le texte le dit. Une ligne non chargée l'écrit.
- **Orientations sous la trace** : calculées à la demande par `src/lib/track-aspects.ts` avec les tuiles de relief déjà utilisées (`terrain-sampler.ts`, `loadTiles` exporté). Points tous les 100 m (élargis sur une longue trace), pente de Horn sur 4 voisins à 15 m, pente à 25° ou plus (`ASPECT_MIN_SLOPE`), un versant est cité dès un point (un couloir court ne doit pas disparaître). Un résultat vide se dit « non repéré par ce calcul », jamais « aucun versant » : le calcul ne voit ni un couloir court ni les pentes au-dessus de la trace, et la ligne le dit.
- **Fiche imprimable** : `buildSheet` reçoit `synthesis` facultatif ; sans lui la fiche reste identique à l'octet. La fiche dit « fait à partir de ce qui était chargé à l'écran ».
- **Domaine pur** : `src/domain/outing/synthesis.ts` (aucun React, aucun réseau), testé ; le composant ne fait que brancher les hooks.

## Corrections après relecture (21/12)
Webcams : une recherche faite ailleurs pour un autre centre ne s'affiche plus comme celle du départ (le hook garde le centre demandé) ; limite de débit dite comme telle ; météo de plus de 3 h « Périmée » ; bulletins dits « du point de départ seulement » ; seuil lu dans `ASPECT_MIN_SLOPE` ; destinataires nommés dans le texte du bouton (Open-Meteo, Météo-France, SLF, Euregio, Windy, Mapterhorn) ; le point météo choisi dans Conditions est remplacé, et le texte le dit.

## Contre-objectifs
Pas de « sûr », de feu vert, de score ni de classement ; pas de chevauchement calculé entre bulletin et trace ; aucun récit recopié (camptocamp sorties : CC BY-NC-ND) ; aucun conseil.

## Restes
- Calcul des orientations hors du thread principal ou par tranches (worker de relief) : non fait, il tourne sur le thread principal à la demande ; à faire si une grande trace gèle l'écran.
- Hauteur de neige mesurée : lot à venir (la ligne dit déjà qu'elle n'existe pas).
- Seuil « information ancienne » des récits : lien seulement tant que la date n'est pas lue.
- Vue sur de vrais appareils et sur imprimante : non faite.

## Repliable (22/12/2026)

Dépliée au-dessus de la barre d'étapes, la synthèse faisait 1310 px à 1440×900 et repoussait la barre à 1576 px du haut. Elle est maintenant un bloc repliable, fermé par défaut, placé sous la barre d'étapes : un bouton (`aria-expanded`, 44 px) dont le résumé dit l'état en mots (« · 3 rubriques non chargées », puis « dernière demande le JJ/MM à HH:MM » après un clic sur « Rassembler les infos »). Il reste ouvert d'une étape à l'autre pendant la session. Contenu, sources, dates et limites inchangés ; la fiche imprimable n'est pas touchée.
