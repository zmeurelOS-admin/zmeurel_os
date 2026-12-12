-- Anularea migrării 20261213220000_operator_citire_comenzi.sql (promptul 46).
-- Politicile, exact cum erau în producție pe 13.12.2026.

begin;
set local lock_timeout = '3s';
set local search_path = '';

alter policy comenzi_select on public.comenzi
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy shop_order_erp_links_tenant_select on public.shop_order_erp_links
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy "authenticated can select shop_orders" on public.shop_orders
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy vanzari_butasi_select on public.vanzari_butasi
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy vanzari_butasi_items_select on public.vanzari_butasi_items
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

grant execute on function public.list_shop_orders_in_delivery_today() to authenticated;

commit;
