# Recherche de lieux et webcams dans les Pyrénées (23/12/2026)

Aux Pyrénées françaises et en Andorre, le bulletin, la prévision, camptocamp, OpenStreetMap, Hub'Eau, refuges.info et le relief marchaient déjà. Seules la recherche de lieux et les webcams s'arrêtaient aux Alpes. Aucune nouvelle source.

## Recherche de lieux
- Deux demandes par recherche, au même service : Alpes et Pyrénées. IGN : dix départements au plus par demande, Pyrénées 09, 11, 31, 64, 65, 66. Photon : emprise −1,9 à 3,3 E, 42,2 à 43,5 N, Andorre comprise ; une emprise unique aurait ramené tout le sud de la France.
- Fusion (`mergePlaces`) : les noms qui portent tous les mots cherchés passent devant, puis les massifs alternent ; huit résultats au plus. Raison : avec « Vignemale », l'emprise alpine de Photon ne rend que des « Vignale ».
- Un massif sans réponse : les lieux de l'autre restent, avec une mention, et la réponse n'est pas gardée en mémoire. Sans aucun lieu, c'est une panne ou une saturation, jamais « rien trouvé ».
- Coût : deux fois plus d'appels vers l'IGN et Photon.

## Webcams
`askedPoint` accepte les deux emprises de la recherche (`AREA_BOUNDS`).

## Météo
Vérifié le 23/12 sur 42,774 / −0,147 : MétéoSuisse ne couvre pas le point. Dans la demande à quatre modèles, Open-Meteo répond 200 et omet ses colonnes ; le tableau affiche « n. f. » et « Aucune valeur à ce point ». Aucun correctif, un test le fixe.

## Limites
Aucun bulletin d'avalanche pour le versant espagnol. Les titres « Carte des Alpes », les pages massifs et la vue d'arrivée de la carte ne changent pas.
