# Zones protégées sur la trace (lot 18)

Demande du questionnaire : connaître les restrictions d'accès (faune, escalade, chasse). Ce lot dit seulement quand un tracé traverse ou touche une zone protégée dont la source est reprenable. Sources et conditions : `docs/sources-et-licences.md`.

## À l'écran

- Onglet Trace, trace ouverte : ligne repliée « Zones protégées », sous les parkings (titre court : plafond de mots de l'onglet Trace ; textes chargés à l'ouverture, budget de poids). Rien ne part avant « Chercher les zones ».
- Par zone : nom, type, statut, règle, période telle que déclarée, précision éventuelle, lien, « Voir sur la carte » (repère à l'entrée du tracé dans la zone ; aucun contour dessiné).
- Date de la demande ; limites toujours visibles après ouverture : aucune zone trouvée ne veut pas dire aucune restriction ; biotope, escalade, chasse, arrêtés communaux, réserves régionales, Italie et Autriche non couverts ; Vaud, Nidwald, Obwald et Saint-Gall non affichés.
- Zone d'un canton non affiché touchée : aucun détail, mais « une zone d'un canton non affiché est touchée, ouvre la carte officielle », jamais « aucune zone ».
- Liens seuls : carte officielle suisse, Biodiv'Sports.

## Données

- Envoyé : le rectangle de la trace arrondi à 0,01° vers l'extérieur. Le tri géométrique se fait sur l'appareil : un côté du tracé croise ou longe le contour, ou un segment commence dans la zone (les trous comptent comme dehors).
- Un pays n'est interrogé que si le rectangle atteint le sien ; sinon l'écran le dit.
- Source en erreur, illisible ou coupée : « la source n'a pas répondu en entier », jamais « aucune zone ».
- Un rectangle de largeur ou de hauteur nulle est élargi d'un centième de part et d'autre.
- Suisse : pages lues tant que les contours remplissent la page, dix au plus.
- La réponse est liée au tracé demandé : un autre tracé ne l'affiche pas.
- Code : `src/domain/zones/`, `src/lib/zones.ts`, `ZonesSection.tsx`, `useZones.ts`, textes dans `src/i18n/fr-zones.ts`. Chargé à l'ouverture de la ligne.

## Limites connues

- Le contact est exact sur la géométrie reçue, sans marge : un tracé qui passe à quelques mètres d'un bord n'est pas signalé, et le GPS comme les contours ont leurs écarts.
- Les périodes suisses sont du texte libre : aucune comparaison avec la date de la sortie.
- Les itinéraires du comparateur et les aperçus ne sont pas interrogés : seule la trace ouverte l'est.

## Écarté

Interrogation automatique à l'ouverture d'une trace ; dessin des contours (couche et légende à part) ; envoi de la trace au service.
