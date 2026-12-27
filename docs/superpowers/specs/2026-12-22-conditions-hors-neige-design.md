# Conditions hors neige : débit des cours d'eau et repère de gel (22/12/2026)

Lot 20 du suivi du questionnaire. Besoin : canyonistes, randonneurs et grimpeurs (persona P4, besoin B20) veulent savoir où en est l'eau ; la cascade de glace (P2) veut savoir si le froid a duré. Les réponses libres disent aussi qu'aucun retour récent n'existe pour la glace, et que l'état de la glace est parfois tu pour éviter la foule.

## Sources (méthode `verifier-une-source`, détail dans `docs/sources-et-licences.md`)

| Source | Licence lue (22/12/2026) | Coût | Mode |
|---|---|---|---|
| Hub'Eau, API Hydrométrie (France) | Licence Ouverte Etalab, réutilisation commerciale permise, citer l'auteur (CGU de la page « conditions-generales ») | Gratuit, sans clé, aucun quota publié | Reprendre, par relais serveur |
| OFEV, hydrodaten (Suisse) | Conditions du BAFU (16/09/2019) : valeurs en direct sur compte ouvert par la division Hydrologie, usage commercial permis, 10 minutes entre deux téléchargements. Aucun JSON public | Gratuit, mais compte à demander | Relier ; Demander (`demandes-en-attente.md` 1.8) |
| Vigicrues, vigilance | Etalab 2.0 (mentions légales) ; API v1.1 documentée sans règles d'usage | Gratuit | Relier seulement, couleur non reprise |
| Autriche, Italie | Non lues (recherche web) | | Non branchées |
| Glace, état réel | Aucune source ouverte trouvée | | Recalculer un repère de gel, étiqueté « modèle » ; Relier vers les récits |
| Open-Meteo (repère de gel) | CC BY 4.0, déjà branchée (offre gratuite non commerciale pour le prototype) | Idem | Recalculer |

## Ce qui est fait

- **Stations hydrométriques** : relais `/api/hydro/fr?lat=&lng=` (`src/lib/hydro-server.ts`). Le navigateur arrondit le point à 0,01° avant l'envoi ; le serveur le passe arrondi à Hub'Eau. Stations en service dans 15 km, les trois plus proches (distance calculée par AlpiSafe, la liste de Hub'Eau n'est pas triée), puis dernière hauteur et dernier débit de chacune. Réponse gardée 5 minutes par point arrondi, un échec une minute. Hors du rectangle France et Corse : rien n'est demandé (`out`). Aucune station : `none`, dit tel quel.
- **Affichage** (`src/components/conditions/HydroResult.tsx`) : station, cours d'eau, distance, valeur, date et heure de la mesure (heure de Paris), méthode de la source (« mesurée » ou « calculée »), remarque d'influence de la station recopiée, lien vers la fiche HydroPortail. Mesure « ancienne » après 3 h, valeur cachée après 48 h. Limites écrites en toutes lettres : station en aval, orage en amont, lâchers de barrage non couverts, valeurs brutes, aucune référence pour dire bas ou fort. Lien Vigicrues pour la vigilance.
- **Repère de gel** (`src/domain/conditions/ice.ts`, `FrostResult.tsx`) : température de l'air du modèle (assemblage DWD ICON d'Open-Meteo), `past_days=7`, altitude passée par `elevation`, en sept tranches de 24 h finissant à la demande : minimum, maximum, heures sous 0 °C ; deux phrases de décompte. Étiqueté « calculé d'après un modèle », altitude demandée et altitude retenue côte à côte, jamais un mot sur l'état de la glace. Lien vers les sorties récentes de camptocamp (récits datés).
- **Outil** `/fr/outils/debits-et-glace` : départ par un lieu cherché (IGN ou Photon, comme l'onglet Trace) ou par le premier point d'un GPX (lu sur l'appareil, 2 Mo au plus), altitude facultative. Rien ne part avant un clic.
- Coupe-circuit `NEXT_PUBLIC_HUBEAU_URL=off` ; la page n'existe que si Hub'Eau ou la météo est branché.

## Choix et limites

- Altitude du référentiel Hub'Eau non lue : les valeurs mélangent altitudes et zéros d'échelle (0,819 m pour une station de montagne).
- Rayon de 15 km et trois stations : seuils d'AlpiSafe, pas scientifiques. Le point de l'essai (Écrins, 45,05 N 6,4 E) n'a qu'une station dans ce rayon contre dix à 25 km : la liste peut être mince, et c'est dit.
- Les débits « calculés » viennent d'une conversion de la hauteur par la source ; l'affichage reprend son libellé.
- Pas de bloc Suisse en valeurs : accès sur compte seulement.

## Dans la synthèse de sortie (branché le 27/12/2026)

Le bloc « Débits et repère de gel, à la demande » est replié dans la synthèse de la sortie (`src/features/preparation-sorties/composants/relecture/SynthesisSection.tsx`), sous les rubriques. Il montre `OffSnowConditions` avec le départ de la trace et son altitude dans le fichier. Une autre trace efface les réponses ; replier le bloc ou changer d'étape les garde.

- **Hors de « Rassembler les infos »** : la plupart des sorties n'ont besoin ni d'un débit ni d'un repère de gel. Chaque demande garde donc son bouton, et rien ne part vers Hub'Eau ou Open-Meteo sans lui. Le bloc n'est pas compté dans les « rubriques non chargées ».
- **Limites à côté des valeurs** : le bloc reprend le composant de l'outil, avec ses listes « Ce que ces valeurs ne disent pas » et « Ce que ce repère ne dit pas ».
- **Poids** : le composant n'est téléchargé qu'à l'ouverture du bloc. S'il n'arrive pas (réseau coupé), un message le dit et le reste de la synthèse tient.
- **Liens dans un nouvel onglet**, ici et sur la page de l'outil : dans le même onglet, une préparation pas encore enregistrée serait perdue.
- **Point arrondi** : le repère de gel envoie maintenant un point à quatre décimales (environ 11 m), comme la prévision. Avant, le premier point d'un GPX partait tel quel.
- **Fiche imprimable inchangée** : elle ne reprend ni débit ni repère de gel. Une mesure vieillit en quelques heures.
- **Parcours guidé `/fr/preparer`** : pas de synthèse de la sortie à cet endroit, donc pas de bloc.

## Reste à faire

- Essai sur de vrais téléphones et avec un vrai départ de canyon ; relire les textes avec une personne qui pratique.
- Suisse : demander le compte à l'OFEV (1.8), puis relais de fichiers.
- Autriche (eHYD, WFS annoncé CC BY 4.0) et Italie (régions) : lire licence et fraîcheur avant tout code.
- Vigicrues : lire le schéma `InfoVigiCru.geojson` et ses limites pour afficher la couleur du tronçon, si utile.
- Avant ouverture publique : relire la version en vigueur des CGU de Hub'Eau ; offre payante Open-Meteo (3.1).
