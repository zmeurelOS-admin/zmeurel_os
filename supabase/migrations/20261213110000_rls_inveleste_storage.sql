-- Promptul 42, §1: funcțiile din politicile RLS rulează o dată pe interogare, nu pe fiecare rând.
--
-- Fișierele (`storage.objects`). Separat, fiindcă tabelul e al lui `supabase_storage_admin`: dacă editorul refuză, migrarea
-- din `public` rămâne bună.
--
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase, tot fișierul odată. Se poate rula de mai multe ori.
-- GENERATĂ de scripts/rls-inveleste.mjs din docs/redesign/rls/politici-productie.json (citită din producție la
-- 2026-12-12 19:51:19.381555+00). Nu se editează de mână.
--
-- 23 de politici, pe 1 tabel: singura schimbare e `f()` → `(select f())` la funcțiile care depind doar de
-- sesiune (auth.uid, current_tenant_id, is_superadmin, operator_can_read, operator_can_write). Funcțiile care primesc o
-- coloană a rândului (is_tenant_owner(tenant_id) …) rămân cum sunt. Numele, comenzile și rolurile politicilor nu se ating.
--
-- Totul sau nimic: garda de la început oprește migrarea dacă o politică s-a schimbat între timp, iar cea de la sfârșit
-- anulează tot dacă o expresie diferă altfel decât prin învelire. Dacă un tabel e ținut ocupat peste 3 secunde, migrarea
-- se anulează singură („lock timeout”): se rulează din nou.
--
-- Anulare: docs/redesign/rls/anulare-storage.sql.

begin;
set local lock_timeout = '3s';
set local search_path = '';

-- Politicile așteptate: s = schema, t = tabelul, p = politica, a = amprenta (comanda, rolurile, expresiile dezvelite).
set local caiet.rls_politici = $lista$[
  {"s":"storage","t":"objects","p":"Analize: citire pe tenant","a":"43d1a17857c9f108522700439f88984e"},
  {"s":"storage","t":"objects","p":"Analize: urcare pe tenant","a":"04574c0398a231b5cf1cec33e7af46f6"},
  {"s":"storage","t":"objects","p":"Analize: înlocuire pe tenant","a":"aa7a3fea5a3602ba788a87daa83b6abe"},
  {"s":"storage","t":"objects","p":"Analize: ștergere pe tenant","a":"fa26624025120f80d3d3a10d0d44e674"},
  {"s":"storage","t":"objects","p":"Association staff can delete producer logos","a":"81a7c599466e97d5da02092433210dec"},
  {"s":"storage","t":"objects","p":"Association staff can delete producer photos","a":"6ec45a11ccb0f1eadc58d4cf75783a4e"},
  {"s":"storage","t":"objects","p":"Association staff can upload producer logos","a":"d1c24ee71ed3f01ad96088cd1905aa65"},
  {"s":"storage","t":"objects","p":"Association staff can upload producer photos","a":"254e4107caf74386d602249d1233f691"},
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi citeste bonurile","a":"5b25d71470aa766b7fe15795ade7f9b1"},
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi inlocuieste bonurile","a":"bfd8e9582ca88708bc018030ad341568"},
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi sterge bonurile","a":"4bf684edcc050142149378a55a60ee5b"},
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi urca bonurile","a":"f213dc6f58672094b4ef20d3e94d1ee0"},
  {"s":"storage","t":"objects","p":"Capcane: citire pe tenant","a":"4b45caec137d1e20f31a486248920046"},
  {"s":"storage","t":"objects","p":"Capcane: urcare pe tenant","a":"f1c632c7c3ff465bbe2e7d43a053223a"},
  {"s":"storage","t":"objects","p":"Capcane: înlocuire pe tenant","a":"8f4e9ef35107b042b1efe65c3869d44b"},
  {"s":"storage","t":"objects","p":"Capcane: ștergere pe tenant","a":"16b4bc79133ef9865e8ba36f47e4f911"},
  {"s":"storage","t":"objects","p":"Farmers can delete own legal docs","a":"07370da83b4b41a90fa40376c3a9c0f0"},
  {"s":"storage","t":"objects","p":"Farmers can read own legal docs","a":"b3ae33a172c3560e216fa40cd9a701ce"},
  {"s":"storage","t":"objects","p":"Farmers can update own legal docs","a":"995af47df67deb1e15bff85280313571"},
  {"s":"storage","t":"objects","p":"Farmers can upload own legal docs","a":"f266994ad2f7d71893158c02d7305f80"},
  {"s":"storage","t":"objects","p":"produse_photos_delete","a":"674296ad4a3255d99936073dddf70392"},
  {"s":"storage","t":"objects","p":"produse_photos_insert","a":"c7198b48faf9d760669e9de9ed3472e7"},
  {"s":"storage","t":"objects","p":"produse_photos_update","a":"6bdc9f1657e30af7fafef167da0e0884"}
]$lista$;

do $garda_inainte$
declare
  v_uid constant text := '\( SELECT auth\.uid\(\) AS uid\)';
  v_apel constant text := '(public\.(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write)\((?:auth\.uid\(\)|''[a-z_]+''::text)?\))';
  v_diferite text;
  v_nr integer;
begin
  with lista as (
    select * from jsonb_to_recordset(current_setting('caiet.rls_politici')::jsonb) as l(s text, t text, p text, a text)
  ), baza as (
    select l.s, l.t, l.p, l.a, b.cmd, b.roles, b.permissive,
      regexp_replace(regexp_replace(b.qual, v_uid, 'auth.uid()', 'g'), '\( SELECT ' || v_apel || ' AS [a-z_]+\)', '\1', 'g') as q,
      regexp_replace(regexp_replace(b.with_check, v_uid, 'auth.uid()', 'g'), '\( SELECT ' || v_apel || ' AS [a-z_]+\)', '\1', 'g') as w,
      regexp_replace(regexp_replace(concat_ws(' ', b.qual, b.with_check), v_uid, 'UID', 'g'),
        '\( SELECT public\.(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write)\((?:UID|''[a-z_]+''::text)?\) AS [a-z_]+\)', 'INVELIT', 'g') as ramas
    from lista l
    left join pg_policies b on b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
  )
  select count(*), string_agg(t || ' / ' || p, ', ' order by t, p) filter (
    where cmd is null
      or md5(concat_ws('|', cmd, roles::text, permissive, coalesce(q, '-'), coalesce(w, '-'))) <> a)
  into v_nr, v_diferite
  from baza;
  if v_nr = 0 then
    raise exception 'Lista politicilor e goală: rulează tot fișierul, nu o parte din el.';
  end if;
  if v_diferite is not null then
    raise exception 'Politici schimbate sau lipsă față de fotografie (nimic nu s-a modificat): %', v_diferite;
  end if;
end;
$garda_inainte$;

alter policy "Analize: citire pe tenant" on storage.objects
  using (((bucket_id = 'analize'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text) AND (select public.operator_can_read('tratamente'::text))));

alter policy "Analize: urcare pe tenant" on storage.objects
  with check (((bucket_id = 'analize'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text) AND (select public.operator_can_write('tratamente'::text))));

alter policy "Analize: înlocuire pe tenant" on storage.objects
  using (((bucket_id = 'analize'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text) AND (select public.operator_can_write('tratamente'::text))))
  with check (((bucket_id = 'analize'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text) AND (select public.operator_can_write('tratamente'::text))));

alter policy "Analize: ștergere pe tenant" on storage.objects
  using (((bucket_id = 'analize'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text) AND (select public.operator_can_write('tratamente'::text))));

alter policy "Association staff can delete producer logos" on storage.objects
  using (((bucket_id = 'producer-logos'::text) AND (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = (select auth.uid())) AND (am.role = ANY (ARRAY['admin'::text, 'moderator'::text])))))));

alter policy "Association staff can delete producer photos" on storage.objects
  using (((bucket_id = 'producer-photos'::text) AND (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = (select auth.uid())) AND (am.role = ANY (ARRAY['admin'::text, 'moderator'::text])))))));

alter policy "Association staff can upload producer logos" on storage.objects
  with check (((bucket_id = 'producer-logos'::text) AND (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = (select auth.uid())) AND (am.role = ANY (ARRAY['admin'::text, 'moderator'::text])))))));

alter policy "Association staff can upload producer photos" on storage.objects
  with check (((bucket_id = 'producer-photos'::text) AND (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = (select auth.uid())) AND (am.role = ANY (ARRAY['admin'::text, 'moderator'::text])))))));

alter policy "Bonuri: tenantul isi citeste bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)));

alter policy "Bonuri: tenantul isi inlocuieste bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)))
  with check (((bucket_id = 'bonuri'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)));

alter policy "Bonuri: tenantul isi sterge bonurile" on storage.objects
  using (((bucket_id = 'bonuri'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)));

alter policy "Bonuri: tenantul isi urca bonurile" on storage.objects
  with check (((bucket_id = 'bonuri'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)));

alter policy "Capcane: citire pe tenant" on storage.objects
  using (((bucket_id = 'capcane'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text) AND (select public.operator_can_read('tratamente'::text))));

alter policy "Capcane: urcare pe tenant" on storage.objects
  with check (((bucket_id = 'capcane'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text) AND (select public.operator_can_write('tratamente'::text))));

alter policy "Capcane: înlocuire pe tenant" on storage.objects
  using (((bucket_id = 'capcane'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text) AND (select public.operator_can_write('tratamente'::text))))
  with check (((bucket_id = 'capcane'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text) AND (select public.operator_can_write('tratamente'::text))));

alter policy "Capcane: ștergere pe tenant" on storage.objects
  using (((bucket_id = 'capcane'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text) AND (select public.operator_can_write('tratamente'::text))));

alter policy "Farmers can delete own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)));

alter policy "Farmers can read own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)));

alter policy "Farmers can update own legal docs" on storage.objects
  using (((bucket_id = 'legal-docs'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)))
  with check (((bucket_id = 'legal-docs'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)));

alter policy "Farmers can upload own legal docs" on storage.objects
  with check (((bucket_id = 'legal-docs'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)));

alter policy produse_photos_delete on storage.objects
  using (((bucket_id = 'produse-photos'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = (select auth.uid()))))));

alter policy produse_photos_insert on storage.objects
  with check (((bucket_id = 'produse-photos'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = (select auth.uid()))))));

alter policy produse_photos_update on storage.objects
  using (((bucket_id = 'produse-photos'::text) AND ((select auth.uid()) IS NOT NULL) AND ((storage.foldername(name))[1] = ( SELECT (profiles.tenant_id)::text AS tenant_id
   FROM public.profiles
  WHERE (profiles.id = (select auth.uid()))))));

do $garda_dupa$
declare
  v_uid constant text := '\( SELECT auth\.uid\(\) AS uid\)';
  v_apel constant text := '(public\.(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write)\((?:auth\.uid\(\)|''[a-z_]+''::text)?\))';
  v_diferite text;
  v_nr integer;
begin
  with lista as (
    select * from jsonb_to_recordset(current_setting('caiet.rls_politici')::jsonb) as l(s text, t text, p text, a text)
  ), baza as (
    select l.s, l.t, l.p, l.a, b.cmd, b.roles, b.permissive,
      regexp_replace(regexp_replace(b.qual, v_uid, 'auth.uid()', 'g'), '\( SELECT ' || v_apel || ' AS [a-z_]+\)', '\1', 'g') as q,
      regexp_replace(regexp_replace(b.with_check, v_uid, 'auth.uid()', 'g'), '\( SELECT ' || v_apel || ' AS [a-z_]+\)', '\1', 'g') as w,
      regexp_replace(regexp_replace(concat_ws(' ', b.qual, b.with_check), v_uid, 'UID', 'g'),
        '\( SELECT public\.(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write)\((?:UID|''[a-z_]+''::text)?\) AS [a-z_]+\)', 'INVELIT', 'g') as ramas
    from lista l
    left join pg_policies b on b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
  )
  select count(*), string_agg(t || ' / ' || p, ', ' order by t, p) filter (
    where cmd is null
      or md5(concat_ws('|', cmd, roles::text, permissive, coalesce(q, '-'), coalesce(w, '-'))) <> a
      or ramas ~ '(auth\.uid|public\.(current_tenant_id|is_superadmin|operator_can_read|operator_can_write))\(')
  into v_nr, v_diferite
  from baza;
  if v_nr = 0 then
    raise exception 'Lista politicilor e goală: rulează tot fișierul, nu o parte din el.';
  end if;
  if v_diferite is not null then
    raise exception 'Politici ieșite altfel decât prin învelire (nimic nu s-a salvat): %', v_diferite;
  end if;
end;
$garda_dupa$;

commit;
