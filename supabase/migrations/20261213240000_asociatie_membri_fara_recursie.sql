-- Promptul 46, §4: politicile de scriere ale lui `association_members` se întrebau pe ele însele (42P17, recursie
-- infinită). Rolul vine acum din `get_association_role`, care răspunde doar despre utilizatorul curent. Dreptul rămâne
-- același: adminii Asociației și superadminul.
--
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase, tot fișierul odată, DUPĂ ce aplicația din promptul 46
-- e publicată. Se poate rula de mai multe ori.
--
-- Totul sau nimic: garda de la început oprește migrarea dacă o politică nu mai e cea citită din producție pe 13.12.2026
-- (`i` = amprenta de azi, `d` = cea de după), iar cea de la sfârșit anulează tot dacă ceva a ieșit altfel. Dacă un tabel e
-- ținut ocupat peste 3 secunde, migrarea se anulează singură („lock timeout”): se rulează din nou.
--
-- Anulare: docs/redesign/rls/anulare-46-asociatie.sql.

begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"public","t":"association_members","p":"association_members_insert_privileged","i":"b97e405095bc875aaeab03359a1471d5","d":"4a4d1e91b7776aba2bbdd9f508ba9aa0"},
  {"s":"public","t":"association_members","p":"association_members_update_privileged","i":"7fcd1efd5d8a39e42d0bac057ac99e88","d":"d2a57226428522f6ae3aadd45636cdd1"},
  {"s":"public","t":"association_members","p":"association_members_delete_privileged","i":"3358b6ba9a6acc694cc2d633a3325eac","d":"37bcab7bc2b0e091493fab4d8591279c"}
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

alter policy association_members_insert_privileged on public.association_members
  with check ((select public.is_superadmin()) or (select public.get_association_role((select auth.uid()))) = 'admin');

alter policy association_members_update_privileged on public.association_members
  using ((select public.is_superadmin()) or (select public.get_association_role((select auth.uid()))) = 'admin')
  with check ((select public.is_superadmin()) or (select public.get_association_role((select auth.uid()))) = 'admin');

alter policy association_members_delete_privileged on public.association_members
  using ((select public.is_superadmin()) or (select public.get_association_role((select auth.uid()))) = 'admin');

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
