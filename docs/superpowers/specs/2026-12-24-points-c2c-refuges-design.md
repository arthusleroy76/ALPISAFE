# Points d'eau, passages délicats, points de passage et fiche camptocamp (24/12/2026)

## Sources relues le 24/12/2026

- refuges.info, https://www.refuges.info/api/doc/ : la page ne donne que trois numéros de `type_points` (7, 9, 10). Vérifiés sur le service : 23 « point d'eau », 3 « passage délicat ». `detail=complet` renvoie, dès la liste, la date de modification, l'accès et les remarques. Licence CC BY-SA 2.0, service bénévole, aucun quota publié.
- camptocamp : types de points lus dans https://github.com/c2corg/v6_common (`attributes.py`), essais sur `/waypoints`, `/waypoints/{id}` et `/document/{id}/history/fr`. Un `wtyp` inconnu est ignoré sans erreur. Conditions d'API et licences : `sources-et-licences.md`.

## Ce qui est affiché

- refuges.info : une seconde demande sur le même rectangle que les hébergements (types 23 et 3), 200 points au plus. Liste à part, fiche repliée avec date, texte, lien et « Voir sur la carte ». Limite écrite : un point d'eau peut être sec ou gelé, un passage délicat absent ne veut pas dire qu'il n'y en a pas.
- camptocamp, points de passage (`hut`, `gite`, `shelter`, `bivouac`, `waterpoint`, `access`) : sur un bouton à part, autour du centre (8 km) ou le long de la trace (3 km), 100 au plus, par le relais (`?points=`, `?point=`), mêmes limites (30 demandes par minute, une heure en mémoire ; une fiche en coûte deux). Jamais fusionnés avec refuges.info.
- Fiche d'itinéraire camptocamp : résumé, description, remarques, matériel, pente, durée en jours, altitude basse, dénivelé négatif et des difficultés, type, matériel de glacier, remontée. Balisage retiré, jamais interprété ; textes repliés ; rien de tout cela n'entre dans le GPX.

## Écarté

- `calculated_duration` (estimation automatique, déjà jugée non fiable), `quality` (note de complétude, lisible comme un verdict), `external_resources` et `route_history` (liens et récit d'ouverture), `configuration` et `rock_types`, téléphone du gardien (`phone_custodian`, personnel), images, sorties (CC BY-NC-ND).
- Les fiches camptocamp n'ont pas de champ « eau » pour un refuge : seuls les textes en parlent.
- Types `camp_site` et `base_camp` : hors de la demande.

## Point ouvert

La lettre du 14/12 à camptocamp disait qu'AlpiSafe ne copiait « ni description, ni remarques, ni matériel ». La licence CC BY-SA et les conditions d'API du 19/12 le permettent avec attribution ; l'association n'a pas encore répondu. À dire dans la prochaine lettre, ou à retirer avant fusion.
