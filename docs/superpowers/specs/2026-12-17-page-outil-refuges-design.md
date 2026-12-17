# Page outil « Trouver un refuge pour une sortie en montagne » (17/12/2026)

## Intention

Quatrième ressource éditoriale du sprint 7 (SEO). Une page statique `/fr/outils/refuges` décrit ce que l'onglet Explorer fait déjà avec refuges.info, ses limites et ce qui part de l'appareil. Aucune fonction nouvelle.

## Objectifs, non-objectifs

- Objectif : une page indexable (quand l'indexation sera ouverte), sourcée, qui renvoie vers l'onglet Explorer.
- Non-objectifs : aucune donnée de refuge chargée sur la page, aucun texte de refuges.info recopié, aucune promesse d'ouverture ou de réservation.
- Anti-objectif : laisser croire qu'un refuge trouvé est ouvert ou que son accès est praticable.

## Approches

1. Page statique sur le gabarit `TextPage`, comme `/fr/outils/gpx` et `/fr/outils/meteo-montagne` (retenue : même structure, coût faible, textes déjà relus dans `fr.refuges`).
2. Page avec une liste de refuges d'exemple chargée au build : écartée, elle recopierait des données CC BY-SA 2.0 et vieillirait.
3. Section ajoutée à la page Sources : écartée, elle ne serait pas une ressource à part entière.

## Conception

- `src/app/[lang]/outils/refuges/page.tsx` ; `notFound()` si `providers.refuges.enabled` est faux.
- Bouton « Ouvrir l'onglet Explorer » vers `panelHref("explorer")`.
- Sections : ce que fait l'onglet (recherche autour du centre à 8 km ou le long de la trace à 3 km, refuges gardés, gîtes, cabanes et abris, 200 au plus, repères sur la carte, fiche avec altitude, places, état, textes et 10 commentaires au plus, 20 refuges notés au plus dans la sortie, faits copiés le jour de la note, fiche imprimable sans liens) ; limites ; ce qui part de l'appareil (`fr.refuges.sent`, `fr.privacy`) ; sources et licence (CC BY-SA 2.0, service bénévole sans garantie).
- Les nombres viennent des constantes de `src/domain/refuges/refuges.ts`, pas de chiffres recopiés.
- `PUBLIC_PATHS`, sitemap (exclue si refuges coupés), lien conditionnel du pied de page, lien depuis la page météo.

## Laissé au constructeur

Formulation exacte des puces, dans le ton des pages GPX et météo.
