-- Promptul 46, §2: fișierele fermei. `bonuri` și `legal-docs`: doar proprietarul. `produse-photos`: proprietarul și
-- operatorul cu „Scrie” pe Produse, cu politica de citire care lipsea (fără ea Storage nu înlocuiește și nu șterge).
-- `analize` și `capcane` nu se ating. Separat, fiindcă tabelul e al lui `supabase_storage_admin`.
--
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase, tot fișierul odată, DUPĂ ce aplicația din promptul 46
-- e publicată. Se poate rula de mai multe ori.
--
-- Totul sau nimic: garda de la început oprește migrarea dacă o politică nu mai e cea citită din producție pe 13.12.2026
-- (`i` = amprenta de azi, `d` = cea de după), iar cea de la sfârșit anulează tot dacă ceva a ieșit altfel. Dacă un tabel e
-- ținut ocupat peste 3 secunde, migrarea se anulează singură („lock timeout”): se rulează din nou.
--
-- Anulare: docs/redesign/rls/anulare-46-fisiere.sql.

begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi citeste bonurile","i":"ec120b4b99dd7b690c5b397bc4420022","d":"d25b9205c4ccec3ea08f86319212825e"},
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi urca bonurile","i":"ec1b162b230e40e22ff1c7b936132a25","d":"f072174c9918b6bdc9031b7c34f2023e"},
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi inlocuieste bonurile","i":"3d0d31822cc7c5b4083c5cece683170b","d":"b92e27d5585f5d2b2095a20e2ad05544"},
  {"s":"storage","t":"objects","p":"Bonuri: tenantul isi sterge bonurile","i":"0202c812177149c2ddd29ead0d8b9609","d":"cff3af1a993ed6db35d232563cad68a4"},
  {"s":"storage","t":"objects","p":"Farmers can read own legal docs","i":"89937ec03a1b65c04cf0ec41f759f804","d":"1dfae304696bd942b33b61191f31db15"},
  {"s":"storage","t":"objects","p":"Farmers can upload own legal docs","i":"68053ea616a8cd50a188ba3eff54e12e","d":"637b8f395119de7ce50efff594adfc5f"},
  {"s":"storage","t":"objects","p":"Farmers can update own legal docs","i":"e3b3e013e3d0f4ec77caaa2f12affe97","d":"166f4b0e85286867bd5960c0f7fdb407"},
  {"s":"storage","t":"objects","p":"Farmers can delete own legal docs","i":"782a09927b6b663c4fc2fc1a0c5d8469","d":"658da59de669643d3e7fb234c9fb9af3"},
  {"s":"storage","t":"objects","p":"produse_photos_insert","i":"3770741a0d9511768ca29820283cb094","d":"7fa2c9edfee2590037dc87296a4b5ee5"},
  {"s":"storage","t":"objects","p":"produse_photos_update","i":"8009df8b959e834f34aa2a348ed66560","d":"c92ea705df94469b7231934ff1a292fe"},
  {"s":"storage","t":"objects","p":"produse_photos_delete","i":"f99dff74335d5ceca4b1fee45290c976","d":"94437e6ba59f1c7baf7f7b06ddf16883"},
  {"s":"storage","t":"objects","p":"produse_photos_select","i":null,"d":"10b037c7a16c79c63385d293f9fa1b1f"}
]$lista$;

do $garda_inainte$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where (a is null and i is not null) or a not in (coalesce(i, d), d)) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici schimbate sau lipsă față de 13.12.2026 (nimic nu s-a modificat): %', v_rele; end if;
end;
$garda_inainte$;

alter policy "Bonuri: tenantul isi citeste bonurile" on storage.objects
  using (bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Bonuri: tenantul isi urca bonurile" on storage.objects
  with check (bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Bonuri: tenantul isi inlocuieste bonurile" on storage.objects
  using (bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))))
  with check (bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Bonuri: tenantul isi sterge bonurile" on storage.objects
  using (bucket_id = 'bonuri' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Farmers can read own legal docs" on storage.objects
  using (bucket_id = 'legal-docs' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Farmers can upload own legal docs" on storage.objects
  with check (bucket_id = 'legal-docs' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Farmers can update own legal docs" on storage.objects
  using (bucket_id = 'legal-docs' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))))
  with check (bucket_id = 'legal-docs' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy "Farmers can delete own legal docs" on storage.objects
  using (bucket_id = 'legal-docs' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.is_tenant_owner((select public.current_tenant_id()))));

alter policy produse_photos_insert on storage.objects
  with check (bucket_id = 'produse-photos' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.operator_can_write('produse')));

alter policy produse_photos_update on storage.objects
  using (bucket_id = 'produse-photos' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.operator_can_write('produse')));

alter policy produse_photos_delete on storage.objects
  using (bucket_id = 'produse-photos' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.operator_can_write('produse')));

do $poze$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'produse_photos_select') then
    create policy produse_photos_select on storage.objects for select to authenticated
      using (bucket_id = 'produse-photos' and (storage.foldername(name))[1] = (select public.current_tenant_id())::text and (select public.operator_can_read('produse')));
  end if;
end;
$poze$;

do $garda_dupa$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where a is null or a <> d) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici ieșite altfel decât în plan (nimic nu s-a salvat): %', v_rele; end if;
end;
$garda_dupa$;

commit;
