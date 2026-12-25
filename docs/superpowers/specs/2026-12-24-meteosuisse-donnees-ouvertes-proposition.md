# MétéoSuisse, données ouvertes : proposition (24/12/2026)

Rien n’était codé à cette date ; le lot 1 l’est depuis le 25/12 (`2026-12-25-stations-meteosuisse-design.md`). Deux réponses du questionnaire citent MétéoSuisse. Son modèle ICON-CH est déjà branché par Open-Meteo ; ses données ouvertes ajouteraient deux choses qu’Open-Meteo ne donne pas.

Licence : CC BY, sans clé, usage commercial permis, source à citer (`docs/sources-et-licences.md`). Les téléchargements répétés et inutiles y sont exclus.

## Ce qui a été mesuré le 24/12/2026

| | Mesures de stations (`ogd-smn`) | Prévision locale (`ogd-local-forecasting`) |
|---|---|---|
| Contenu | Relevés d’environ 160 stations, toutes les 10 minutes | Environ 5 800 points, 9 jours, heure par heure |
| Fichier utile | Un par station : 16 Ko (`abo`, Adelboden) | Un par paramètre pour toute la Suisse : 33,7 Mo pour celui mesuré |
| Lecture depuis le navigateur | Permise (`access-control-allow-origin: *`) | Trop lourde |
| Apport | Une mesure, pas un calcul | Fourchettes 10 % à 90 % pour vent, rafales, pluie et température |

## Lot 1, conseillé : la mesure de la station la plus proche
Au clic, en Suisse et à ses abords : température, vent et rafales de la station la plus proche, avec son nom, son altitude, sa distance et l’heure du relevé. Pas de relais ni de coût. À prévoir : la liste des stations dans le site, une adresse de plus dans la CSP, une distance maximale au-delà de laquelle rien ne s’affiche. Limite à écrire à l’écran : une station ne dit rien d’une crête voisine.

## Lot 2, à laisser de côté pour l’instant : la prévision locale
Il faudrait un relais qui télécharge plusieurs fichiers de cette taille à chaque publication, les découpe par point et les garde. MétéoSuisse annonce une interface par requête, pas disponible avant la fin de 2026. L’attendre évite ce relais.

## Décision attendue
Faire ou non le lot 1, une fois les branches météo en cours fusionnées.
