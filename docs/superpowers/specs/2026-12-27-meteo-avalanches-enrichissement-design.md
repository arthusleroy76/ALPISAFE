# Météo et avalanches : état des lieux et programme d'enrichissement (27/12/2026)

Réponse au prompt de la personne du 27/12/2026 (« évolution complète des outils météo et avalanches : recherche, collecte, intégration, intelligence artificielle »). La consigne première : enrichir les outils existants, jamais un second tableau de bord. Ce document dit ce qui existe, ce qui a été vérifié, ce qui part en lot, ce qui est écarté et pourquoi, et ce qui attend la personne.

**État au 28/12/2026** : les lots A à G et le lot 1 des observations sont en ligne (tableau de la partie 4). La partie 1 décrit le site avant ces lots.

Recherches détaillées, pages lues et dates : `2026-12-27-sources-avalanche-europe.md` et `2026-12-27-sources-meteo-modeles.md`. Conception des observations terrain : `2026-12-27-observations-terrain-design.md`.

## 1. Ce qui existe déjà (audit du 27/12/2026)

**Collecte.** Un registre des fournisseurs (`src/shared/providers/index.ts`, une entrée par service, `off` coupe, variables `NEXT_PUBLIC_*` lues au build) et des relais serveur par source (`avalanche-server.ts`, `bra-server.ts`, `snow-server.ts`, `nivo-server.ts`, `webcams-server.ts`, `hydro-server.ts`) qui gardent chaque réponse en mémoire dix minutes (liste des stations : une heure), retiennent un échec une minute, renvoient un statut (`ok`, `failed`, `none`, `invalid`, `busy`, `outside`) et la date de réception `receivedAt`. Aucune coordonnée n'est envoyée aux services relayés. Open-Meteo et MétéoSuisse sont lus par le navigateur. Aucune tâche planifiée, aucun historique stocké, aucune table météo dans Supabase.

**Sources branchées.** Open-Meteo (prévision horaire, quatre modèles comparés, étages d'altitude, altitude libre, nuages, CAPE, limite pluie-neige, vent à 700 hPa), DWD WMS (pluie, neige, vent, température animés), RainViewer (radar), EUMETView (nuages Meteosat), bulletins Météo-France (35 massifs, toutes les rubriques), SLF (Suisse), Euregio et Carinthie (CAAML v6), stations SLF, postes nivo-météo de Météo-France, stations MétéoSuisse, Hub'Eau, webcams Windy, liens vers CLPA, EPA, ANENA et data-avalanche.

**Écrans.** Onglet Météo et page `/fr/meteo` (prévision, comparateur, étages, altitude libre, neige au sol et mesures de stations, webcams), page `/fr/meteo/avalanche` (bulletin unique, croisement avec la trace, avalanches passées), couches météo de la carte, pages massifs, alertes locales (suivi gardé sur l'appareil), synthèse de la sortie.

**Limites repérées le 27/12/2026, avant les lots.** Pas de bulletin pour l'Italie hors Euregio, l'Espagne, la Slovénie, la Bavière et l'Autriche hors Tyrol et Carinthie ; pas de station de mesure en Autriche ni en Italie ; aucune avalanche observée ; pas de neige vue du satellite ; comparateur limité à quatre modèles ; pas d'incertitude d'ensemble ; pas d'historique ; pas d'observation d'usager ; pas de page de santé des sources ; `docs/safety-policy.md` ne connaissait que quatre états de donnée.

## 2. Sources vérifiées le 27/12/2026 et décision

| Source | Licence lue | Décision |
|---|---|---|
| AINEVA, six régions italiennes (CAAML v6, français) | CC BY 4.0 | **Lot A**, reprendre dans le bulletin unique |
| Val d'Aran, Lauegi (CAAML v6) | CC BY 4.0 | **Lot A** |
| Stations du Tyrol (Land Tirol, 140 stations LWD Tirol) | CC BY 4.0 | **Lot B**, reprendre dans « Neige au sol et mesures de stations » |
| NASA GIBS, indice de neige VIIRS NOAA-20 (tuiles journalières) | ouverte, mention demandée | **Lot C**, couche « Neige vue du satellite » |
| Avalanches observées, `avalanche.report/api/incidents` (Tyrol, Bolzano, Trente, Carinthie) | CC BY 4.0 | **Lot D**, reprendre sans aucune donnée de personne |
| Open-Meteo : AROME HD, ICON-CH1, ICON-CH2, ICON-2I, Ensemble | CC BY 4.0 ; gratuit non commercial | **Lot E**, comparateur et fourchette d'ensemble au clic |
| GeoSphere Austria, stations TAWES (CC BY 4.0, 240 appels/h) ; Bolzano (CC0) ; ARPA Piémont (CC BY 4.0) ; Meteotrentino (CC BY 4.0) | lues | **Lot F**, relais avec garde, même affichage que les autres stations |
| Contours des micro-régions EAWS | CC0 1.0 | déjà dans `eaws-regions.json`, complété au besoin |
| SLF, accidents depuis 1970 (envidat) | CC BY | plus tard, historique |
| Météo-France : Vigilance, Package Observations, radar | Licence Ouverte 2.0 | après abonnement de la personne sur le portail (`demandes-en-attente.md` 1.10) |
| AEMET (Pyrénées espagnoles) | réutilisation avec « Fuente: AEMET » | après clé demandée par la personne |

**Écartées, avec la raison.** Agrégat `static.avalanche.report/eaws_bulletins/` : la page Open Data exclut les bulletins des autres services. LAWIS : service arrêté. Autriche hors Tyrol et Carinthie, Bavière, Aragon : aucune licence propre ou conditions contradictoires, lettres à écrire (`docs/demandes-autorisation.md`). Slovénie et Catalogne : réutilisables mais hôte ou documentation à faire confirmer. Copernicus HR-WSI : compte probable, WMS en 403. Previous Runs d'Open-Meteo : les sauts entre échéances renseignent mal sur l'incertitude (ECMWF), à ne pas afficher. Assemblages `metno`, `knmi`, `dmi`, `geosphere_seamless` : répondent hors de leur domaine avec un autre modèle sans le dire. GeoSphere INCA v1 et AROME v1 : arrêtés ou figés, viser les v2. Meteostat, ECMWF Open Data, ERA5 : sans apport par rapport à Open-Meteo. Blitzortung : conditions contradictoires. Vénétie, Vallée d'Aoste, Andorre : pas d'API, relier.

## 3. Règles d'affichage (avis de `mountain-expert`, 27/12/2026)

| Nature | Libellé | Toujours avec |
|---|---|---|
| Bulletin | « Bulletin officiel de <service> » | zone, validité, lien |
| Station | « Mesuré à <station> » | altitude, heure, distance |
| Modèle | « Prévu par <modèle> » | altitude de la maille, heure du calcul |
| Ensemble | « Prévu : de X à Y selon les scénarios du modèle » | nombre de membres ; jamais un pourcentage tiré d'un comptage de membres |
| Calcul maison | « Calculé par AlpiSafe » | méthode |
| Satellite | « Vu par satellite le <date> » | part masquée par les nuages ou sans image |
| Usager | « Signalé par un usager, non vérifié » | date, heure, lieu, altitude, orientation, mode d'observation |

Le bulletin vient en premier, les blocs restent séparés, une observation ne corrige jamais le bulletin. Jamais : degré déduit, moyenne ou maximum de degrés entre bulletins, indice de risque ou de confiance fabriqué, moyenne de modèles présentée comme la prévision, « aucune avalanche » quand personne n'a signalé, valeur interpolée appelée « mesurée ». Divergence entre modèles : « les modèles divergent (de 40 à 85 km/h) » ; accord : « écart faible entre les modèles ; ils peuvent se tromper ensemble ». Seuils de divergence : ceux de `levels.ts` (`SPREAD_THRESHOLDS`, fixés par AlpiSafe), à étendre à la limite pluie-neige (300 m) et au cumul journalier (5 mm), réserves dites à l'écran.

## 4. Lots

Chaque lot : une branche `meteo/<sujet>`, un agent, une PR, fusion sur l'accord de la personne. Trois agents au plus en parallèle.

| Lot | Branche | Contenu | Dépend de |
|---|---|---|---|
| A | `meteo/bulletins-aineva-aran` | Six régions AINEVA et Val d'Aran dans le bulletin unique, choix d'après le point, « expiré » affiché, attribution | rien |
| B | `meteo/stations-tyrol` | Stations LWD Tirol dans les mesures de stations, relais 10 min | rien |
| C | `meteo/neige-satellite` | Couche VIIRS sur la carte, cinq derniers jours, légende honnête sur les nuages | rien |
| D | `meteo/avalanches-observees` | Avalanches signalées aux services (Euregio, Carinthie) sur la page Avalanche et la carte : date, lieu et sa précision, altitude, orientation, type, taille, déclenchement, lien ; rien sur les personnes | A fusionné (mêmes écrans) |
| E | `meteo/modeles-et-ensemble` | AROME HD, ICON-CH1/CH2, ICON-2I dans le comparateur et l'altitude libre ; fourchette d'ensemble au clic (une ou deux variables, 16 à 20 appels comptés) ; absence d'isotherme chez Météo-France et ECMWF dite | rien |
| F | `meteo/stations-autriche-italie` | GeoSphere TAWES, Bolzano, Piémont, Trentin dans les mesures de stations | B fusionné (même composant) |
| G | `meteo/sante-des-sources` | Page `/fr/sources` enrichie d'un état par relais (dernière réponse, âge, statut, source éteinte ou non), sans stockage, hors index ; aide partagée `keep` pour les relais | rien |
| H | observations terrain | Conception à part, lots après décision de la personne (Supabase Pro, DPA, modération) | la personne |

**Ce qui est en ligne** (dates de fusion dans `main`, heure de Paris). La conception de chaque lot fait foi sur le détail et ses limites.

| Lot | PR | En ligne le | Écart avec le tableau ci-dessus | Conception |
|---|---|---|---|---|
| A | 130 | 27/12/2026 | Extraits de la préparation, synthèse, croisement avec la trace et alertes ne lisent pas encore ces bulletins | `2026-12-27-bulletins-aineva-aran-design.md` |
| B | 132 | 28/12/2026 | Livré dans la même PR que F | `2026-12-27-stations-tyrol-design.md` |
| C | 133 | 28/12/2026 | Six jours (de J-5 à J), dans « Météo animée » | `2026-12-27-neige-satellite-design.md` |
| D | 134 | 28/12/2026 | Aucun | `2026-12-27-avalanches-observees-design.md` |
| E | 131 | 27/12/2026 | ICON-D2 ajouté ; modèles fins dans le comparateur seulement, pas dans l'altitude libre ; ensemble ICON-EU, 8 appels par clic | `2026-12-27-modeles-et-ensemble-design.md` |
| F | 132 | 28/12/2026 | Aucun | `2026-12-27-stations-autriche-italie-design.md` |
| G | 135 | 28/12/2026 | Aide partagée (`kept.ts`) utilisée par les relais des lots B et F ; les relais plus anciens gardent la leur | `2026-12-27-sante-des-sources-design.md` |
| H, lot 1 | 136 | 28/12/2026 | Carnet gardé sur l'appareil, sans compte ni envoi ; lots 2 et 3 non commencés | `2026-12-27-carnet-observations-design.md` |

Non vérifié pour l'ensemble : vrai téléphone, Safari, lecteur d'écran, état des sources avec les vraies clés.

## 5. Ce que « l'IA qui cherche en continu » veut dire ici

AlpiSafe n'embarque aucun modèle de langage : un appel payant par visiteur contredirait le budget à zéro, et aucun mécanisme réel « n'apprend » dans le site. Ce qui existe et se répète : le cycle de recherche décrit dans la skill `verifier-une-source` (lire, remplir la grille, décider, écrire au registre), mené par un agent à chaque lot. Pour le rendre régulier, une tâche planifiée Claude (hebdomadaire) peut relire le registre, chercher les sources manquantes, tester les adresses et écrire une proposition datée dans `docs/superpowers/specs/` ; elle ne branche rien seule. Sa création est une décision de la personne. Comparer prévisions et mesures : possible sans stockage avec les stations déjà relayées et l'API Historical Forecast d'Open-Meteo ; à concevoir maintenant que le lot E est en ligne, avec un écart affiché, jamais un classement des modèles.

## 6. Ce qui dépend de la personne

- Offre payante Open-Meteo avant toute ouverture publique (Standard exclut Ensemble et Previous Runs ; Professional les inclut ; montants à lire sur la page tarifs, non affichée sans JavaScript).
- Abonnement gratuit au « Package Observations » et à la Vigilance de Météo-France, sur le portail, avec le compte existant.
- Clé AEMET par courriel, pour les Pyrénées espagnoles.
- Lettres : Autriche hors Tyrol et Carinthie, Bavière, Aragon ; courriels : ARSO (Slovénie), ICGC (Catalogne).
- Observations terrain, lots 2 et 3 : Supabase Pro, DPA, confidentialité relue, personne qui modère.
- Tâche planifiée de veille des sources : oui ou non.
