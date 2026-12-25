# Plan de mesure (brouillon du 4/12/2026)

**État : aucune mesure d'audience n'est en place.** Le site n'envoie rien à un outil d'analyse ; la page Sécurité le dit (« ni compte, ni mesure d'audience »). Ce plan décrit quoi mesurer le jour où une mesure sera décidée. **Aucune solution payante ni tierce n'est ajoutée sans accord de la personne.**

## Parcours à mesurer en priorité
« carte ouverte → trace importée → sortie préparée », le temps jusqu'au premier résultat (profil lu) et les causes d'abandon.

## Événements utiles (noms provisoires)
| Événement | Quand | Propriétés autorisées |
|---|---|---|
| `carte_ouverte` | chargement de la carte prête | fond (topo/ign), mode (2d/3d) |
| `bascule_3d` | passage 2D ↔ 3D | mode d'arrivée |
| `trace_importee` | profil affiché | taille en tranches, nombre de segments en tranches, avec ou sans altitude |
| `sortie_preparee` | une étape de Préparer terminée | numéro d'étape, jamais le contenu |
| `bulletin_consulte` | bulletin demandé | pays de la source, résultat (valable, expiré, hors zone, panne) |
| `meteo_demandee` | prévision demandée | résultat (ok, quota, panne) |
| `fiche_exportee` | fiche ou GPX téléchargé | format |
| `partage_demarre` | futur suivi GPS | rien d'autre |
| `annonce_publiee`, `contact_initie` | futures annonces | catégorie seulement |

## Ce qui n'est jamais envoyé
Coordonnées, trace GPX, points de passage, noms de participants, saisies libres, requêtes de recherche, liens privés de suivi, contenu d'une checklist ou d'un sac. Les propriétés sont des catégories ou des tranches, jamais des valeurs précises.

## Règles
- Pas d'outil tiers sur les pages de suivi privé.
- Rétention limitée (à décider ; proposition : 13 mois au plus) ; consentement quand la loi l'exige (à confirmer : une mesure sans cookie et sans identifiant peut en être dispensée selon l'outil et l'autorité ; à vérifier, pas supposé).
- Aucune empreinte, aucun identifiant persistant entre sites.
- Tableau de bord : visiteurs de la carte, taux carte → trace, trace → étape terminée, délai médian jusqu'au profil, erreurs par type (WebGL absent, GPX refusé, service en panne).

## Choix à faire par la personne
1. Outil : mesure maison sans identifiant (compteurs côté serveur, gratuit) ou outil respectueux de la vie privée (offre à étudier, coût à vérifier).
2. Durée de conservation.
3. Faut-il une bannière de consentement (à faire confirmer avant l'ouverture).

## Mise en œuvre prévue
Un module unique `src/shared/analytics/analytics.ts` derrière un drapeau `NEXT_PUBLIC_ANALYTICS` (éteint par défaut), avec test qui vérifie qu'aucune propriété hors liste n'est acceptée.
