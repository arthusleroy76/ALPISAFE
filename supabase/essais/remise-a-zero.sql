-- Vide les données d'essai du projet Supabase de TEST.
--
-- Comment l'appliquer : tableau de bord du projet de TEST -> SQL Editor -> coller tout ce fichier -> Run.
-- L'éditeur peut te prévenir que la requête efface des données : c'est son but.
--
-- Sans la marque (marquer-projet-de-test.sql), le fichier s'arrête avec une erreur et n'efface rien.
-- Il vide les 8 tables, journal compris. Il garde les tables, les fonctions et les comptes.
-- Il retire aussi l'administrateur : ajoute-le de nouveau après.

do $$
declare
  v_marque text;
begin
  if to_regprocedure('public.alpisafe_projet_de_test()') is not null then
    execute 'select public.alpisafe_projet_de_test()' into v_marque;
  end if;
  if v_marque is distinct from 'projet de test AlpiSafe' then
    raise exception 'Remise à zéro refusée : ce projet ne porte pas la marque du projet de test. Rien n''a été effacé.';
  end if;

  alter table public.refuge_journal disable trigger refuge_journal_sans_vidage;
  truncate table
    public.sorties,
    public.positions_partagees,
    public.partages,
    public.refuge_administrateurs,
    public.refuge_habilitations,
    public.refuge_declarations,
    public.refuge_journal,
    public.refuge_demandes;
  alter table public.refuge_journal enable trigger refuge_journal_sans_vidage;
end;
$$;
