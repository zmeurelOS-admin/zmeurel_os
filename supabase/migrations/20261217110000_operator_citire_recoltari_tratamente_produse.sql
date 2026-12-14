-- Promptul 48: recoltările, tratamentele aplicate și produsele se citesc întreg doar cu dreptul pe modulul lor.
-- NEAPLICATĂ la scriere. Se aplică DUPĂ 20261217100000 și după publicarea aplicației, tot fișierul odată.
-- Anulare: docs/redesign/rls/anulare-48-module.sql

begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"public","t":"recoltari","p":"recoltari_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"9be16bdf954dfc0b199127ed784297f3"},
  {"s":"public","t":"aplicari_tratament","p":"aplicari_tratament_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"883ed8e7826db674a86bad1992c04a40"},
  {"s":"public","t":"aplicari_tratament_produse","p":"aplicari_tratament_produse_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"883ed8e7826db674a86bad1992c04a40"},
  {"s":"public","t":"produse","p":"produse_select_tenant","i":"4a038d3458ca540971c6c90756e1ad60","d":"d4f1ed9d80feba1637c1b09d45972c6c"}
]$lista$;

do $garda_inainte$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where (a is null and i is not null) or a not in (coalesce(i, d), d))
  into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici schimbate sau lipsă față de 14.12.2026 (nimic nu s-a modificat): %', v_rele; end if;
end;
$garda_inainte$;

alter policy recoltari_select on public.recoltari
  using (tenant_id = (select public.current_tenant_id())
    and ((select public.operator_can_read('recoltari')) or (select public.operator_can_read('culegatori'))));

alter policy aplicari_tratament_select on public.aplicari_tratament
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('tratamente')));

alter policy aplicari_tratament_produse_select on public.aplicari_tratament_produse
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('tratamente')));

alter policy produse_select_tenant on public.produse
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('produse')));

do $garda_dupa$
declare v_rele text;
begin
  select string_agg(t || ' / ' || p, ', ') filter (where a is null or a <> d) into v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_rele is not null then raise exception 'Politici ieșite altfel decât în plan (nimic nu s-a salvat): %', v_rele; end if;
end;
$garda_dupa$;

commit;
