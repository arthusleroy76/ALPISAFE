# Modèle économique chiffré (22/12/2026)

**Statut : hypothèses de travail, pas des décisions ni des prévisions.** Ce document complète `business-model.md` (brouillon du 4/12/2026, qui reste la référence pour les invariants et les décisions en attente) avec les chiffres tirés du questionnaire (`analyse-questionnaire-2026-12.md`, sections 1.5 et 3). **Aucun prix n'est inventé** : un coût non lu dans le dépôt est marqué « à vérifier » avec la page à lire. **Aucune donnée d'adoption n'est mesurée** : les trois scénarios utilisent des hypothèses explicitement nommées comme telles, ancrées sur les réponses de 51 personnes, et à remplacer dès que la bêta produit des chiffres réels (`business-model.md` le dit déjà : « tant que la bêta n'a produit aucune donnée, aucun chiffre d'adoption n'est écrit » — ce document ne contredit pas cette règle, il construit la méthode qui s'appliquera aux vraies données).

## 1. Ce qui reste gratuit (rappel de l'invariant)

Carte, GPX de base, préparation de sortie, toute information officielle déjà affichée (bulletins, avertissements), consultation des annonces : **jamais derrière un paiement** (`business-model.md`). Ce document ne propose aucun changement à cette règle.

## 2. Coûts, lus dans le dépôt avec leur date

| Poste | Montant lu | Source et date | Statut |
|---|---|---|---|
| Hébergement Vercel, offre Hobby | 0 € (usage personnel et non commercial seulement) | `deploiement.md`, constaté le 01/12/2026 | Actif |
| Hébergement Vercel, offre Pro (nécessaire avant tout usage commercial) | Montant **à vérifier** | Page à lire : vercel.com/pricing (non lue dans le dépôt) | Inconnu |
| Supabase, offre Free (projet créé le 14/12/2026, région Paris) | 0 USD ; 500 Mo de base, 50 000 utilisateurs actifs/mois, 1 Go de fichiers, 5 Go de sortie, sans sauvegarde incluse, projet mis en pause après une semaine sans activité, 2 projets actifs | `sources-et-licences.md`, tarifs lus le 04/12/2026 | Actif (prototype) |
| Supabase, offre Pro (nécessaire avant toute donnée d'utilisateur réel) | **25 USD/mois** ; 8 Go de disque, 100 000 utilisateurs actifs/mois, 100 Go de fichiers, sauvegardes quotidiennes gardées 7 jours | `sources-et-licences.md`, tarifs lus le 04/12/2026 | À activer (lots 4, 11, 14, 15, 16, 17, 19) |
| Supabase, sauvegarde à l'instant (7 jours de conservation) | **100 USD/mois** | `sources-et-licences.md`, lu le 04/12/2026 | Optionnel, non décidé |
| Supabase, offre Team | **599 USD/mois** (point de départ) | `sources-et-licences.md`, lu le 04/12/2026 | Non envisagé à ce stade |
| Open-Meteo, offre gratuite | 0 € ; réservée au non commercial, < 10 000 appels/jour | `sources-et-licences.md`, section Open-Meteo | Actif (prototype) |
| Open-Meteo, offre payante (nécessaire avant ouverture publique, décision du 30/11/2026) | Montant **à vérifier** | Page à lire : tarifs Open-Meteo (non lue en entier dans le dépôt) | Inconnu |
| Windy Webcams, offre avec clé | 0 € (clé créée le 14/12/2026) | `demandes-en-attente.md` (réglé 1.2) | Actif |
| Windy Webcams, version sans publicité | **9 990 €/an** | `sources-et-licences.md`, page des tarifs lue le 01/12/2026 | Non décidé, non nécessaire pour l'instant |
| Envoi d'e-mails (confirmation de compte, alertes) | Montant **à vérifier** | Aucune page de tarif lue dans le dépôt ; `demandes-en-attente.md` 1.3 ne donne que des quotas (2/heure ou 30 nouveaux comptes/heure, chiffres contradictoires à vérifier dans le tableau de bord Supabase), pas un prix | Inconnu |
| CAPTCHA (hCaptcha ou Turnstile, exigé avant ouverture des comptes) | Montant **à vérifier** | Aucune page de tarif lue ; pages à lire : hcaptcha.com/pricing, developers.cloudflare.com/turnstile | Inconnu |
| Nom de domaine propre | Montant **à vérifier** | `deploiement.md` mentionne la possibilité (`NEXT_PUBLIC_SITE_URL`) sans prix lu | Inconnu, optionnel (le domaine Vercel suffit sinon) |
| Instance Overpass dédiée (remplacer l'instance publique souvent en erreur 502) | Montant **à vérifier** | `demandes-en-attente.md` 3.2, aucun fournisseur ni tarif encore choisi | Inconnu |
| Instance Photon dédiée (recherche de lieux) | Montant **à vérifier** | `demandes-en-attente.md` 3.3 | Inconnu |
| Protection anti-robot du relais camptocamp | Montant **à vérifier** | `demandes-en-attente.md` 3.4 | Inconnu |
| Accord commercial RainViewer ou radar alternatif | Montant **à vérifier** | `demandes-en-attente.md` 3.5 ; page API RainViewer lue le 14/12/2026 dit « personal and educational use only » sans tarif commercial | Inconnu |
| Modération et support (marketplace) | **Temps humain**, aucun montant chiffré | `business-model.md` : « le premier coût réel d'une marketplace » | Non chiffré |
| Paiement (prestataire marketplace) | Frais à comparer en mode test | `business-model.md` | Non choisi |
| Hébergement GitHub (CI) | 0 € | Dépôt passé en public le 22/12/2026, à la demande de la personne (`suivi-questionnaire.md`) | Actif |

**Lecture de ce tableau** : seuls Supabase (Free et Pro) et Windy (gratuit et version sans publicité) ont un prix lu avec sa date. Tous les autres postes variables ou fixes à venir (Vercel Pro, Open-Meteo payant, e-mails, CAPTCHA, domaine, instances dédiées, radar) restent inconnus : **ils ne sont pas additionnés dans les scénarios ci-dessous**, qui ne peuvent donc pas donner un total de coûts fixes réel. C'est la limite principale de ce document, à corriger dès que ces pages sont lues.

## 3. Revenus envisagés (pistes, aucune activée au 22/12/2026)

Repris de `business-model.md`, avec le chiffrage tiré du questionnaire pour les deux premières pistes.

### 3.1 Offre « Plus » (pratiquants réguliers)

Pas de contenu de sécurité derrière ce palier (règle de `business-model.md`). Contenu envisagé : alertes multiples, comparateur avancé, cartes hors ligne si les licences le permettent, personnalisation.

**Ce que dit le questionnaire sur le prix acceptable** (`analyse-questionnaire-2026-12.md`, section 1.5, 33 répondants sur 51) :

| Budget mensuel | Nb (tous les répondants) | Nb (Oui + Peut-être au paiement, 29 répondants) |
|---|---:|---:|
| Moins de 3 € | 19 | 18 |
| 3 à 5 € | 9 | 6 |
| 5 à 10 € | 3 | 3 |
| Plus de 10 € | 2 | 2 |

**Panier moyen hypothétique dérivé** (calcul fait à partir des 29 réponses « Oui/Peut-être », point milieu de chaque tranche, tranche « plus de 10 € » prise à 12 € par prudence faute de plafond donné) :
(18 × 2 + 6 × 4 + 3 × 7,5 + 2 × 12) / 29 = 106,5 / 29 ≈ **3,67 €/mois**.
**C'est une hypothèse de calcul, pas un prix observé** : elle suppose que les 29 personnes paieraient exactement le milieu de leur tranche déclarée, ce que le questionnaire ne mesure pas directement.

**Volonté de payer** : Oui 5 (10 %, tous encadrants) · Peut-être 26 (51 %) · Non 20 (39 %). **39 % refusent de payer, 58 % des budgets donnés sont sous 3 €/mois** : un palier payant individuel ne financera pas le service à lui seul (`suivi-questionnaire.md`, section 8).

**Limite majeure à ne pas effacer** : ces 51 répondants sont des pratiquants assez engagés pour remplir un questionnaire de 24 colonnes sur leur préparation de sortie ; rien n'indique que ce taux de « Oui » (10 %) se retrouverait chez l'ensemble des visiteurs du site. Les scénarios ci-dessous le traitent comme un **plafond haut**, pas comme un taux de conversion attendu pour un public plus large.

### 3.2 Offre club

**73 % des répondants encadrent des sorties** (37 encadrants sur 51, persona P1 de la section 3 de l'analyse). Contenu envisagé (matrice, lots 15 et 19) : espace club, fiches partagées, tableau de bord, outils de groupe. Aucun prix de ce palier n'a été posé aux répondants : **aucun chiffre n'existe pour cette piste**, seule la part d'encadrants anchore l'intérêt potentiel.

### 3.3 Commission marketplace

Décision du 04/12/2026 : piste étudiée en premier, mais **sans paiement réel pour l'instant** (`business-model.md`). Aucune commission, aucun taux, aucun volume d'annonces mesuré. Prérequis non réglés au 22/12/2026 : politique de modération, catégories autorisées/restreintes/interdites, mentions légales, statut juridique, prestataire de paiement. **Revenu non chiffrable avant que ces quatre prérequis existent.**

### 3.4 Partenariats éditoriaux

Cités comme piste (`suivi-questionnaire.md`, section 8) sans détail ni chiffre. Non traité ici faute de toute donnée.

## 4. Trois scénarios (hypothèses d'adoption explicites)

**Méthode** : chaque scénario pose un nombre d'utilisateurs actifs mensuels **choisi comme hypothèse ronde, pas mesuré**, puis applique un taux de conversion vers l'offre « Plus » **borné par le plafond de 10 % de « Oui »** du questionnaire, réduit pour les scénarios prudent et médian car ce plafond vient d'un échantillon de pratiquants engagés, pas du grand public visé par un site gratuit. Le panier moyen utilisé est l'hypothèse de 3,67 €/mois (section 3.1) pour les scénarios prudent et médian, et le haut de fourchette des budgets déclarés (point milieu de la tranche 5-10 €, soit 7,5 €/mois) pour le scénario haut, en supposant un public plus qualifié (clubs, encadrants). **Ces chiffres sont posés pour construire la méthode, à remplacer dès que la bêta fournit des mesures réelles.**

| | Prudent | Médian | Haut |
|---|---:|---:|---:|
| Utilisateurs actifs mensuels (hypothèse, non mesurée) | 2 000 | 8 000 | 25 000 |
| Taux de conversion vers « Plus » (hypothèse, plafonné à 10 %) | 1 % | 3 % | 8 % |
| Abonnés « Plus » (calculé) | 20 | 240 | 2 000 |
| Panier mensuel retenu | 3,67 € (section 3.1) | 3,67 € (section 3.1) | 7,5 € (point milieu 5-10 €) |
| Revenu « Plus » mensuel (calculé) | 73 € | 881 € | 15 000 € |
| Revenu club, commission, partenariats | Non chiffré (aucune donnée) | Non chiffré | Non chiffré |
| Coûts fixes connus comptés (Supabase Pro, 25 USD/mois, devise non convertie) | 25 USD/mois | 25 USD/mois | 25 USD/mois + sauvegarde à l'instant si activée (100 USD/mois) |
| Coûts fixes inconnus (Vercel Pro, Open-Meteo payant, e-mails, CAPTCHA, domaine, instances dédiées) | Non additionnés : montants à vérifier | Non additionnés | Non additionnés |

**Lecture** : même dans le scénario haut, le revenu de l'offre « Plus » seule seule ne peut pas être comparé à un total de coûts, puisque la majorité des coûts fixes (Vercel Pro, Open-Meteo payant, e-mails, CAPTCHA) restent à vérifier. Le revenu club, commission et partenariats n'est chiffré dans aucun scénario, faute de toute donnée dans le questionnaire ou le dépôt.

## 5. Seuil de rentabilité, par scénario

**Formule** : nombre d'abonnés « Plus » nécessaires = coûts fixes mensuels totaux ÷ panier moyen mensuel.

Tant que les coûts fixes totaux restent partiellement inconnus (section 2), **aucun seuil de rentabilité complet ne peut être calculé**. Seul un calcul partiel, limité au seul coût connu (Supabase Pro, 25 USD/mois, devise non convertie en euros faute de taux de change choisi dans le dépôt), est possible à titre d'illustration de la méthode :

| Scénario | Panier retenu | Abonnés nécessaires pour couvrir les 25 USD/mois Supabase seuls (calcul illustratif) |
|---|---:|---:|
| Prudent / Médian | 3,67 €/mois | ≈ 7 abonnés (25 ÷ 3,67, en ignorant l'écart USD/EUR) |
| Haut | 7,5 €/mois | ≈ 4 abonnés (25 ÷ 7,5, en ignorant l'écart USD/EUR) |

Ce calcul ne dit rien du seuil réel : dès que Vercel Pro, Open-Meteo payant, les e-mails et le CAPTCHA auront un prix lu, ce tableau doit être refait avec la somme complète des coûts fixes.

## 6. Tableau de sensibilité (revenu « Plus » mensuel, calculé)

Grille arithmétique pure, pour situer un revenu possible selon deux variables non mesurées : le nombre d'abonnés payants et le panier moyen. **Ce n'est pas une prévision**, seulement un outil de lecture rapide à utiliser une fois que la bêta donne de vraies valeurs à placer dans la grille.

| Abonnés « Plus » \ Panier mensuel | 2 € (point milieu « moins de 3 € ») | 3,67 € (hypothèse section 3.1) | 7,5 € (point milieu « 5 à 10 € ») | 12 € (plancher « plus de 10 € ») |
|---:|---:|---:|---:|---:|
| 20 | 40 € | 73 € | 150 € | 240 € |
| 100 | 200 € | 367 € | 750 € | 1 200 € |
| 500 | 1 000 € | 1 835 € | 3 750 € | 6 000 € |
| 2 000 | 4 000 € | 7 340 € | 15 000 € | 24 000 € |

## 7. Limites à ne pas effacer

- Les 51 répondants sont des pratiquants confirmés ou encadrants, recrutés par le questionnaire : leur disposition à payer (10 % « Oui ») ne mesure pas celle du grand public qui visitera le site gratuitement pour la carte et le GPX.
- Aucun prix réel n'existe pour l'offre club, la commission marketplace ou les partenariats : seules des intentions qualitatives (73 % d'encadrants) les motivent.
- La majorité des coûts fixes (Vercel Pro, Open-Meteo payant, envoi d'e-mails, CAPTCHA, domaine, instances Overpass et Photon dédiées, radar) n'ont aucun prix lu dans le dépôt au 22/12/2026 : tout total de coûts fixes construit avant leur lecture serait inventé.
- Le panier moyen de 3,67 €/mois est un calcul de point milieu sur des tranches déclarées, pas un prix observé en situation d'achat réel.
- Ce document n'active aucun paiement, aucun abonnement, aucune commission : conformément à `business-model.md`, rien n'est branché.

## 8. Ce qu'il reste à vérifier avant de refaire ce calcul

Page tarifs Vercel (vercel.com/pricing) ; page tarifs Open-Meteo (offre commerciale, non lue en entier) ; prix d'un service d'envoi d'e-mails transactionnels (aucun choisi) ; prix d'un CAPTCHA (hCaptcha ou Turnstile) ; prix d'un nom de domaine ; prix d'une instance Overpass et d'une instance Photon dédiées ; conditions commerciales de RainViewer ou d'un radar alternatif ; données réelles de la bêta (visiteurs, part qui crée un compte, conversion vers « Plus », annonces publiées sur la marketplace, prix moyen d'une vente, taux de commission retenu).
