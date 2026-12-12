-- Promptul 46, §3: numele și telefoanele clienților stau și în comenzi, în comenzile magazinului și la butași. Le citește
-- proprietarul și operatorul cu Comenzi sau Livrări (comenzile, și cel cu Clienți); butașii, doar proprietarul.
-- `comenzi_association_select` (Asociația) rămâne neatinsă.
--
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase, tot fișierul odată, DUPĂ ce aplicația din promptul 46
-- e publicată. Se poate rula de mai multe ori.
--
-- Totul sau nimic: garda de la început oprește migrarea dacă o politică nu mai e cea citită din producție pe 13.12.2026
-- (`i` = amprenta de azi, `d` = cea de după), iar cea de la sfârșit anulează tot dacă ceva a ieșit altfel. Dacă un tabel e
-- ținut ocupat peste 3 secunde, migrarea se anulează singură („lock timeout”): se rulează din nou.
--
-- Anulare: docs/redesign/rls/anulare-46-comenzi.sql.

begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"public","t":"comenzi","p":"comenzi_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"fdd3a1a9c9ebc0ac1d4c5f0d5ee8d08f"},
  {"s":"public","t":"shop_orders","p":"authenticated can select shop_orders","i":"4a038d3458ca540971c6c90756e1ad60","d":"65691dedcd76f49f6fe3fc0ed873939f"},
  {"s":"public","t":"shop_order_erp_links","p":"shop_order_erp_links_tenant_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"65691dedcd76f49f6fe3fc0ed873939f"},
  {"s":"public","t":"vanzari_butasi","p":"vanzari_butasi_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"},
  {"s":"public","t":"vanzari_butasi_items","p":"vanzari_butasi_items_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"c5d905458db695262eb8cffc244805e1"}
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

alter policy comenzi_select on public.comenzi
  using (tenant_id = (select public.current_tenant_id()) and ((select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi')) or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari')) or (select public.operator_can_read('clienti'))));

alter policy "authenticated can select shop_orders" on public.shop_orders
  using (tenant_id = (select public.current_tenant_id()) and ((select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi')) or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari'))));

alter policy shop_order_erp_links_tenant_select on public.shop_order_erp_links
  using (tenant_id = (select public.current_tenant_id()) and ((select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi')) or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari'))));

alter policy vanzari_butasi_select on public.vanzari_butasi
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

alter policy vanzari_butasi_items_select on public.vanzari_butasi_items
  using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));

-- Întoarce comenzile magazinului oricărui operator; nu o cheamă nimic.
revoke execute on function public.list_shop_orders_in_delivery_today() from public, anon, authenticated;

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
