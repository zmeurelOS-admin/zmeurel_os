-- Anularea migrării 20261213230000_operator_fisiere.sql (promptul 46).
-- Politicile, exact cum erau în producție pe 13.12.2026.

begin;
set local lock_timeout = '3s';
set local search_path = '';

alter policy "Bonuri: tenantul isi citeste bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Bonuri: tenantul isi inlocuieste bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)))
  with check (((bucket_id = 'bonuri'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Bonuri: tenantul isi sterge bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Bonuri: tenantul isi urca bonurile" on storage.objects
  with check (((bucket_id = 'bonuri'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Farmers can delete own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Farmers can read own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Farmers can update own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)))
  with check (((bucket_id = 'legal-docs'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy "Farmers can upload own legal docs" on storage.objects
  with check (((bucket_id = 'legal-docs'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = (( SELECT public.current_tenant_id() AS current_tenant_id))::text)));

alter policy produse_photos_delete on storage.objects
  using (((bucket_id = 'produse-photos'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = ( SELECT auth.uid() AS uid))))));

alter policy produse_photos_insert on storage.objects
  with check (((bucket_id = 'produse-photos'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = ( SELECT auth.uid() AS uid))))));

alter policy produse_photos_update on storage.objects
  using (((bucket_id = 'produse-photos'::text) AND (( SELECT auth.uid() AS uid) IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = ( SELECT auth.uid() AS uid))))));

drop policy if exists produse_photos_select on storage.objects;

commit;
