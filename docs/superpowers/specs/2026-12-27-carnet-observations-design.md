# Carnet d'observations de terrain, lot 1 (27/12/2026)

Un carnet gardé sur l'appareil : sans compte, sans envoi, sans table Supabase. Rien de collaboratif, aucun bouton « Envoyer » ni « Publier ».

## Ce qui est livré

- `/fr/observation` (`noindex`, hors sitemap) : le carnet et un formulaire en cinq écrans (quand et comment, où, ce que tu as observé, photos et mot, relire). La page s'ouvre hors ligne (service worker).
- Chaque écran du formulaire rappelle que rien n'alerte personne et donne le 112.
- Une entrée « Ajouter une observation » sur la page Avalanche, la page Météo, le panneau « Couches » de la carte et la synthèse de la sortie. Le carnet se trouve aussi par « Aller à » (28/12/2026).
- Des rappels du carnet : moins de 10 km du point (Avalanche ; Météo pour le vent, la visibilité et la neige fraîche), moins de 2 km de la trace et de 7 jours (synthèse), couche « Tes observations » éteinte par défaut (carte).
- Le rappel n'est téléchargé que si le témoin `localStorage` `alpisafe:carnet` dit que le carnet n'est pas vide.

Code : `src/features/communaute/` (`logique`, `donnees/carnet.ts`, `composants`, `tests`), textes `src/shared/i18n/fr-observations.ts`, parcours `tests/e2e/communaute-carnet.spec.ts`.

## Comportements ajoutés après relecture (27/12/2026)

- Un brouillon a un lieu et un lien d'entrée en apporte un autre : rien ne s'applique, l'écran demande « Reprendre le brouillon » ou « Nouvelle observation à cet endroit » (confirmée, le brouillon est effacé). Un brouillon sans point reçoit celui du lien.
- Repris un autre jour, « maintenant » et « plus tôt aujourd'hui » s'affichent comme « autre date ».
- Avant l'enregistrement, la carte s'intitule « Aperçu : pas encore gardé sur cet appareil ».
- Un brouillon qui ne peut pas s'écrire est signalé, et « Fermer » demande confirmation.
- Les rappels des pages Avalanche et Météo montrent les trois plus récentes, puis « Ouvrir le carnet ».
- Sur la carte, le repère est un bouton qui ouvre une bulle ; les observations au même point arrondi la partagent.
- La page ne précharge pas les pages liées en pied de page.
- « Fermer » pendant la réduction des photos demande confirmation. Un brouillon repris est réécrit au montage : un refus de stockage reste dit.
- Une seule bulle à la fois sur la carte, carnet ou avalanches signalées. Dans la bulle du carnet, chaque ligne passée de sa durée le dit.

## Ce qui est enregistré

Base IndexedDB `alpisafe-carnet` (magasins `observations` et `brouillon`). Position à 3 décimales, altitude au pas de 50 m, heure au quart d'heure entamé : la valeur précise n'est jamais écrite, brouillon compris. Le lot 2 partagera ce format. Photos : 3 au plus, redessinées dans le navigateur (1 600 px de grand côté, JPEG, 600 000 octets au plus), ce qui retire les métadonnées. Description : 500 caractères. Le point d'un lien d'entrée voyage dans le fragment, puis est retiré de l'adresse. La position de l'appareil n'est lue que sur le bouton. Seules des tuiles de carte et de relief (`z/x/y`) sont demandées.

## Libellés et sources

Libellés des phénomènes, tailles, classes et résumé copié : avis de l'expert montagne du 27/12/2026. Sources lues le 27/12/2026 :

- SLF, Aide à l'interprétation du bulletin : <https://www.slf.ch/fileadmin/user_upload/SLF/Lawinenbulletin_Schneesituation/Wissen_zum_Lawinenbulletin/Interpretationshilfe/Interpretationshilfe_FR.pdf>
- SLF, Manuel d'observation, 2016.
- EAWS, tailles d'avalanche : <https://www.avalanches.org/standards/avalanche-size/> ; glossaire : <https://www.avalanches.org/glossary/>
- MétéoSuisse, échelle de Beaufort.
- Météo-France, guide avalanche 2025.

Aucune illustration n'est reprise. « Très grande » s'enregistre « 4 ou 5 », jamais « taille 4 ».

## Ce qui relève du jugement, sans source officielle

- Les classes de visibilité et de vent ressenti, sans km/h.
- Les durées de mise en avant : le jour même (vent, visibilité, gué ou crue) ; 48 h (neige fraîche, verglas, neige profonde) ; 72 h (neige soufflée, woum, fissures, neige humide) ; 7 jours (avalanche, fentes de reptation, autres difficultés). Pour une avalanche, les 7 jours partent du départ, le plus tardif possible quand il est flou. Ensuite, « ancienne », jamais « expirée ».
- Les rayons de 10 km et de 2 km, sans filtre d'altitude ni d'orientation.
- Le gabarit du texte copié.
- Quatre tailles proposées au lieu de cinq.

Choix d'écriture du lot : un brouillard (« visibilité mauvaise ») change en « rien vu » les « non » sur l'avalanche, la neige soufflée et les fentes ; une classe (visibilité, vent) ou une difficulté cochée suffit comme ligne renseignée, sans « oui » ni « non » (choix accepté le 27/12/2026) ; seuls les « oui » et les difficultés font un repère sur la carte.

## Limites

- Le carnet est perdu si les données du navigateur sont vidées, et personne d'autre ne le voit.
- Les libellés n'ont jamais été testés avec des pratiquants.
- Aucune fiche de l'ANENA sur la saisie d'observations par des pratiquants n'a été trouvée.
- Le massif n'est déduit que des contours du bulletin français.
- Hors réseau, la carte peut ne pas s'afficher : le point vient de la position ou du lien d'entrée.
- Une photo dans un format que le navigateur ne lit pas (HEIC selon l'appareil) est refusée.

## Lots 2 et 3

- Lot 2 : partage, avec comptes ouverts, consentement séparé, modération (`docs/moderation-policy.md`) et confidentialité (`docs/confidentialite-brouillon.md`), deux brouillons non relus par un juriste.
- Lot 3 : bloc dans les pages massifs et alertes.
