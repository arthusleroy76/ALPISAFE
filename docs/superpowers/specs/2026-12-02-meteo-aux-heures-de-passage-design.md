# Météo aux heures de passage (note courte)

Date : 2 décembre 2026. Suite du sprint 3 (météo d'un point).

**But** : lire la prévision à l'heure où l'on passera à chaque point de passage.
**Choix de la personne (2/12)** : une seule prévision, celle du point choisi (un seul envoi de coordonnées), plutôt qu'une prévision par point de passage. Écartée : une demande par point (plus de coordonnées envoyées, plus de quota).
**Conception** : `zonedTime` lit jour + heure de départ + minutes écoulées dans le fuseau du point ; `passageForecast` prend l'heure de prévision la plus proche, à 30 min près, sinon « hors de la prévision » ; `passageOf` rassemble date, départ et minutes de chaque point depuis l'horaire existant. Affichage : tableau « Aux heures de passage » dans la prévision (étape Conditions et onglet Météo).
**Contre-objectifs** : pas de verdict ; le texte dit que la prévision est celle du point choisi, pas celle du point de passage, et que les heures sont estimées. Sans date, sans heure de départ ou sur plusieurs jours : aucune heure.
**Limites** : le fuseau est celui du point météo, supposé le même que celui de la sortie.
