# Page « Préparer la météo d'une sortie en montagne » (17/12/2026)

Demande (17/12/2026) : suite du prompt maître, sprint 7. Choix de la personne : « Page outil météo », puis « Oui, construis » sur la conception ci-dessous.

## Pourquoi
Troisième ressource du sprint 7, après `/fr/climat/glaciers-suisses` et `/fr/outils/gpx`. Elle décrit avec une page lisible sans JavaScript ce que l'onglet Météo fait déjà. Elle n'annonce rien qui n'existe pas. Limite : `seo-strategy.md` ne note aucune recherche météo ; la page n'est pas tirée d'une recherche relevée.

## Ce que la personne voit
URL stable : `/fr/outils/meteo-montagne`. Page de texte statique, gabarit `TextPage`, comme `/fr/outils/gpx`.

1. Titre et introduction : préparer la météo d'une sortie (prévision d'un point, comparaison de quatre modèles, météo aux heures de passage, cartes animées et radar). Bouton vers l'onglet Météo de `/fr/carte`.
2. Comparer les modèles : DWD (ICON), Météo-France (AROME, ARPEGE), MétéoSuisse (ICON-CH), ECMWF (IFS), avec maille et portée reprises de `2026-12-14-comparaison-modeles-meteo-design.md`. L'écart entre modèles montre une incertitude ; aucun n'est désigné comme le bon, rien n'est moyenné ni classé ; « n. f. » quand un modèle ne fournit pas la valeur.
3. Ce qu'une prévision ne dit pas : valeur à la maille, pas sur une crête (`WEATHER_LIMITS`) ; radar masqué dans les vallées alpines ; une fenêtre météo n'est pas un feu vert.
4. Ce qui part de l'appareil : le point arrondi, au clic seulement ; la trace reste sur l'appareil (textes repris de l'application).
5. Sources et licences : Open-Meteo (CC BY 4.0) et chaque producteur, DWD (CC BY 4.0), RainViewer. Liens vers Sources, Sécurité, page GPX.

## Technique
- Textes dans `fr.ts`. Chaque affirmation renvoie à une fonction ou un texte existant.
- Métadonnées, canonique, `BreadcrumbList` (Accueil → la page), sitemap, lien en pied de page (bloc « À propos »).
- Si `providers.weather.enabled` est faux : la page répond 404 et sort du sitemap. Les cartes animées et le radar ne sont cités que si leur service est branché.
- Pas de capture d'écran, pas de `HowTo`.

## Approches écartées
- Texte ajouté dans `/fr/carte` : application plein écran.
- Une page par fonction météo : pages minces.

## Hors champ
Captures, traductions, couche nuages (aucune prévision de nébulosité publiée par le service de cartes du DWD, relevé du 17/12).
