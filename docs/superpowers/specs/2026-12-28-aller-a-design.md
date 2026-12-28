# « Aller à » : la recherche de l'en-tête (28/12/2026)

Lot 24 du suivi du questionnaire. 87 % des répondants passent 30 minutes ou plus à préparer une sortie, 23 % se plaignent du nombre de sources : avec une trentaine de pages et d'outils, on doit pouvoir y aller sans connaître les menus.

## Ce qui est fait
- Un bouton dans l'en-tête de chaque page française (les pages traduites des refuges ont leur propre en-tête, sans lui). Il n'apparaît pas sans JavaScript.
- Ouverture au bouton, à la touche « / » et à Ctrl ou Cmd+K. Jamais pendant qu'on écrit dans un champ, ni par-dessus une autre fenêtre.
- Résultats groupés : pages, outils, massifs, mes sorties (titre seul, lu sur l'appareil à l'ouverture, rien n'est envoyé). Sans texte : les destinations principales.
- Recherche sans accents ni casse : chaque mot tapé doit répondre, par début de mot, ou à partir de trois lettres par inclusion. Le titre passe avant les mots associés (`src/shared/i18n/fr-aller-a.ts`).
- Le carnet d'observations (`/fr/observation`), ajouté le 28/12/2026 : trouvé par son nom ou par « woum », « fissure », « terrain ». Le bulletin d'avalanche reste devant lui pour « avalanche ».
- Une destination éteinte par configuration n'entre pas dans l'index. Un outil ajouté à `toolPages` y entre seul, sous son libellé ; ses mots associés s'ajoutent dans `fr-aller-a.ts`.

## Choix
- Modèle ARIA « combobox » avec liste groupée ; le nombre de résultats est annoncé.
- WCAG 2.2, critère 2.1.4 (niveau A, page W3C « Understanding Character Key Shortcuts », lue le 28/12/2026) : un raccourci d'une seule touche doit pouvoir se couper ou se changer. La fenêtre a donc une case « Ouvrir aussi avec la touche / », gardée sur l'appareil.
- La fenêtre est importée par le bouton lui-même, ni par `next/dynamic` (il garde l’échec) ni par `deferred` (son message parle d’une trace à réimporter) : l’encart d’attente propose « Réessayer » et « Fermer », et se ferme aussi par Échap ou un second clic sur le bouton.
- Une sortie faite s’ouvre sur sa relecture, comme dans le carnet.
- Le libellé du bouton vient de l'en-tête rendu au serveur, pour ne pas mettre le dictionnaire dans le paquet de chaque page.

## Poids (mesuré le 28/12/2026)
Environ 0,9 Ko de JavaScript et 0,2 à 0,3 Ko de styles de plus par page. La fenêtre pèse environ 63 Ko de JavaScript et 1 Ko de styles, préchargés au survol, au toucher ou au focus du bouton, sinon à l’ouverture. Aucun plafond relevé. `/fr/preparer` : 558,8 Ko avant le lot, 559,7 après, pour un plafond de 560 (arrondi).

## Limites
- Hors réseau, la fenêtre ne s'ouvre que si elle a déjà été chargée ; sinon elle propose de réessayer.
- Au tout premier toucher sur iOS, le clavier peut ne pas s'ouvrir tant qu'on n'a pas touché le champ (non vérifié).
