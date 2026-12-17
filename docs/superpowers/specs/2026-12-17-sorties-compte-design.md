# Sorties gardées dans le compte (17/12/2026)

## Intention

Les comptes existent (derrière l'interrupteur, `2026-12-17-comptes-design.md`) mais ne servent à rien. Premier usage : garder une sortie enregistrée aussi dans le compte, pour la retrouver sur un autre appareil (§11 du prompt maître : « Compte pour sorties sauvegardées »).

## Contraintes

- Interrupteur éteint en ligne, offre Free, comptes de test seulement (mêmes contraintes que les comptes).
- Une trace GPX est une donnée de localisation : rien ne part sans le geste de la personne.
- Seules l'URL et la clé publique côté client ; la sécurité repose sur la sécurité ligne par ligne (RLS) de la base.
- La personne applique elle-même le SQL dans son projet Supabase.

## Objectifs, non-objectifs

- Objectifs : garder une sortie enregistrée dans le compte, la lister, l'ouvrir, la supprimer du compte ; remplacer une version après confirmation.
- Non-objectifs : synchronisation automatique, fusion appareil/compte, partage, suppression du compte en libre-service (déjà notée avant l'ouverture).
- Anti-objectifs : une trace envoyée sans geste ; une sortie lisible par un autre compte.

## Approches

1. **Copie sur geste, sortie par sortie** (retenue) : cohérente avec « rien sans ton geste », simple, sans conflit à résoudre.
2. Copie automatique de toutes les sorties à la connexion : écartée, des traces partiraient sans demande.
3. Le compte remplace le stockage de l'appareil : écartée, la carte doit rester utilisable sans compte.

## Conception

- `supabase/migrations/<horodatage>_sorties.sql` : table `public.sorties` (`user_id uuid` par défaut `auth.uid()`, référence `auth.users` avec suppression en cascade ; `id text` ; `title text` ; `saved_at timestamptz` ; `data jsonb` ; `updated_at timestamptz`), clé primaire (`user_id`, `id`). RLS activée, quatre politiques limitées à `auth.uid() = user_id` pour le rôle `authenticated`. Contrôles en base : `pg_column_size(data)` ≤ 2 Mo, 50 sorties au plus par compte (déclencheur), longueurs du titre et de l'id bornées.
- Contenu : l'objet `SavedOuting` existant, relu par `readSavedOuting` à l'ouverture (rien de non contrôlé n'entre dans l'application).
- Interface : dans la liste des sorties enregistrées, connecté seulement, « Garder aussi dans mon compte » ; bloc « Dans mon compte » avec « Ouvrir » et « Supprimer du compte » ; remplacement après confirmation, dates des deux versions affichées.
- Éteint ou déconnecté : aucun bouton, aucun appel.
- Tests : unitaires (lecture, limites), e2e avec Supabase simulé (garder, lister, ouvrir, supprimer, refus de limite), éteint sans appel. La RLS n'est pas testée contre une vraie base : relecture du SQL.

## Laissé au constructeur

Découpage des composants et du module d'accès à la table, formulation des messages dans le ton du site.
