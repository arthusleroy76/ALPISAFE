# Carte réduite et accès direct à la météo (24/12/2026)

Demande de la personne : « il faut que sur carte tu mettes juste une carte interactive et proposer de passer sur la page préparation si la personne a trouvé en recherchant un endroit, sinon tu mets rien d'autre dessus pour l'instant, et dans météo mets juste l'accès à la météo, aux avalanches, etc. » Conception validée le 24/12/2026 (« Construis-la »).

## Ce que la personne voit

### `/fr/carte`
- Une carte en plein écran sous l'en-tête. Dessus : la recherche de lieu, le zoom, les crédits des fonds. Rien d'autre : ni panneau, ni onglets, ni calques, ni bouton 3D.
- La recherche ne porte que sur les lieux. Rien ne part avant Entrée ou « Chercher ».
- Un résultat choisi range la liste, cadre la carte, pose un repère et ouvre un encart : nom du lieu, situation, source, bouton « Préparer une sortie ici ». Sans lieu choisi par la recherche, pas d'encart ; toucher la carte ne propose rien.
- Le bouton crée la sortie avec ce lieu et ouvre la première page de Préparer. Rien n'est enregistré avant ce geste. Le lieu n'est jamais écrit dans l'adresse. Si l'enregistrement échoue, l'encart le dit et la carte reste.
- `?massif=<slug>` (pages des massifs) cadre toujours la carte, sans encart.

### `/fr/carte/outils`
- L'ancienne carte complète, inchangée : trace, tracé à la main, calques, refuges, webcams, parkings, domaines skiables, partage GPS, sorties enregistrées et alertes. Hors du menu, hors du plan du site, `noindex`.
- `/fr/carte?onglet=…` y mène par redirection temporaire, paramètres gardés : les anciens liens et les alertes marchent encore.

### `/fr/meteo`
- Les pages de `2026-12-23-page-meteo-directe-design.md`, sans le lien « Ouvrir sur la carte » : l'accès à la météo, aux avalanches et aux retours suffit.

## Liens
- Menu : « Carte » mène à `/fr/carte`, « Météo » à `/fr/meteo`.
- `panelHref` mène à `/fr/carte/outils`. Les pages d'outils GPX, refuges et sac y mènent, celle de la météo mène à `/fr/meteo`.
- Accueil : seules les adresses changent, aucun texte ni style. « Importer ma trace » et « Préparer une sortie » mènent à `/fr/preparer`, « Météo et avalanche » à `/fr/meteo`.

## Approches écartées
- Masquer les onglets de l'ancienne carte : tout son code resterait chargé pour une page qui n'en a plus besoin.
- Retirer l'ancienne carte du site : des outils et les alertes des sorties enregistrées n'auraient plus d'adresse, alors que la demande dit « pour l'instant ».
- Passer le lieu dans l'adresse de Préparer : une position ne doit pas finir dans un historique ou un journal.

## Hors champ
Refonte de l'ancienne carte, itinéraires camptocamp dans la recherche de la carte (Préparer les a), PR 48.
