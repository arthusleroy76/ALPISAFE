# Heatmap de fréquentation : recherche de source (17/12/2026)

Demande : une couche où les passages les plus empruntés ressortent, comme la heatmap de Strava (prompt maître, §4). Cette note liste ce qui a été lu le 17/12/2026 et ce qui reste à vérifier. Rien n'est branché.

## Conclusion

Aucune source ne peut être branchée aujourd'hui. Deux pistes restent ouvertes, toutes deux plus tard :

1. **Nombre de sorties publiées par itinéraire sur camptocamp** : ce n'est pas une heatmap, mais un indice de fréquentation par itinéraire, déjà relié aux itinéraires que l'app affiche. La licence des sorties n'est pas vérifiée (voir plus bas). À demander à camptocamp, dans la suite de la lettre envoyée le 14/12 (`demandes-autorisation.md`, section 3).
2. **Traces des personnes qui utilisent AlpiSafe** : seulement avec un consentement explicite, agrégées, avec un seuil minimal de passages par case et supprimées avec le compte. Cela dépend de l'ouverture des comptes et d'une page de confidentialité.

## Sources examinées

| Source | Ce qui a été lu | Verdict |
|---|---|---|
| Strava (heatmap, Metro) | Le wiki OpenStreetMap indique une permission limitée au traçage dans OSM ; tout autre usage passe par Strava Metro. La politique d'API limite l'affichage des données d'une personne à cette personne. | Exclue sans accord écrit. |
| Komoot, AllTrails, PeakVisor, Wikiloc, Garmin | Heatmaps propres à chaque application ; aucune licence de réutilisation trouvée. | Exclues. |
| Traces GPS publiques d'OpenStreetMap | Aucune page lue ne donne de licence nommée pour les traces. Les fichiers complets s'arrêtent en 2013 (planet.openstreetmap.org/gps). L'API `trackpoints` sert des emprises de 0,25° et 5 000 points par page (résumé non vérifié mot à mot), et la politique d'usage de l'API la réserve à l'édition, pas à la lecture en masse. Les points d'une zone peu fréquentée peuvent être rattachés à une personne (page « Visibility of GPS traces »). | Non retenue : licence floue, données figées, usage de l'API inadapté, risque pour la vie privée. |
| Articles de recherche sous CC BY (Alpes, 2025-2026) | Les articles sont sous CC BY ; la disponibilité de leurs données n'est pas vérifiée. | Utile pour la méthode, pas comme couche. |
| Sorties de camptocamp | La page « Licences des contenus » n'a pas pu être lue (contenu vide pour l'outil). Les itinéraires sont sous CC BY-SA ; la licence des sorties reste à vérifier. | Piste 1, à confirmer. |

## Règles qui s'appliqueront à toute couche

- Légende visible : une forte fréquentation ne veut pas dire un passage sûr, ni autorisé.
- Date de la donnée affichée.
- Aucune trace individuelle reconstituable : cases agrégées et seuil minimal.

## Pages lues

- https://wiki.openstreetmap.org/wiki/GPS_traces
- https://wiki.openstreetmap.org/wiki/Visibility_of_GPS_traces
- https://osmfoundation.org/wiki/Licence/Contributor_Terms
- https://osmfoundation.org/wiki/Licence/Licence_and_Legal_FAQ
- https://operations.osmfoundation.org/policies/api/
- https://planet.openstreetmap.org/gps/
- https://wiki.openstreetmap.org/wiki/API_v0.6
- https://wiki.openstreetmap.org/Strava
- https://www.strava.com/legal/api_policy
- https://support.alltrails.com/hc/en-us/articles/36898308536852-Community-Heatmaps
- https://peakvisor.com/en/news/trail-heatmap.html
- https://www.camptocamp.org/articles/106728/fr/licences-des-contenus (non lisible par l'outil)
