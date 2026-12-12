-- Anularea migrării 20261213240000_asociatie_membri_fara_recursie.sql (promptul 46).
-- Politicile, exact cum erau în producție pe 13.12.2026.

begin;
set local lock_timeout = '3s';
set local search_path = '';

alter policy association_members_delete_privileged on public.association_members
  using ((( SELECT public.is_superadmin() AS is_superadmin) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

alter policy association_members_insert_privileged on public.association_members
  with check ((( SELECT public.is_superadmin() AS is_superadmin) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

alter policy association_members_update_privileged on public.association_members
  using ((( SELECT public.is_superadmin() AS is_superadmin) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))))
  with check ((( SELECT public.is_superadmin() AS is_superadmin) OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

commit;
