# Refuges et cabanes (refuges.info)

## Intention
§5 du cahier des charges : pour les refuges et abris, altitude, ouverture, capacité, services, tarifs, réservation, contacts, accès et date de vérification, **si disponibles**. « Inconnu » n'est ni « ouvert » ni « fermé ». Un refuge ouvert ne rend pas son accès praticable.

## Approches
- **A, à la demande depuis le navigateur — choisie par la personne le 1er/12/2026.** Informations fraîches, code léger ; la zone cherchée part chez refuges.info.
- B, relais serveur avec cache : ménage le service et masque l'adresse IP ; plus de code, serveur obligatoire.
- C, copie versionnée dans le dépôt : rien ne part ; informations qui vieillissent, partage à l'identique à tenir.

## Ce qui est fait
Onglet « Lieux », section « Refuges et cabanes ».
- « Autour du centre de la carte » (8 km) et, avec une trace, « Le long de ma trace » (3 km), distances à vol d'oiseau, calculées sur l'appareil. Seul un rectangle part, jamais la trace.
- Types demandés : refuge gardé, gîte d'étape, cabane non gardée, abri naturel. Pas les points d'eau, passages délicats ni « bâtiments à investiguer ».
- Liste triée par distance : nom, type, altitude, places, état. État vide : « Inconnu ». Un état écrit (« Fermée », « Détruite »…) est recopié tel quel et mis en avant. Zéro place : « 0 indiqué, à vérifier ».
- Fiche à la demande : contacts, accès, remarque et équipements, texte des contributeurs sans balisage, date de dernière modification, lien vers la fiche, « Voir sur la carte » (le repère de la recherche).
- Attribution « © Les contributeurs de Refuges.info », licence CC BY-SA 2.0. Période d'ouverture, tarifs et réservation : pas de champ, dit à l'écran.
- Liste vide : cela ne prouve rien. Liste au plafond (200) : annoncée incomplète. Panne : message et lien vers le site, rien d'affiché à la place.
- Rien n'est gardé après la page. `NEXT_PUBLIC_REFUGES_URL`, « off » retire la section.

## Pas fait
Couche sur la carte, ajout d'un refuge à la sortie ou à la fiche, webcams, autres sources (camptocamp, DATAtourisme, autres pays).

## Avant ouverture publique
Prévenir refuges.info (service bénévole), revoir la charge (relais avec cache), partage à l'identique si des contenus sont copiés dans la fiche exportée.
