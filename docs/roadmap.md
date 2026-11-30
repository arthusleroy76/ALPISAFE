# Feuille de route (indicative, pas un engagement)

## Sprints (deux semaines maximum chacun)
| Sprint | Contenu | Dépend de | Sortie attendue |
|---|---|---|---|
| 1 (fait) | Carte 2D/3D, IGN et repli, GPX et profil, accueil, SEO, CI | fournisseurs ouverts | Parcours testés ; reste : palette détaillée |
| 1 bis (fait) | Accueil 3D de nuit, fil rouge à la molette, titres animés | demandes du 29/11 | Mouvement réduit, sans WebGL et sans JavaScript testés ; reste : réglages, téléphone réel |
| 2 (en partie fait) | Fait : recherche de lieux, horaire, points de passage, variante, plan B, cotation saisie, sortie gardée sur l'appareil. Reste : cotations sourcées, couleurs validées | source de topos autorisée ; Supabase pour partager entre appareils | Comparer deux variantes ; « non coté » jamais « facile » |
| 3 | Météo, bulletins, refuges, webcams, checklist, fiche | licences (Open-Meteo gratuit en privé ; offre payante avant ouverture publique) | Bulletin expiré ou absent jamais comblé |
| 4 | Suivi GPS solo puis groupe, révocation, liens Garmin | comptes, temps réel | Coupure réseau testée sur appareils physiques |
| 5 | Marketplace sans paiement (`feat/marketplace`) | politiques d'annonces et de modération | Droits testés côté serveur |
| 6 | Climat : massif pilote, avant/après sourcé | archives comparables et autorisées | Source, date et limites visibles |
| 7 | SEO éditorial, ressources citables, bêta | contenus relus | 20 à 50 testeurs |
| 8+ | inReach, 4D, hors ligne, communauté, IA, pro | accès Garmin, budget | à cadrer |

## 6, 12, 24 mois
- **6 mois** : sprints 1 à 5 en bêta fermée (France d'abord), textes légaux relus.
- **12 mois** : ouverture progressive des fonctions vérifiées, climat pilote, sources suisses et italiennes, anglais.
- **24 mois** : hors ligne si licences, offres Plus et Pro, outils clubs, guides et gardiens, autres langues alpines.

## Idées

### 1. « Ce qui a changé depuis ta trace » (climat) : prototype
- Problème : une trace ou un topo ancien ignore un accès déplacé ou un passage modifié.
- Scénario : j'importe une trace de 2019 ; je vois les changements datés à moins de 200 m, et « rien de documenté » quand c'est le cas.
- Données : date de la trace, fermetures officielles, retours datés de gardiens et clubs.
- Effort : moyen. Limites : couverture inégale ; l'absence de signalement ne dit rien.
- Test : 10 personnes retrouvent une fermeture fictive en moins d'une minute et reformulent correctement « rien de documenté ».

### 2. Conditions à l'heure de passage (climat) : prototype
- Problème : l'isotherme 0 °C et le regel comptent là où on sera, à l'heure où on y sera.
- Scénario : départ 4 h ; le profil montre l'heure estimée et l'isotherme prévu à chaque étape.
- Données : trace, horaire avec méthode affichée, prévision horaire avec altitude (licence et résolution à vérifier).
- Effort : moyen. Limites : maille météo ≠ crête ; jamais de feu vert.
- Test : comparaison de compréhension avec un tableau météo classique.

### 3. Fiche de poche hors ligne (faible connectivité) : maintenant (après sprint 3)
- Problème : sans réseau, la préparation disparaît.
- Scénario : je génère un résumé imprimable et un QR : étapes, replis, coordonnées, 112, heure de génération ; mes proches ont le même.
- Données : trace et saisies. Effort : faible. Limites : photographie à un instant donné.
- Test : retrouver le plan B en mode avion, avec des gants.

### 4. Photos guidées pour la seconde main (marketplace) : prototype
- Problème : l'état d'un matériel est mal décrit.
- Scénario : l'annonce de skis demande semelles, carres, fixations ; de veste, coutures, zips, membrane.
- Données : photos sans métadonnées de lieu, état déclaré. Effort : moyen.
- Limites : aucune certification ; équipements de protection sensibles bloqués par défaut.
- Test : moins de questions avant achat qu'avec une annonce libre.

### 5. Eau datée (climat, sécheresse) : plus tard
- Problème : sources taries tôt en saison. Scénario : un toucher hors ligne « coule / à sec », daté, synchronisé ensuite.
- Données : points OpenStreetMap et retours modérés. Effort : moyen. Limites : « vu coulant » ≠ potable ni encore actif ; protéger les lieux sensibles.
- Test : taux de points confirmés récemment sur un massif pilote.

### 6. Mode terrain gants et plein soleil : maintenant
- Problème : lecture et commandes difficiles dehors. Scénario : un interrupteur agrandit cibles et chiffres, contraste maximal, 3D coupée.
- Données : aucune. Effort : faible. Limites : à valider sur de vrais appareils. Test : lire le dénivelé et recentrer la trace dehors, gants aux mains.
