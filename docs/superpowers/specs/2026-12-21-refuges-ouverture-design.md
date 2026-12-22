# Période d'ouverture déclarée des refuges

Lot approuvé le 21/12/2026. Branche `itineraires/ouverture-refuges`. Complète `2026-12-01-refuges-design.md`.

## Besoin

Refuges.info n'a aucun champ pour la période d'ouverture ni la réservation. La personne veut ces informations dans la fiche d'un refuge.

## Choix

Lire `opening_hours`, `reservation`, `website`, `contact:website`, `reservation:website` et `website:reservation` dans OpenStreetMap, par Overpass, déjà branché (ODbL). Pas de changement de CSP.

- Demande à l'ouverture d'une fiche seulement, jamais pour toute la liste : `nwr(around:300, …)["tourism"~"^(alpine_hut|wilderness_hut)$"]; out meta center;` (`meta` comprend les tags et la date).
- Demande séparée de la fiche refuges.info : lente ou en panne, elle ne la retient pas. Réponse avec `remark` (délai dépassé) : traitée comme une panne. Succès gardés le temps de la page.
- `NEXT_PUBLIC_OVERPASS_URL=off` retire le bloc et ses mentions.

## Rapprochement (`src/domain/refuges/opening.ts`)

Dans les deux cas, la nature doit concorder (gardé ou gîte : `alpine_hut` ; non gardée : `wilderness_hut`). Un abri naturel n’est jamais rapproché.

1. Nom concordant (accents et mots courants écartés, mêmes mots restants) à 300 m ou moins : un seul, il est retenu ; plusieurs, rien.
2. Sinon, un seul objet à 150 m ou moins.
3. Sinon rien : « Inconnue ».

La condition de nature est plus stricte que la demande initiale : elle évite de prêter à une cabane la période du refuge gardé voisin.

## Affichage

Si refuges.info indique « Détruite », « Fermée » ou « Inutilisable » et qu’OpenStreetMap donne une période, la contradiction est signalée. `reservation` : valeurs courantes traduites, les autres recopiées. Un morceau de code qui ne se charge pas affiche un message et laisse la fiche refuges.info.

« Ouverture déclarée » : mois et dates simples rendus en français (texte d'origine rappelé), toute autre écriture recopiée telle quelle. Source, nom et lien de l'objet rapproché, date de modification de l'objet (pas celle d'une vérification), liens https seulement, attribution ODbL, rappel que la période peut être ancienne. Aucun « ouvert aujourd'hui ».

## Poids

`/fr/sources` chargeait 299 Ko de JavaScript pour un budget de 300, code de la carte préchargé compris. Le bloc (`RefugeOpening.tsx`), ses textes (`src/i18n/fr-refuges-ouverture.ts`, hors de `fr.ts` qui part avec toutes les pages) et le rapprochement ne sont donc chargés qu'à l'ouverture d'une fiche.

## Approches écartées

- DATAtourisme : clé demandée, pas reçue ; France seulement.
- FFCAM : `robots.txt` en `Disallow: /`, donc jamais lu.
- hut-reservation.org : ni API publique ni conditions d'utilisation trouvées.

## Limites

- Couverture d'`opening_hours` sur les refuges des Alpes : non mesurée.
- Une demande de plus à l'instance publique d'Overpass par fiche ouverte : mêmes réserves que pour les itinéraires (instance à nous ou fournisseur vérifié avant ouverture publique).
- La fiche imprimable et les refuges notés dans la sortie ne reprennent pas cette période.
