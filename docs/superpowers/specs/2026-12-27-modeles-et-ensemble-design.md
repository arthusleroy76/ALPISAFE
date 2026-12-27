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

## Écarts (avis de `mountain-expert`, 27/12/2026)

**Température et rafales**, heure par heure : la phrase porte sur l'heure où les modèles s'éloignent le plus et dit combien de modèles affichés y ont une valeur : « les modèles divergent (de X à Y) » au-dessus des seuils d'affichage, sinon « écart faible entre les N modèles sur M… ; ils peuvent se tromper ensemble ». Sous la phrase : « Seuils d'affichage fixés par AlpiSafe : 3 °C et 20 km/h. » Si toutes les heures affichées n'ont pas au moins deux modèles : « Comparaison possible sur N h sur 24 seulement. », la divergence reste dite, jamais « écart faible » ni « du jour ». Raison : la phrase sortait avec deux modèles devant un tableau de cinq colonnes, et parlait du jour quand deux heures sur 24 se comparaient.

**Journée coupée** (le jour en cours ne garde que les heures à venir, ou la prévision s'arrête avant 23 h) : jamais « du jour ». « cumul des N h restantes : de X à Y selon les M modèles », « écart le plus grand des N h restantes » (« affichées » quand c'est la fin qui manque), sans rien ajouter des heures passées. Raison : après les pluies du matin, l'écran annonçait un cumul du jour de 0 mm.

**Valeurs identiques** : aucune heure citée, « les N modèles donnent la même valeur sur les heures comparées (X) ; ils peuvent se tromper ensemble ».

Ces phrases sont construites par `logique/spread-text.ts`.

**Précipitations et neige fraîche** : ni qualificatif ni seuil horaire, seulement l'étendue des cumuls, sur les modèles qui couvrent toute la journée affichée, sinon sur les heures communes, sans combler une heure manquante. Raison : 0,9 cm chaque heure pendant 24 h contre 0 cm donnait « écart faible ».

La comparaison par étages d'altitude garde ses seuils horaires (`modelSpread`), y compris pour les précipitations et la neige : à revoir dans un autre lot.

## Écart entre les scénarios

Bloc replié dans « À approfondir » (carte) et sur `/fr/meteo`, au clic : `ensemble-api.open-meteo.com/v1/ensemble`, `models=icon_eu`, `wind_gusts_10m,precipitation`, 5 jours. **Coût relevé : 8 appels.** Par jour : la rafale la plus forte et le cumul de chaque scénario. Titre sans chiffre, puis « Prévu : de MIN à MAX selon les 40 scénarios du modèle. », puis « Sans les 4 plus bas et les 4 plus hauts : de X à Y. » (un dixième des scénarios, arrondi vers le bas ; valeurs réelles, pas de centile interpolé ; pas de seconde ligne en dessous de dix scénarios). Une journée incomplète ne donne rien. Sous le bloc : « Ces scénarios viennent tous d'ICON-EU : ils ne disent pas l'écart avec les autres modèles. Maille d'environ 6,5 km : ni une crête ni un couloir. » et « Un écart entre scénarios n'est pas une probabilité vérifiée : les scénarios peuvent se tromper ensemble. » Raison (avis du 27/12) : les centiles en tête passaient pour l'étendue de tous les scénarios, et un compte en proportion se lisait comme une probabilité. Ni pourcentage, ni indice de confiance, ni moyenne. Previous Runs n'est pas affiché.

ICON-EU-EPS : environ 6,5 km, 40 membres, 5 jours, toutes les 6 heures (https://open-meteo.com/en/docs/ensemble-api, lu le 27/12/2026). La réponse ne porte pas l'heure du calcul : elle est lue dans `data/dwd_icon_eu_eps_native/static/meta.json`, sans coordonnées.

`NEXT_PUBLIC_OPEN_METEO_ENSEMBLE_URL=off` retire le bloc et l'hôte de la CSP.

## Reste

Offre payante : l'API Ensemble n'est pas dans la formule Standard d'Open-Meteo (recherche du 27/12). Essai sur un vrai téléphone et sur Safari non fait.
