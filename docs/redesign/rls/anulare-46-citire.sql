-- Anularea migrării 20261213210000_operator_citire_pe_module.sql (promptul 46).
-- Politicile, exact cum erau în producție pe 13.12.2026.

begin;
set local lock_timeout = '3s';
set local search_path = '';

alter policy activitati_agricole_select on public.activitati_agricole
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy activitati_extra_season_select on public.activitati_extra_season
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy clienti_select on public.clienti
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy configurari_parcela_sezon_select on public.configurari_parcela_sezon
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy culegatori_select on public.culegatori
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy culture_stage_logs_select on public.culture_stage_logs
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy culturi_select on public.culturi
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy etape_cultura_select on public.etape_cultura
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy parcele_select on public.parcele
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy planuri_linii_exceptii_insert on public.planuri_linii_exceptii
  with check (((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)) AND (public.is_tenant_owner(tenant_id) OR ( SELECT public.operator_can_write('tratamente'::text) AS operator_can_write)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_exceptii.plan_linie_id) AND (l.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id))))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_exceptii.parcela_id) AND (p.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)))))));

alter policy planuri_linii_sarite_insert on public.planuri_linii_sarite
  with check (((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)) AND (public.is_tenant_owner(tenant_id) OR ( SELECT public.operator_can_write('tratamente'::text) AS operator_can_write)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_sarite.plan_linie_id) AND (l.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id))))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_sarite.parcela_id) AND (p.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)))))));

alter policy planuri_linii_sarite_update on public.planuri_linii_sarite
  using (((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)) AND (public.is_tenant_owner(tenant_id) OR ( SELECT public.operator_can_write('tratamente'::text) AS operator_can_write))))
  with check (((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)) AND (public.is_tenant_owner(tenant_id) OR ( SELECT public.operator_can_write('tratamente'::text) AS operator_can_write)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_sarite.plan_linie_id) AND (l.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id))))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_sarite.parcela_id) AND (p.tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)))))));

alter policy solar_climate_logs_select on public.solar_climate_logs
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

alter policy stadii_fenologice_parcela_select on public.stadii_fenologice_parcela
  using ((tenant_id = ( SELECT public.current_tenant_id() AS current_tenant_id)));

commit;
