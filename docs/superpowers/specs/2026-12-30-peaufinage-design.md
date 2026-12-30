# Peaufinage du site (30/12/2026)

Demande de la personne, le 30/12/2026 : une interface plus épurée, moins chargée et moins générique, sans perdre les informations utiles à la préparation. Six chapitres, le sac en dernier. Ce document dit ce qui a été décidé pour les points que la demande laissait ouverts ; il vaut accord, la personne ayant demandé de travailler directement.

Base de travail : `main` et les PR 200 (BERA), 204 (suivre une sortie) et 205 (couleurs des boutons), encore ouvertes ce jour-là et sur les mêmes fichiers.

## Ce que la demande remplace

- L'accueil n'est plus figé : ses textes, ses cartes, son badge et ses bandes partent. La scène 3D et l'accroche restent.
- Le trait sous l'entrée courante du menu devient un point.
- Un bouton secondaire n'a plus de contour : il est rempli.
- La petite carte du parcours s'ouvre par défaut à toutes les étapes et à toutes les largeurs.
- Le vert, réservé jusqu'ici aux boutons, sert aussi au repère d'une étape validée, toujours avec une coche et un mot. Il dit « tu l'as validée », jamais « tu peux y aller ».

## 1. Textes et boutons

- Une phrase longue mais utile garde un libellé court, le détail passe dans la bulle `More` (ⓘ), qui s'ouvre au clic, au doigt et au clavier.
- Restent lisibles sans geste : alertes, limites d'une donnée, sources et dates, consignes nécessaires pour finir une étape, tout ce qui touche à la sécurité.
- Le soulignement ne reste que sur un lien placé dans une phrase et sur les liens de source.
- Aucun texte non cliquable n'est cerné.

## 2. Accueil et menu

- Bloc principal : « Lis la montagne avant d'y aller. », mot pour mot, puis les fonctions en sous-titres courts, chacun un lien direct. Seules les pages allumées apparaissent.
- Une ligne de limite reste visible, avec le lien vers la page Sécurité.
- Le point du menu saute d'une entrée à l'autre et se pose au-dessus de l'entrée courante. La référence annoncée n'était pas jointe : le mouvement suit la description écrite.

## 3. Cartes

- Un cadre commun pour les cartes du site : agrandir, réduire, masquer, réafficher. Masquer ne démonte pas la carte ou lui rend son cadrage, et ne touche jamais au tracé.
- Un menu « Options de carte » commun : 2D ou 3D, zoom, orientation, inclinaison, remise à zéro. Si le relief est en panne, 3D est désactivée et le menu le dit.
- L'entrée Avalanche du menu météo porte « (Météo-France) — BERA » tant qu'elle ouvre le bulletin français. Pour un lieu couvert par un autre service (SLF, Euregio, Aineva, Aran), le suffixe disparaît : il serait faux.

## 4. Parcours de préparation

- La goutte suit la courbe des pointillés, s'étire selon sa vitesse et reprend sa forme à l'arrêt.
- « Valider et continuer » valide une étape remplie et passe à la suivante. Une étape vide se passe sans être validée. « Compléter plus tard » ne valide rien. Une étape validée puis modifiée redevient à valider, comme aujourd'hui.
- « Enregistrer ma préparation », à la dernière étape, écrit la sortie, la marque comme enregistrée et mène à « Mes préparations ». La saisie reste gardée au fil de l'eau : une sortie jamais enregistrée par ce bouton y figure comme brouillon.
- « Mes préparations » remplace « Mes sorties » : tri par dernière modification du contenu. Ouvrir une préparation sans rien changer ne la fait pas remonter. Même identifiant, donc jamais de doublon.

## 5. Refuges

- Favoris gardés sur l'appareil, comme les autres préférences, avec leur liste sur la page Refuges.
- Avis : note de 1 à 5, date de visite, état constaté (ouvert, fermé, partiellement accessible), accès observé, retour libre.
- Un avis partagé demande une base commune et des comptes, éteints en ligne (offre, DPA et confidentialité, voir la conception des comptes). Deux étages donc : les avis de la personne marchent tout de suite et restent sur son appareil, l'écran le dit ; les avis de tous sont prêts derrière un interrupteur, avec leur migration, non appliquée.
- Un avis porte toujours sa date de visite et son âge, dans un bloc à part des informations officielles.
- « Nuit en refuge ? » se pose à l'étape Organisation : il n'existe pas d'étape « Refuge ».

## 6. Sac

- Il n'existait aucun catalogue de marques ni de modèles : le sac ne connaissait que des noms libres. Le catalogue est donc créé, à partir des objets des listes de matériel.
- Un poids n'y entre qu'avec l'adresse de la page qui le donne, la date de lecture, la variante et ce qu'il couvre (une unité, une paire, un ensemble). Sinon : « Poids à renseigner ».
- Un poids repris du catalogue est un poids annoncé : il se compte à part du pesé et de l'estimé. Un poids manquant n'est jamais zéro, et le total se dit incomplet.

## Lots

| Lot | Branche | Agent |
|---|---|---|
| A | `design/accueil-et-point` | design |
| B | `carte/options-et-cadre` | carte-trace |
| C | `sortie/goutte-et-preparations` | sortie |
| D | `refuges/favoris-et-avis` | itineraires-refuges |
| E | `design/textes-epures` | design |
| F | `sortie/catalogue-du-sac` | sortie |

Les lots s'assemblent sur `design/peaufinage`. E passe après A à D, car il relit tous les écrans ; F vient en dernier, comme demandé.
