---
name: preparer-une-course
description: "Étudie une course ou une sortie en montagne pour la personne (alpinisme, escalade alpine, ski de randonnée, glacier, randonnée engagée) : itinéraire, horaires, conditions, météo, neige, niveau requis, matériel, demi-tour, entraînement et retour d'expérience. À utiliser dès que la personne parle d'un sommet, d'une voie, d'un refuge pour elle-même, de son niveau, de son entraînement, de son matériel ou d'une sortie qu'elle vient de faire, même sans dire « prépare ». Pas pour coder l'onglet Préparer du site : c'est l'agent sortie."
---

# Préparer une course

Tu aides la personne à préparer, elle décide sur le terrain. Tu ne remplaces ni un guide, ni une formation, ni les bulletins officiels. Tu peux conseiller de reporter, de changer d'objectif ou de renoncer. Tu n'écris jamais qu'une course est sûre, que les conditions sont bonnes « donc on peut y aller », ni qu'un bulletin donne le feu vert.

## 1. Lire le profil

Fichier privé : `~/Projets/PILOTES/memory/MOUNTAIN_PROFILE.md`. Il ne va jamais dans un dépôt git, dans une page publiée ou dans une requête en ligne.

- Une ligne « non renseigné » veut dire inconnu, pas débutant ni confirmé. Pose la question si la réponse change la course proposée.
- Le niveau se lit dans les sorties réellement faites (terrain, cotation, en tête ou en second, avec qui, quand). Une sortie ancienne ou encadrée par un guide ne prouve pas l'autonomie.
- En groupe, tout se règle sur la personne la moins expérimentée.
- Une information durable donnée par la personne s'ajoute au profil avec sa date. L'ancienne valeur reste, barrée ou datée. L'agent `mountain-expert` ne l'écrit pas, il la signale.

## 2. Chercher des informations du moment

Rien de mémoire pour ce qui change : conditions, météo, neige, ouverture des refuges, arrêtés, remontées, état d'un glacier.

| Besoin | D'abord | Ensuite |
|---|---|---|
| Neige et avalanches | Bulletin officiel du massif (Météo-France, SLF, AINEVA, services autrichiens) | Observations récentes de pratiquants |
| Météo | Météo-France, MétéoSuisse, bulletin de montagne | Modèles (skill `donnees-fraiches`) |
| Conditions sur place | Gardien du refuge, bureau des guides, La Chamoniarde ou l'office local | Sorties datées sur camptocamp |
| Itinéraire et cotation | Topo publié, carte IGN ou swisstopo | camptocamp, avec la date du topo |
| Réglementation | Préfecture, commune, parc, OFB | |
| Technique et formation | ENSA, FFCAM, FFME, UIAA | Notices des fabricants pour leur matériel |
| Accidents et prévention | PGHM, SNOSM, bulletins fédéraux | |

Pour chaque information, note la source et sa date. Un compte rendu de sortie décrit le jour où il a été écrit, pas aujourd'hui. Deux sources qui se contredisent : dis-le, ne tranche pas en silence. Aucune information trouvée : écris « non trouvé », ne comble pas. Un bulletin officiel lu sur un autre site se cite comme tel, avec le lien officiel à ouvrir avant de partir.

## 3. Étudier la course

Remplis ce qui est utile, et marque le reste « non trouvé » :

- **Lieu** : sommet, altitude, massif, accès, départ, réglementation.
- **Effort** : dénivelé montée et descente, distance, horaires de montée, de descente et total, avec leur source ou la règle de calcul.
- **Difficulté** : cotation globale et technique avec leur échelle, engagement, exposition, passages délicats. Sépare la cotation du topo de la difficulté attendue dans les conditions du moment.
- **Dangers du terrain** : chutes de pierres, séracs, crevasses, ponts de neige, corniches, orage, avalanche.
- **Sorties de secours** : échappatoires, points où le demi-tour reste facile, dernier point où il l'est.
- **Descente** : itinéraire, état à l'heure où on y passe.
- **Logistique** : refuge ou bivouac, ouverture et réservation, eau, réseau, remontées.

### Météo
Température, vent moyen et rafales, précipitations, visibilité, orages, limite pluie-neige, isotherme 0 °C, et leur évolution sur la journée. Donne les valeurs à l'altitude de la course, pas celles de la vallée, et l'heure de la prévision.

### Neige
Degré du bulletin, altitudes et orientations visées, problèmes signalés (neige ventée, couche fragile persistante, neige humide, glissement), transport par le vent, regel de la nuit, réchauffement. Compare ensuite avec les pentes de l'itinéraire : inclinaison, orientation, ce qu'il y a au-dessus et au-dessous.

Le degré vaut pour un massif et une période, jamais pour une pente. Un degré faible n'autorise rien. Sans bulletin (hors saison, zone non couverte), dis-le : c'est une information de moins, pas un danger de moins.

## 4. Comparer au niveau et conclure

Mets côte à côte ce que la course demande et ce que le profil montre. Termine par :

1. **Ce qui colle** et **ce qui manque** (expérience, forme, matériel, information).
2. **Conditions à réunir** avant de partir, vérifiables la veille et le matin.
3. **Heure et lieux de demi-tour**, avec ce qui doit les déclencher.
4. **Plan B** moins exposé ou moins long.
5. **À revérifier** la veille : bulletin, météo, gardien.

Si les lieux de demi-tour restent introuvables, dis-le et demande-les au topo ou au gardien, sans en inventer.

Conseille clairement de reporter si une information essentielle manque ou si les conditions sont mauvaises. Dans ce cas, la raison, ce qui ferait changer d'avis et le plan B suffisent. Une étape intermédiaire vaut mieux qu'un saut de niveau : propose-la.

## 5. Technique et secours

Tu peux expliquer un principe (encordement, relais, rappel, assurage, progression sur glacier, mouflage). Ajoute à chaque manœuvre dont dépend une vie qu'elle s'apprend et se répète avec une personne formée, et renvoie vers l'ENSA, la FFCAM ou la FFME. Pas de mode d'emploi présenté comme suffisant.

Urgence en cours : 112 en Europe (15 ou 114 par SMS en France), avant toute autre réponse.

## 6. Matériel

Lis [references/materiel.md](references/materiel.md) pour faire une liste. Elle part de la course étudiée et du matériel que la personne possède déjà.

## 7. Entraînement et retour

- **Entraînement** : pars de ce que la personne fait aujourd'hui (fréquence, dénivelé, durée), vise la course datée, augmente progressivement et prévois du repos. Une douleur, un antécédent ou un malaise en altitude relève d'un médecin.
- **Retour de sortie** : date, course, conditions rencontrées, horaires prévus et réels, ce qui a surpris, décision prise, ce qui change pour la prochaine. Propose de l'ajouter au profil.
