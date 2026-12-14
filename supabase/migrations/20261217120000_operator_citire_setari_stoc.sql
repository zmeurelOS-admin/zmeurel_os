-- Promptul 48: setările fermei și tabelele de stoc se citesc direct doar de proprietar. Operatorul primește din setări
-- doar ce dă setari_pentru_module(), iar stocul vine prin funcțiile lui (RPC), ca până acum.
-- NEAPLICATĂ la scriere. Se aplică DUPĂ 20261217100000 și după publicarea aplicației, tot fișierul odată.
-- Anulare: docs/redesign/rls/anulare-48-proprietar.sql

begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"public","t":"tenant_settings","p":"tenant_settings_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"},
  {"s":"public","t":"ajustari_stoc","p":"ajustari_stoc_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"},
  {"s":"public","t":"miscari_stoc","p":"miscari_stoc_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"},
  {"s":"public","t":"stock_reservations","p":"stock_reservations_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"}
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

alter policy tenant_settings_select on public.tenant_settings
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

alter policy ajustari_stoc_select on public.ajustari_stoc
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

alter policy miscari_stoc_select on public.miscari_stoc
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

alter policy stock_reservations_select on public.stock_reservations
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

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
