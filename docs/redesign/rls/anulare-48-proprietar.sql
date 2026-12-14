-- Anularea migrării 20261217120000_operator_citire_setari_stoc.sql (promptul 48): politicile de citire ca înainte.

begin;
set local lock_timeout = '3s';
alter policy tenant_settings_select on public.tenant_settings using (tenant_id = (select public.current_tenant_id()));
alter policy ajustari_stoc_select on public.ajustari_stoc using (tenant_id = (select public.current_tenant_id()));
alter policy miscari_stoc_select on public.miscari_stoc using (tenant_id = (select public.current_tenant_id()));
alter policy stock_reservations_select on public.stock_reservations using (tenant_id = (select public.current_tenant_id()));
commit;
