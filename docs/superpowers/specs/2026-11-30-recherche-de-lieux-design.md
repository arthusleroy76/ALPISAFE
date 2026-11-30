# Recherche de lieux (30/11/2026)

Cahier des charges §4 : « ajoute recherche ». Demande de la personne : « continue dans l'ordre alors ».

## Sources retenues (conditions : `../../sources-et-licences.md`)
- France alpine : géocodage de la Géoplateforme IGN, index `poi`, neuf départements.
- Tout l'arc alpin : Photon (données OpenStreetMap), emprise fixe.
Écartés : Nominatim public (autocomplétion interdite, 1 requête/s pour toute l'application), swisstopo (Suisse seule).

## Choix
- La personne choisit la source ; jamais d'envoi aux deux à la fois, ni de bascule silencieuse.
- Envoi seulement au lancement (pas d'autocomplétion), annoncé avant : texte envoyé et à qui. Ni position ni trace ; emprise et départements identiques pour tout le monde.
- Huit résultats au plus, avec type, commune et département ou pays. Commerces, bureaux et panneaux d'OpenStreetMap écartés.
- Résultat choisi : carte recentrée, repère nommé, mention « ni un itinéraire ni un accès vérifié ». Rien n'est enregistré.
- États dits en clair : saisie trop courte, rien trouvé (avec la couverture), service saturé, service muet.
- Place : onglet « Massifs » renommé « Lieux », recherche au-dessus des massifs (pas de cinquième onglet sur téléphone).

## À valider par la personne (sans bloquer)
Le nom de l'onglet et la forme du repère. Avant une ouverture publique : garder Photon public ou héberger une instance.
