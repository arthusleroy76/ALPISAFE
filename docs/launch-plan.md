# Plan de bêta et de lancement progressif (brouillon du 4/12/2026)

**Rien n'est lancé.** Le site d'essai est en ligne sur Vercel (accès ouvert, indexation fermée) : voir `deploiement.md`. Ce plan ne se déclenche qu'avec l'accord de la personne.

## Étape 1 : prototype interne (en cours)
Carte 2D/3D, GPX et profil, météo, bulletin suisse, préparation en cinq étapes, refuges, sac, DVA déclaré, fiche. **Sortie de l'étape** : protéger le site (authentification Vercel) ou le garder privé ; essais sur de vrais téléphones, Safari et Firefox ; fiche imprimée sur une vraie imprimante.

## Étape 2 : bêta fermée (20 à 50 personnes, selon les moyens)
Randonneurs, alpinistes, skieurs de randonnée, clubs, guides, gardiens volontaires. Prérequis : mentions légales, brouillons de confidentialité et de conditions relus (`responsibility.md`), offre Open-Meteo adaptée (`deploiement.md`), licences confirmées (IGN pentes, cotations, refuges.info), contact de signalement.

### Tests concrets à faire passer
1. Importer sa trace et lire le profil.
2. Lire une cotation et comprendre ce qui est « à vérifier ».
3. Comparer deux variantes.
4. Retrouver un refuge et le noter dans la sortie.
5. Lire le bulletin d'avalanche pour un point et dire ce qu'il ne dit pas.
6. Préparer un sac et lire la fiche.
7. (Plus tard) retrouver une fermeture, comprendre une coupure GPS, déposer une annonce.

### Questions à poser après chaque test
Où as-tu hésité ? Qu'as-tu cru que l'application affirmait ? Qu'as-tu voulu faire sans pouvoir ?

## Étape 3 : corrections
Points bloquants d'abord (compréhension d'un avertissement, perte de données, écran vide). Un message qui peut être pris pour un verdict est un bug.

## Étape 4 : lancement progressif
Uniquement sur les fonctions réellement vérifiées ; chaque fonction sans licence ou sans accord reste éteinte (variables `NEXT_PUBLIC_*` = `off`). Ordre proposé : carte et GPX, préparation, météo et bulletin, refuges ; puis suivi GPS et marketplace après leurs décisions.

## Critères d'arrêt
Une erreur de donnée de sécurité signalée et non corrigée sous 48 h : la fonction concernée est coupée.

## À décider
Date, taille et recrutement de la bêta ; canal de retour ; qui répond aux signalements.
