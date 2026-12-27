-- Marque le projet Supabase de TEST (conception : docs/superpowers/specs/2026-12-27-refuges-gardiens-design.md).
--
-- NE LANCE JAMAIS CE FICHIER DANS LE PROJET QUI SERT LE SITE.
-- La marque autorise la remise à zéro (remise-a-zero.sql), qui efface les données, et les essais scriptés.
--
-- Comment l'appliquer : tableau de bord du projet de TEST -> SQL Editor -> coller tout ce fichier -> Run.
-- Vérifie le nom du projet en haut de la page avant de cliquer. Tu peux le lancer plusieurs fois.

create or replace function public.alpisafe_projet_de_test()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'projet de test AlpiSafe'::text;
$$;

revoke all on function public.alpisafe_projet_de_test() from public;
grant execute on function public.alpisafe_projet_de_test() to anon, authenticated;
