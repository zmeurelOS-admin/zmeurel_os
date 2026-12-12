-- Anularea migrării 20261213110000_rls_inveleste_storage.sql (promptul 42, §1): expresiile din producție de dinainte, citite la
-- 2026-12-12 19:51:19.381555+00. Drepturile sunt aceleași în ambele forme; se rulează doar dacă apare o problemă.
-- GENERATĂ de scripts/rls-inveleste.mjs. Nu se editează de mână.

begin;
set local lock_timeout = '3s';
set local search_path = '';

alter policy "Analize: citire pe tenant" on storage.objects
  using (((bucket_id = 'analize'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text) AND public.operator_can_read('tratamente'::text)));

alter policy "Analize: urcare pe tenant" on storage.objects
  with check (((bucket_id = 'analize'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text) AND public.operator_can_write('tratamente'::text)));

alter policy "Analize: înlocuire pe tenant" on storage.objects
  using (((bucket_id = 'analize'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text) AND public.operator_can_write('tratamente'::text)))
  with check (((bucket_id = 'analize'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text) AND public.operator_can_write('tratamente'::text)));

alter policy "Analize: ștergere pe tenant" on storage.objects
  using (((bucket_id = 'analize'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text) AND public.operator_can_write('tratamente'::text)));

alter policy "Association staff can delete producer logos" on storage.objects
  using (((bucket_id = 'producer-logos'::text) AND (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = auth.uid()) AND (am.role = ANY (ARRAY['admin'::text, 'moderator'::text])))))));

alter policy "Association staff can delete producer photos" on storage.objects
  using (((bucket_id = 'producer-photos'::text) AND (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = auth.uid()) AND (am.role = ANY (ARRAY['admin'::text, 'moderator'::text])))))));

alter policy "Association staff can upload producer logos" on storage.objects
  with check (((bucket_id = 'producer-logos'::text) AND (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = auth.uid()) AND (am.role = ANY (ARRAY['admin'::text, 'moderator'::text])))))));

alter policy "Association staff can upload producer photos" on storage.objects
  with check (((bucket_id = 'producer-photos'::text) AND (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = auth.uid()) AND (am.role = ANY (ARRAY['admin'::text, 'moderator'::text])))))));

alter policy "Bonuri: tenantul isi citeste bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text)));

alter policy "Bonuri: tenantul isi inlocuieste bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text)))
  with check (((bucket_id = 'bonuri'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text)));

alter policy "Bonuri: tenantul isi sterge bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text)));

alter policy "Bonuri: tenantul isi urca bonurile" on storage.objects
  with check (((bucket_id = 'bonuri'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text)));

alter policy "Capcane: citire pe tenant" on storage.objects
  using (((bucket_id = 'capcane'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text) AND public.operator_can_read('tratamente'::text)));

alter policy "Capcane: urcare pe tenant" on storage.objects
  with check (((bucket_id = 'capcane'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text) AND public.operator_can_write('tratamente'::text)));

alter policy "Capcane: înlocuire pe tenant" on storage.objects
  using (((bucket_id = 'capcane'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text) AND public.operator_can_write('tratamente'::text)))
  with check (((bucket_id = 'capcane'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text) AND public.operator_can_write('tratamente'::text)));

alter policy "Capcane: ștergere pe tenant" on storage.objects
  using (((bucket_id = 'capcane'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text) AND public.operator_can_write('tratamente'::text)));

alter policy "Farmers can delete own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text)));

alter policy "Farmers can read own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text)));

alter policy "Farmers can update own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text)))
  with check (((bucket_id = 'legal-docs'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text)));

alter policy "Farmers can upload own legal docs" on storage.objects
  with check (((bucket_id = 'legal-docs'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = (public.current_tenant_id())::text)));

alter policy produse_photos_delete on storage.objects
  using (((bucket_id = 'produse-photos'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = auth.uid())))));

alter policy produse_photos_insert on storage.objects
  with check (((bucket_id = 'produse-photos'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = auth.uid())))));

alter policy produse_photos_update on storage.objects
  using (((bucket_id = 'produse-photos'::text) AND (auth.uid() IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = auth.uid())))));

commit;
