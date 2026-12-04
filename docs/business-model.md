# Modèle économique (brouillon du 4/12/2026)

**Statut : hypothèses, pas des décisions.** Seule décision de la personne à ce jour (4/12/2026, en réponse à « quelle piste étudier en premier ? ») : **marketplace à commission d'abord**. Rien n'est activé : ni paiement réel, ni abonnement, ni publicité, ni commission (§15 du cahier des charges). Aucun chiffre ci-dessous n'est un fait mesuré : ce sont des hypothèses à remplacer par des données de la bêta.

## Ce qui est gratuit, et le reste (invariants)
- Gratuit, toujours : carte, GPX de base, préparation de sortie, informations officielles déjà affichées (bulletins, avertissements), consultation des annonces.
- **Pas de paywall sur un avertissement critique ou une information officielle** déjà affichée. Pas de recommandation de sécurité dont l'ordre dépend d'un intérêt commercial. Les annonces restent dans une section séparée de la préparation et des informations officielles.

## Matrice (état de la réflexion)
| | Gratuit | Plus (à étudier) | Pro (à étudier) |
|---|---|---|---|
| Public | tout le monde | pratiquants réguliers | clubs, guides, refuges, loueurs, vendeurs pros |
| Contenu | carte, GPX, préparation, fiche, annonces en lecture | multi-jours avancé, hors ligne si autorisé, personnalisation, comparateur | profils pro, annonces en nombre, statistiques, outils de groupe |
| État | existe | **non étudié en priorité** | **non étudié en priorité** |

## Piste retenue d'abord : marketplace à commission
Mise en relation d'abord, **sans paiement réel** (§10). La commission suppose un paiement passant par la plateforme : c'est un chantier séparé, avec un prestataire adapté aux marketplaces, d'abord en mode test (paiement, versement vendeur, caution, litiges).
Alternatives à comparer plus tard, sans les décider : formule vendeur pro, mise en avant d'annonces **clairement signalée**, location, réparateurs, partenariats éditoriaux.
**Prérequis avant toute commission** : comptes, base de données et modération (`moderation-policy.md`, à écrire), catégories autorisées/restreintes/interdites, mentions légales, statut juridique de la plateforme, prestataire de paiement. Aucun n'existe.

## Dépenses à prévoir (sources : `sources-et-licences.md`)
| Poste | Aujourd'hui | Plus tard |
|---|---|---|
| Hébergement du site | Vercel Hobby : usage personnel et non commercial seulement ; offre Pro à prévoir avant tout usage commercial (tarif à vérifier) | idem |
| Cartes et relief | tuiles publiques gratuites, sans garantie | hébergement ou offre à étudier si le trafic monte |
| Météo | Open-Meteo gratuit, non commercial ; **offre payante avant ouverture publique** (tarif à vérifier) | idem |
| Base de données (Supabase, région UE) | rien | Pro à partir de 25 USD/mois lu le 4/12/2026 (8 Go de disque, 100 000 utilisateurs actifs, sauvegardes 7 jours), plus calcul, stockage de photos et sauvegarde à l'instant (100 USD/mois par 7 jours) |
| Suivi temps réel, notifications | rien | à chiffrer avec le sprint 4 |
| Modération et support | personne | **temps humain** : le premier coût réel d'une marketplace |
| Paiement | rien | frais du prestataire marketplace, à comparer en mode test |

## Trois scénarios (hypothèses à remplacer)
Les variables, à remplir avec la bêta : visiteurs mensuels, part qui crée un compte, annonces publiées par mois, part vendue via la plateforme, prix moyen d'une vente, taux de commission, coût de modération par annonce.
| | Bas | Central | Haut |
|---|---|---|---|
| Hypothèse d'adoption à 6, 12, 24 mois | **à fixer après la bêta** | **à fixer** | **à fixer** |
| Revenu de commission | non chiffré | non chiffré | non chiffré |
| Dépenses | hébergement + base de données (voir tableau) | + modération | + paiement et support |
Tant que la bêta n'a produit aucune donnée, **aucun chiffre d'adoption n'est écrit** : un chiffre inventé serait pris pour un fait. La méthode est prête ; la bêta (`launch-plan.md`) fournit les entrées.

## Décisions à prendre par la personne
1. Taux et forme de la commission (pourcentage, forfait, aucune au lancement) : **à décider avec un prestataire de paiement réel, jamais avant**.
2. Date à laquelle passer d'Open-Meteo gratuit à l'offre payante, et de Vercel Hobby à Pro.
3. Qui modère (la personne seule, des bénévoles, un prestataire).
4. Statut juridique de la structure qui exploite la plateforme.
