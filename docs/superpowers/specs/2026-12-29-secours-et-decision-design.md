# Secours et décision (lot 69, 29/12/2026)

À l'étape Relire : une fiche de secours qui se lit sans réseau et s'imprime, puis la décision de la personne.
Numéros et consignes : `docs/audit/2026-12-28-avis-expert-dangers.md`, section 4 et sources S1, S6, S19 à S22 (lues le 28/12/2026).
Les pays que cet avis ne couvre pas reprennent la liste déjà sourcée du programme (`features/programme/logique/secours.ts`).

## Données
- `prep.rescue` : prénom et téléphone d'un proche, moyens emportés (téléphone, radio, balise ou messager satellite), heure d'inquiétude
  (et jour, proposé seulement sur plusieurs jours), zones reconnues sous la trace. Tout facultatif, aucune donnée de santé.
- `prep.decision` : « maintenue » ou « à adapter », date du choix, texte et étape à reprendre, empreinte de ce qui valait.
  « Reportée » et « annulée » restent l'état de la sortie ; `OutingStatus` ne change pas. `SAVED_VERSION` reste à 1.
- Une application plus ancienne ignore ces deux champs, et les perd si elle réécrit la sortie.

## Le proche reste sur l'appareil
`withoutContact` retire prénom et téléphone de la copie des sorties et de la copie dans le compte. Le fichier donné, le lien du
programme, le GPX, la fiche HTML et l'agenda ne lisent pas le champ. `keepContact` le garde quand une version sans lui revient
d'un fichier ou du compte. La saisie de « Envoyer mon programme » reste à part et n'est pas préremplie : elle part dans un lien.

## Sans réseau
La fiche fait partie de la feuille « Relire », donc de la page de repli. La saisie est chargée à la demande. Les limites
administratives (26 Ko compressées) ne sont pas préchargées : les zones reconnues en ligne sont gardées avec la sortie.
Sans elles : 112, et l'écran dit que le pays n'est pas reconnu.

## Choix
- Zones et marge de 2 km : `limites-administratives.json` (Natural Earth), déjà utilisé ailleurs. Allemagne,
  Slovénie et Monaco n'y sont pas (Liechtenstein : voir plus bas) : hors de la marge d'un pays voisin, ils sont dits non reconnus.
- « Arrivée estimée à la fin de la trace » : seulement sur une journée avec heure de départ et altitudes ; ce n'est pas un retour promis.
- La décision ne ferme aucune ligne « à vérifier » et n'est pas jugée.

## Pas fait
Safari, Firefox, imprimante réelle, appareil réel, menu de partage du téléphone.

## Corrections du 29/12/2026 (relecture et `docs/audit/2026-12-29-avis-expert-secours.md`)
- « Partout : 112 » en tête ; un point hors des pays reconnus le dit même à côté d'un voisin reconnu. Le Liechtenstein
  est déduit, voir plus bas.
- Retour dans le message : conditions de l'horaire (`returnHome`) : une journée, fin à 500 m et 100 m du départ, sans nuit prévue.
- `PREP_EXPORT` (`logique/secours/contact.ts`) classe chaque champ de `Prep` : « part », « reste » ou « sans-proche ».
- Un report ou une annulation retire « maintenue » et « à adapter » (`choice: null`) et garde « ce que je change ».
- Budget de `/fr/hors-ligne` dépassé : 266 Ko pour 260 ; 264 Ko sur `sortie/vague-1` avant ces corrections.

## Page hors ligne : poids et liens (29/12/2026)

`/fr/hors-ligne` met en cache tout ce qu'elle importe. Trois choses qu'elle n'utilise pas en sont sorties, sans changer le texte de la fiche : la comparaison des contours de glaciers (`glacier-zones.ts` garde les inventaires et les réponses « hors zone » et « non lu »), la mise en page de la synthèse (`sheet-synthesis.ts`) et la palette (`tokens.ts`), dont la fiche recopie les sept crans, comparés par un test. Poids mesuré : 259 Ko pour un budget de 260, la marge est d'environ 1 Ko.

Sur la feuille en lecture seule, les seuls liens sont les numéros en `tel:`. Les sources sont nommées en texte.

## Suite (29/12/2026)

**Liechtenstein** (`logique/secours/liechtenstein.ts`) : un point est dit au Liechtenstein s'il est dans le contour réuni Suisse et Liechtenstein (`swiss-outline.ts`, Natural Earth) et hors de la zone « suisse », marge de 2 km comprise. Le contour réuni s'écarte de sa source de moins de 2 km : ailleurs autour de la Suisse, rien ne passe (essai sur une grille d'environ 2 km). Numéro 144, déjà relevé sur bergrettung.li (`programme/logique/secours.ts`, avis de l'expert du 29/12) . La ligne ne porte que « 144 » depuis le 29/12 : elle part dans le message au proche, qui ne saurait pas quoi vérifier ; l'écran dit déjà que les limites sont simplifiées. Le 112 reste en tête. Malbun et Steg sont reconnus ; Vaduz, Schaan et la plaine du Rhin ne le sont pas. Aucun fichier ajouté, rien de tracé à la main.

**Essai de poids instable** : le pied de page de `/fr/hors-ligne` préchargeait ses liens quand il passait à l'écran, ce qui arrive tant que les sorties ne sont pas lues. Reproduit avec une fenêtre de 3000 px de haut (préchargements de toutes les pages du pied), disparu avec `<SiteFooter prefetch={false} />`. Dix passages : 259 Ko à chaque fois.
