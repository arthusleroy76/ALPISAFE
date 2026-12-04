# Reste à faire, dans l'ordre du cahier des charges (30/11/2026)

Source : « ALPISAFE, prompt maître », copie locale hors dépôt : `../ALPISAFE-prompt-maitre.md` (le lire en entier). Les numéros § y renvoient. Demande de la personne, 30/11 : « continue dans l'ordre alors ».

Fait : sprint 1 (carte 2D/3D, IGN et repli, GPX et profil, accueil, SEO technique, CI). Sprint 2 en partie : recherche de lieux, activité, date, jours et participants, horaire, points de passage, variante comparée, plan B noté, cotation saisie, export GPX et fiche en fichier, tracé à la main, choix du plan principal, sortie gardée sur l'appareil.

## 0. À traiter en premier (demande du 30/11 au soir, mot pour mot)
« fait en sorte d’avoir les onglets important en haut genre meteo market place etc et continu la base du prompt dans un nouvel onglet et ferme les autres inutiles ». La marketplace n’est pas ouverte : ne construire aucun bouton factice.

**Fait (1er/12)** : onglets du haut (Carte, Préparer, Météo, Marketplace, Sources, Sécurité) avec adresse par onglet du panneau, et page `/fr/marketplace` qui dit qu'elle n'est pas ouverte.

## 1. Finir le sprint 2 (carte et préparation)
1. **Fait (30/11)** : recherche de lieux, IGN et Photon. Reste avant ouverture publique : décider d'une instance Photon à soi.
2. **Fait (30/11)** : activité, date, participants, nombre de jours. **Fait (2/12) : étapes par jour** (nuits choisies parmi les points de passage, journées calculées, dans la fiche). **Fait (4/12) : heure de départ de chaque jour** (arrivée estimée du jour).
3. **Fait (30/11)** : export GPX et fiche en fichier.
4. **Fait (30/11)** : tracé à la main. **Fait (5/12) : altitudes tirées du modèle de relief** (bouton « Ajouter les altitudes du relief » sur un tracé à la main, étiquetées « du relief », tous les 100 m).
5. **Fait (30/11)** : échange du plan principal et de la variante.
6. **Fait (30/11)** : cotations par activité, référentiels publiés (CAS, FFME, FFRandonnée) avec source, date et explication. Code couleur B validé et appliqué (`codes-couleur.md`). Reste : licences de réutilisation à confirmer avant ouverture publique.
7. **Fait (30/11)** : comparaison par groupes avec statuts et raisons, cotation par trace, ce qui n'est pas vérifié, aucun classement. Reste : fermetures documentées (aucune source), seuil « information ancienne » (5 ans) à confirmer.
8. **Fait (30/11)** : points d'eau, abris, crêtes et arêtes, gares, arrêts et stations de remontées (contenu des tuiles relevé). **Couche IGN des pentes faite (30/11)**, France seulement, éteinte par défaut (`etude-pentes-orientations.md`). Reste : confirmation de sa licence par l'IGN avant ouverture publique, domaines skiables (absents des tuiles relevées), orientations, pentes hors de France.
9. Fiches topo et filtres : bloqués tant qu'aucune source de topos autorisée n'existe.

## 2. Sprint 3 (données montagne)
Météo (Open-Meteo : **décidé le 30/11**, gratuit tant que le prototype reste privé, sans publicité ni abonnement ; **offre payante avant toute ouverture publique** ; **premier lot fait**, prévision d’un point heure par heure ; **météo aux heures de passage faite le 2/12** (prévision du point choisi lue à l’heure estimée de chaque passage) ; reste cartes animées, radar et comparaison de modèles), bulletins d'avalanche (**Suisse faite le 1er/12**, SLF ; autres licences à vérifier ; jamais comblés), refuges (**premier lot fait le 1er/12**, refuges.info à la demande ; **ajout à la sortie et à la fiche fait le 2/12** ; **repères sur la carte faits le 2/12** (les hébergements trouvés, pas une couche chargée à toute la vue) ; reste autres sources), webcams (**code fait le 1er/12**, Windy ; **essai avec la vraie clé à faire**), matériel et poids du sac (**fait le 2/12**), checklist (**faite le 1er/12** : lignes écrites par la personne, modèles sur l’appareil, liens vers les listes publiées ; reprendre celles du CAS et de la FFRandonnée **seulement avec leur accord écrit**, demandes à envoyer par la personne), contrôle DVA, pelle et sonde déclarés par participant (**fait le 2/12**), fiche imprimable (§5, §6, §8 ; **faite le 2/12 : impression vue en PDF A4 (marges, titres jamais seuls en bas de page) ; non vue : Safari, Firefox, vraie imprimante**), préparation en étapes (**lots 1 à 4 faits le 2/12, préparation en étapes terminée**, voir `docs/superpowers/specs/2026-12-02-preparation-en-etapes-design.md`).

## 3. Sprints suivants
4 : suivi GPS solo puis groupe, révocation, liens Garmin (§9, comptes nécessaires) · 5 : marketplace sans paiement (§10, `feat/marketplace` ; comptes, base de données, hébergement, politiques et modération à décider avant) · 6 : climat (§7) · 7 : SEO éditorial, netlinking, bêta · 8+ : §11.

## Documents jamais écrits (à créer au fil des lots, jamais vides)
**Brouillons écrits le 4/12** : `safety-policy.md`, `responsibility.md`, `analytics-plan.md`, `launch-plan.md` (à faire relire). **Aussi écrit le 4/12** : `business-model.md` (marketplace à commission, hypothèses) et la section Supabase de `sources-et-licences.md`. **Aussi écrits le 5/12** : `seo-netlinking.md` (20 cibles publiques vérifiées, aucune prise de contact) et `content-plan.md` (20 idées, 5 scripts, calendrier, rien de publié). **Aussi écrits le 5/12 (brouillons à faire relire par un juriste)** : `moderation-policy.md`, `confidentialite-brouillon.md`, `conditions-brouillon.md`. Plus aucun document du cahier des charges (§13 à §17) n'est à créer ; restent à publier côté site : pages `/fr/confidentialite` et `/fr/conditions`, mentions légales (éditeur et contact à fournir).

## Aussi en attente
Étude des produits de référence (§2). Validation : palette, polices, icônes, logo, photos, animations (§3, 1 à 3 questions par jalon). Pages massifs, À propos, contact, mentions (§12). Performance mobile mesurée. Essais sur de vrais appareils (§19). Dettes : voir `reprise.md`.
