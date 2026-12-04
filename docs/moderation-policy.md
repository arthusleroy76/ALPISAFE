# Politique d'annonces et de modération (brouillon du 5/12/2026)

**Statut : brouillon pour la future marketplace, non ouverte, non relu par un juriste.** Rien de ce fichier n'est en service : aucune annonce, aucun compte (§10, §16). Les choix marqués « à confirmer » doivent l'être avant l'ouverture publique.

## Principes
1. Mise en relation d'occasion entre pratiquants, **sans paiement** au départ. Aucune certification, aucune garantie de l'état ou de la compatibilité d'un matériel par AlpiSafe.
2. Une annonce est une **annonce** : section séparée de la préparation et des informations officielles ; jamais mêlée à une recommandation de sécurité.
3. Modération humaine, décisions motivées, possibilité de recours.

## Catégories (à confirmer)
| Régime | Catégories |
|---|---|
| Autorisées | randonnée, alpinisme, escalade (hors protection), ski de randonnée (hors sécurité avalanche), bivouac, vêtements, chaussures, sacs, bâtons, frontales, matériel de camp |
| Restreintes (annonce vérifiée avant publication, mentions obligatoires) | crampons, piolets, skis et fixations, casques, baudriers, cordes et sangles non neuves, DVA, pelles, sondes, sacs airbag |
| Interdites par défaut | équipement de protection ou de secours dont **l'état ou la provenance ne peuvent pas être établis** (corde de provenance inconnue, casque ayant subi un choc, DVA sans historique), cartouches et gaz sous pression, médicaments, produits contrefaits, tout ce qui est illégal à la vente |
Pour une catégorie restreinte, l'annonce déclare : âge d'achat, nombre d'usages connus, chocs ou chutes connus, dernier contrôle, et le dit « déclaré par le vendeur » à l'écran. **Une photo, un âge déclaré ou une facture ne prouvent ni un état ni une compatibilité** : AlpiSafe n'en tire aucune mention « conforme » ni « sûr ».

## Contenu d'une annonce
Photos, description, prix, marque, modèle, taille, état déclaré, localisation approximative (commune ou vallée, **jamais l'adresse**). Les métadonnées de localisation des photos sont retirées avant publication. Aucune pièce d'identité conservée dans le MVP.

## Signalement, blocage, litiges
- Signalement par tout visiteur connecté : motif (contrefaçon, matériel interdit, fraude, harcèlement, erreur), commentaire libre.
- Blocage entre personnes ; un utilisateur bloqué ne peut plus écrire.
- Délai de traitement humain cible, **à décider** (proposition : 48 h ouvrées pour un matériel de sécurité signalé).
- Litige entre acheteur et vendeur : AlpiSafe met en relation et conserve les messages le temps nécessaire ; il ne tranche pas un litige de vente avant l'existence d'un paiement sur la plateforme (chantier séparé, avec un prestataire adapté).

## Décisions de modération
Retrait avec motif écrit ; avertissement ; suspension ; exclusion en cas de fraude répétée. Recours par écrit, réponse humaine. Journal des décisions (qui, quand, pourquoi), accessible aux modérateurs seulement.

## Sécurité et abus (technique, à construire)
Rôles et contrôles d'accès côté serveur (sécurité par lignes dans la base), limites de débit, validation des images (type, taille, contenu), antispam (CAPTCHA à l'inscription), budget de stockage des photos, aucun identifiant secret côté client. Aucune donnée d'utilisateur réel dans les fixtures.

## Conservation et suppression
Annonce retirée : photos supprimées sous 30 jours (à confirmer) ; messages conservés pour litige, durée à confirmer ; suppression de compte sur demande, sauvegardes effacées selon le calendrier du fournisseur (Supabase : jusqu'à 365 jours, lu le 4/12/2026).

## À décider par la personne
Qui modère (elle, des bénévoles, un prestataire) ; délais ; liste exacte des catégories restreintes ; statut juridique de la plateforme ; mention des conditions de vente.
