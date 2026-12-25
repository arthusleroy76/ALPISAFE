# Maquettes ordinateur et mobile (livrable 7 de l'analyse du questionnaire)

Réalisées le 22/12/2026. Fichiers HTML statiques et autonomes (CSS dans le fichier, aucun script, aucune image ni police externe) : ouvre-les directement dans un navigateur, ou passe par `index.html`. Chaque écran montre un bloc ordinateur (1280 px) puis un bloc mobile (375 px), l'un sous l'autre. Aucun code du site n'a été modifié.

Toutes les données sont **fictives** (Pointe Fictive, club fictif, bulletin fictif, dates d'exemple) et chaque donnée affichée porte sa source et sa date, comme sur le site. Les écrans « Prévu » n'existent pas encore et le disent en clair en haut de page.

## Écrans

| Fichier | Écran | État | Persona servi | Lot (`suivi-questionnaire.md`) |
|---|---|---|---|---|
| `01-accueil.html` | Accueil, avec une proposition de bloc « Ta sortie, toutes les infos au même endroit » | En ligne (le bloc est une proposition) | P3 qui découvre, P1 et P2 qui reviennent | Toutes, point d'entrée |
| `02-carte-preparer-synthese.html` | Carte, onglet Préparer, synthèse de la sortie | En ligne | P1 encadrant, P2 expert | Lot 1 (synthèse), lot 6 (retours), lot 7 (refuges) |
| `03-meteo-etages.html` | Météo à trois altitudes, isotherme, écart entre modèles | En ligne | P2 expert, P1 | Lot 2 |
| `04-fiche-hors-ligne.html` | Fiche de sortie lue sans réseau, avec la date des données | En ligne | P5 solo, P1, P3 | Lot 5 |
| `05-alertes-conditions.html` | Réglage des alertes et alerte telle qu'elle arriverait | **Prévu** | P1, P2 | Lot 4 (bloqué par l'ouverture des comptes) |
| `06-espace-club.html` | Sorties du club, groupe, lien de lecture de la fiche | **Prévu** | P1 encadrant de club | Lots 11 et 19 (comptes, rôles) |

## Ce qui est repris du site

- Tokens de `src/ui/styles/tokens.ts` (direction Glacier) recopiés à la main : fond `#fff` et encre `#000` en clair, l'inverse en sombre (gris `#6d6d6d` / `#9a9a9a`), orange « à vérifier » (`#a63a00` / `#ee6018`), bleu d'information, trace violette (`#86176f` / `#ff8fe6`), fil rouge de l'accueil seulement. Aucune couleur d'interface : l'ouvert est en noir plein. Inter, angles 0, pilules de 75 px.
- Composants : en-tête avec onglets du haut, barre d'onglets fixe en bas sur téléphone (quatre cases), `StepBar` (cinq étapes avec le compte de ce qui reste à renseigner), blocs repliables, `.notice`, `.pill`, tableau de synthèse.
- Textes de `src/shared/i18n/synthesis.ts` et de la page d'accueil, repris tels quels quand ils existent.
- Accueil sombre, comme sur le site ; la scène 3D est remplacée par des courbes de niveau fixes et le fil rouge, avec la mention « illustratif, pas un itinéraire ». Les autres écrans sont montrés en thème clair ; le thème sombre est prévu par les mêmes variables (classe `.sombre` dans le CSS) mais non montré, sauf l'accueil.

## Choix faits

1. Un seul parcours principal : choisir l'itinéraire, lire la synthèse, compléter, emporter ou partager. Le reste reste en profondeur.
2. Téléphone d'abord pour la consultation (météo, fiche hors ligne), ordinateur pour la préparation (panneau à gauche, carte et profil à droite).
3. Aucune pastille verte, aucun score, aucun « prêt ». Les pastilles disent l'état de la donnée (chargé, non chargé, à vérifier), jamais celui de la sortie. Les cases du groupe disent ce que chacun a déclaré.
4. L'écart entre modèles est écrit avec ses valeurs ; AlpiSafe ne tranche pas.
5. L'alerte dit ce qui a changé et renvoie à la synthèse ; au plus une par jour, coupable en un clic (matrice, B5).
6. Le lien de lecture du club partage une fiche, jamais une position, et le dit.
7. Accessibilité : texte noir sur blanc (21:1), gris d'aide `#6d6d6d` sur blanc (5,1:1), orange `#a63a00` sur blanc (6,6:1) ; l'information ne repose jamais sur la couleur seule (texte dans chaque pastille). Cibles de 44 px minimum, vérifiées au navigateur sur les blocs mobiles. Aucun défilement horizontal à 375 px (vérifié sur les six écrans). Interrupteurs : vraies cases à cocher, focus visible.

## Questions ouvertes

- **Alertes** : notification du navigateur, e-mail, ou les deux ? Le web push ne marche pas sur tous les iPhone selon la version et l'installation du site ; l'e-mail demande l'ouverture des comptes (e-mails, CAPTCHA).
- **Espace club** : qui paie (le club ou l'encadrant) et combien ? Les rôles (encadrant, participant) suffisent-ils, ou faut-il un « responsable du club » ? Peut-on saisir le matériel déclaré (DVA, pelle, sonde) sans que cela ressemble à une validation ? La maquette l'écrit comme une déclaration.
- **Lien de lecture** : durée de vie par défaut, et ce que voit un participant sans compte.
- **Accueil** : veut-on le nouveau bloc « toutes les infos au même endroit » avant ou après les trois étapes actuelles ?
- **Thème sombre** des écrans carte et fiche : à montrer dans une seconde passe si tu veux les comparer.
- **Données d'exemple** : valeurs inventées, aucune ne vient d'une source réelle. Elles ne doivent pas être reprises comme exemples de contenu publiable.
- Les maquettes n'ont pas été testées avec des utilisateurs ; le test par profil (livrable 11) reste à faire.
