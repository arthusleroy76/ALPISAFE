# Supprimer son compte soi-même (17/12/2026)

## Intention

La suppression du compte en libre-service est notée comme manquante avant toute ouverture des comptes (`2026-12-17-comptes-design.md`, non-objectifs) : le RGPD donne le droit d'effacement, et la personne doit pouvoir l'exercer sans écrire à quelqu'un.

## Contraintes

- Toujours derrière l'interrupteur éteint, offre Free.
- Aucune clé `service_role` dans l'application, ni côté navigateur ni côté serveur.
- La personne lance elle-même le SQL dans son projet Supabase.

## Approches

1. **Fonction SQL `security definer` appelée par la personne connectée** (retenue) : elle ne supprime que la ligne `auth.users` dont l'id est `auth.uid()` ; les sorties partent en cascade. Pas de secret à poser.
2. Route serveur avec l'API d'administration de Supabase : écartée, elle demande la clé `service_role` sur Vercel.
3. Demande par e-mail traitée à la main : écartée, pas de libre-service.

## Conception

- `supabase/migrations/<horodatage>_supprimer_mon_compte.sql` : `public.supprimer_mon_compte()` en `security definer`, `set search_path = ''`, refuse si `auth.uid()` est nul, supprime `auth.users` où `id = auth.uid()`. Droit d'exécution retiré à `public` et `anon`, donné à `authenticated` seulement. Script rejouable.
- Sur `/fr/compte`, connecté : section « Supprimer mon compte » qui dit ce qui disparaît (le compte et toutes les sorties gardées dedans ; les sorties enregistrées sur l'appareil restent). Confirmation en tapant son adresse e-mail exacte ; bouton désactivé tant qu'elle ne correspond pas. Après succès : déconnexion locale, message de confirmation.
- Erreurs : panne, session expirée (reconnecte-toi), refus.
- Tests : unitaire (correspondance de l'adresse, traduction des erreurs), test statique du SQL, e2e avec Supabase simulé (appel `rpc/supprimer_mon_compte` seulement après saisie exacte, déconnexion ensuite), e2e éteint sans appel.

## Laissé au constructeur

Découpage et textes, dans le ton du site.
