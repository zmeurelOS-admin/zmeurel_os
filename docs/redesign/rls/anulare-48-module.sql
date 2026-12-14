-- Anularea migrării 20261217110000_operator_citire_recoltari_tratamente_produse.sql (promptul 48).

begin;
set local lock_timeout = '3s';
alter policy recoltari_select on public.recoltari using (tenant_id = (select public.current_tenant_id()));
alter policy aplicari_tratament_select on public.aplicari_tratament using (tenant_id = (select public.current_tenant_id()));
alter policy aplicari_tratament_produse_select on public.aplicari_tratament_produse using (tenant_id = (select public.current_tenant_id()));
alter policy produse_select_tenant on public.produse using (tenant_id = (select public.current_tenant_id()));
commit;
