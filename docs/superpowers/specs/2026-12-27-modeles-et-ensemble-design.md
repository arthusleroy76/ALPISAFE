# Modèles à maille fine et écart entre scénarios (27/12/2026)

Recherche : `2026-12-27-sources-meteo-modeles.md`, section 1. Aucun nouvel écran : le comparateur et l'onglet Météo existants.

## Modèles à maille fine

Un interrupteur « Modèles à maille fine (33 h à 5 jours selon le modèle) » dans le comparateur : il remplace les quatre modèles au lieu de les compléter, parce que neuf colonnes ne se lisent pas sur un téléphone. Quatre modèles restent le choix par défaut. Chaque groupe est demandé au clic, puis gardé.

| Modèle | `models=` | Maille, portée | Heure du calcul (`meta.json`) |
|---|---|---|---|
| AROME HD (Météo-France) | `meteofrance_arome_france_hd` | 1,5 km, 2 jours | même nom |
| ICON-CH1 (MétéoSuisse) | `meteoswiss_icon_ch1` | 1 km, 33 h | même nom |
| ICON-CH2 (MétéoSuisse) | `meteoswiss_icon_ch2` | 2 km, 5 jours | même nom |
| ICON-D2 (DWD) | `icon_d2` | 2,1 km, 48 h | `dwd_icon_d2_native` |
| ICON-2I (ItaliaMeteo-ARPAE) | `italia_meteo_arpae_icon_2i` | 2 km, 3 jours | même nom |

Une case vide dit pourquoi : « hors portée du modèle », « non fourni par ce modèle » (neige d'AROME HD), ou « — » avec « ne couvre pas ce point » dans l'en-tête de la colonne. Jamais zéro.

**Hors zone, observé le 27/12/2026** : un seul modèle demandé répond HTTP 400 « No data is available for this location » ; parmi plusieurs, les modèles hors zone disparaissent de la réponse (HTTP 200) ; s'il n'en reste qu'un, ses clés perdent le suffixe du modèle. Pour toujours savoir qui a parlé, `ecmwf_ifs`, mondial, est ajouté à la demande fine et jamais affiché.

**Coût** (`X-RateLimit-Cost` relevé) : 2,4 appels par clic pour les modèles fins (6 modèles, 4 valeurs, 5 jours). La demande des quatre modèles sur 7 jours reste à 1,6 d'après la recherche.

L'isotherme 0 °C n'est pas comparée par ce tableau : rien à écrire « non fourni » ici.

## Écarts

Sous le choix de la valeur, une phrase sur l'heure du jour où les modèles affichés s'éloignent le plus : « les modèles divergent (de X à Y) » au-dessus de `SPREAD_THRESHOLDS`, sinon « écart faible entre les modèles (de X à Y) ; ils peuvent se tromper ensemble ». Rien n'est dit avec moins de deux valeurs.

## Écart entre les scénarios

Bloc replié dans « À approfondir » (carte) et sur `/fr/meteo`, au clic : `ensemble-api.open-meteo.com/v1/ensemble`, `models=icon_eu`, `wind_gusts_10m,precipitation`, 5 jours. **Coût relevé : 8 appels.** Par jour : la rafale la plus forte et le cumul de chaque scénario, puis les 10e et 90e centiles (« 8 scénarios sur 10 entre… ») et les extrêmes. Une journée incomplète ne donne rien. Mention fixe : « Un écart entre scénarios n'est pas une probabilité vérifiée : les scénarios peuvent se tromper ensemble. » Ni pourcentage, ni indice de confiance, ni moyenne. Previous Runs n'est pas affiché.

ICON-EU-EPS : environ 6,5 km, 40 membres, 5 jours, toutes les 6 heures (https://open-meteo.com/en/docs/ensemble-api, lu le 27/12/2026). La réponse ne porte pas l'heure du calcul : elle est lue dans `data/dwd_icon_eu_eps_native/static/meta.json`, sans coordonnées.

`NEXT_PUBLIC_OPEN_METEO_ENSEMBLE_URL=off` retire le bloc et l'hôte de la CSP.

## Reste

Offre payante : l'API Ensemble n'est pas dans la formule Standard d'Open-Meteo (recherche du 27/12). Essai sur un vrai téléphone et sur Safari non fait.
