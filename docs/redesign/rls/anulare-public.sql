-- Anularea migrării 20261213100000_rls_inveleste_public.sql (promptul 42, §1): expresiile din producție de dinainte, citite la
-- 2026-12-12 21:43:03.139567+00. Drepturile sunt aceleași în ambele forme; se rulează doar dacă apare o problemă.
-- GENERATĂ de scripts/rls-inveleste.mjs. Nu se editează de mână.

begin;
set local lock_timeout = '3s';
set local search_path = '';

alter policy activitati_agricole_delete on public.activitati_agricole
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy activitati_agricole_insert on public.activitati_agricole
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('activitati'::text))));

alter policy activitati_agricole_select on public.activitati_agricole
  using ((tenant_id = public.current_tenant_id()));

alter policy activitati_agricole_update on public.activitati_agricole
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('activitati'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('activitati'::text))));

alter policy activitati_extra_season_delete on public.activitati_extra_season
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy activitati_extra_season_insert on public.activitati_extra_season
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('activitati'::text))));

alter policy activitati_extra_season_select on public.activitati_extra_season
  using ((tenant_id = public.current_tenant_id()));

alter policy activitati_extra_season_update on public.activitati_extra_season
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('activitati'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('activitati'::text))));

alter policy ajustari_stoc_select on public.ajustari_stoc
  using ((tenant_id = public.current_tenant_id()));

alter policy alert_dismissals_delete on public.alert_dismissals
  using (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = public.current_tenant_id())));

alter policy alert_dismissals_insert on public.alert_dismissals
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = public.current_tenant_id())));

alter policy alert_dismissals_select on public.alert_dismissals
  using (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = public.current_tenant_id())));

alter policy alert_dismissals_update on public.alert_dismissals
  using (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = public.current_tenant_id())))
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = public.current_tenant_id())));

alter policy analize_fructe_delete on public.analize_fructe
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy analize_fructe_insert on public.analize_fructe
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy analize_fructe_select on public.analize_fructe
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy analize_fructe_update on public.analize_fructe
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy analize_fructe_parcele_delete on public.analize_fructe_parcele
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy analize_fructe_parcele_insert on public.analize_fructe_parcele
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy analize_fructe_parcele_select on public.analize_fructe_parcele
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy analize_fructe_substante_delete on public.analize_fructe_substante
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy analize_fructe_substante_insert on public.analize_fructe_substante
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy analize_fructe_substante_select on public.analize_fructe_substante
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy analize_fructe_substante_update on public.analize_fructe_substante
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy analytics_events_insert_own_tenant on public.analytics_events
  with check (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = public.current_tenant_id())));

alter policy analytics_events_select_own on public.analytics_events
  using (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = public.current_tenant_id())));

alter policy analytics_events_superadmin_delete on public.analytics_events
  using (public.is_superadmin());

alter policy analytics_events_superadmin_insert on public.analytics_events
  with check (public.is_superadmin());

alter policy analytics_events_superadmin_select on public.analytics_events
  using (public.is_superadmin());

alter policy analytics_events_superadmin_update on public.analytics_events
  using (public.is_superadmin())
  with check (public.is_superadmin());

alter policy aplicari_tratament_delete on public.aplicari_tratament
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy aplicari_tratament_insert on public.aplicari_tratament
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy aplicari_tratament_select on public.aplicari_tratament
  using ((tenant_id = public.current_tenant_id()));

alter policy aplicari_tratament_update on public.aplicari_tratament
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy aplicari_tratament_produse_delete on public.aplicari_tratament_produse
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy aplicari_tratament_produse_insert on public.aplicari_tratament_produse
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text)) AND (EXISTS ( SELECT 1
   FROM public.aplicari_tratament aplicare
  WHERE ((aplicare.id = aplicari_tratament_produse.aplicare_id) AND (aplicare.tenant_id = public.current_tenant_id())))) AND ((plan_linie_produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linie_produse plan_produs
  WHERE ((plan_produs.id = aplicari_tratament_produse.plan_linie_produs_id) AND (plan_produs.tenant_id = public.current_tenant_id()))))) AND ((produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare produs
  WHERE ((produs.id = aplicari_tratament_produse.produs_id) AND ((produs.tenant_id IS NULL) OR (produs.tenant_id = public.current_tenant_id()))))))));

alter policy aplicari_tratament_produse_select on public.aplicari_tratament_produse
  using ((tenant_id = public.current_tenant_id()));

alter policy aplicari_tratament_produse_update on public.aplicari_tratament_produse
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text)) AND (EXISTS ( SELECT 1
   FROM public.aplicari_tratament aplicare
  WHERE ((aplicare.id = aplicari_tratament_produse.aplicare_id) AND (aplicare.tenant_id = public.current_tenant_id())))) AND ((plan_linie_produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linie_produse plan_produs
  WHERE ((plan_produs.id = aplicari_tratament_produse.plan_linie_produs_id) AND (plan_produs.tenant_id = public.current_tenant_id()))))) AND ((produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare produs
  WHERE ((produs.id = aplicari_tratament_produse.produs_id) AND ((produs.tenant_id IS NULL) OR (produs.tenant_id = public.current_tenant_id()))))))));

alter policy association_members_delete_privileged on public.association_members
  using ((public.is_superadmin() OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

alter policy association_members_insert_privileged on public.association_members
  with check ((public.is_superadmin() OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

alter policy association_members_select_superadmin on public.association_members
  using (public.is_superadmin());

alter policy association_members_update_privileged on public.association_members
  using ((public.is_superadmin() OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))))
  with check ((public.is_superadmin() OR (EXISTS ( SELECT 1
   FROM public.association_members am
  WHERE ((am.user_id = ( SELECT auth.uid() AS uid)) AND (am.role = 'admin'::text))))));

alter policy audit_logs_superadmin_delete on public.audit_logs
  using (public.is_superadmin());

alter policy audit_logs_superadmin_insert on public.audit_logs
  with check (public.is_superadmin());

alter policy audit_logs_superadmin_select on public.audit_logs
  using (public.is_superadmin());

alter policy audit_logs_superadmin_update on public.audit_logs
  using (public.is_superadmin())
  with check (public.is_superadmin());

alter policy capcane_montate_delete on public.capcane_montate
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy capcane_montate_insert on public.capcane_montate
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy capcane_montate_select on public.capcane_montate
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy capcane_montate_update on public.capcane_montate
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy capcane_verificari_delete on public.capcane_verificari
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy capcane_verificari_insert on public.capcane_verificari
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy capcane_verificari_select on public.capcane_verificari
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy capcane_verificari_update on public.capcane_verificari
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy cheltuieli_diverse_delete on public.cheltuieli_diverse
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR (public.operator_can_write('recoltari'::text) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))));

alter policy cheltuieli_diverse_insert on public.cheltuieli_diverse
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR (public.operator_can_write('recoltari'::text) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))));

alter policy cheltuieli_diverse_select on public.cheltuieli_diverse
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR (public.operator_can_write('recoltari'::text) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))));

alter policy cheltuieli_diverse_update on public.cheltuieli_diverse
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR (public.operator_can_write('recoltari'::text) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR (public.operator_can_write('recoltari'::text) AND ((categorie)::text = 'Manoperă cules'::text) AND (descriere ~~ '[AUTO_MANOPERA]%'::text)))));

alter policy cheltuieli_recurente_delete on public.cheltuieli_recurente
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy cheltuieli_recurente_insert on public.cheltuieli_recurente
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy cheltuieli_recurente_select on public.cheltuieli_recurente
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy cheltuieli_recurente_update on public.cheltuieli_recurente
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy clienti_delete on public.clienti
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy clienti_insert on public.clienti
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('clienti'::text))));

alter policy clienti_select on public.clienti
  using ((tenant_id = public.current_tenant_id()));

alter policy clienti_update on public.clienti
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('clienti'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('clienti'::text))));

alter policy comenzi_delete on public.comenzi
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy comenzi_insert on public.comenzi
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('comenzi'::text))));

alter policy comenzi_select on public.comenzi
  using ((tenant_id = public.current_tenant_id()));

alter policy comenzi_update on public.comenzi
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('comenzi'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('comenzi'::text))));

alter policy configurari_parcela_sezon_delete on public.configurari_parcela_sezon
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy configurari_parcela_sezon_insert on public.configurari_parcela_sezon
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy configurari_parcela_sezon_select on public.configurari_parcela_sezon
  using ((tenant_id = public.current_tenant_id()));

alter policy configurari_parcela_sezon_update on public.configurari_parcela_sezon
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy "Superadmin can read consent_events" on public.consent_events
  using (public.is_superadmin());

alter policy crop_varieties_delete on public.crop_varieties
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy crop_varieties_insert on public.crop_varieties
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy crop_varieties_select on public.crop_varieties
  using (((tenant_id IS NULL) OR (tenant_id = public.current_tenant_id())));

alter policy crop_varieties_superadmin_all on public.crop_varieties
  using (public.is_superadmin())
  with check (public.is_superadmin());

alter policy crop_varieties_update on public.crop_varieties
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy crops_delete on public.crops
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy crops_insert on public.crops
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy crops_select on public.crops
  using (((tenant_id IS NULL) OR (tenant_id = public.current_tenant_id())));

alter policy crops_superadmin_delete on public.crops
  using (public.is_superadmin());

alter policy crops_superadmin_insert on public.crops
  with check (public.is_superadmin());

alter policy crops_superadmin_select on public.crops
  using (public.is_superadmin());

alter policy crops_superadmin_update on public.crops
  using (public.is_superadmin())
  with check (public.is_superadmin());

alter policy crops_update on public.crops
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy culegatori_delete on public.culegatori
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy culegatori_insert on public.culegatori
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('culegatori'::text))));

alter policy culegatori_select on public.culegatori
  using ((tenant_id = public.current_tenant_id()));

alter policy culegatori_update on public.culegatori
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('culegatori'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('culegatori'::text))));

alter policy culture_stage_logs_delete on public.culture_stage_logs
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy culture_stage_logs_insert on public.culture_stage_logs
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy culture_stage_logs_select on public.culture_stage_logs
  using ((tenant_id = public.current_tenant_id()));

alter policy culture_stage_logs_update on public.culture_stage_logs
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy culturi_delete on public.culturi
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy culturi_insert on public.culturi
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy culturi_select on public.culturi
  using ((tenant_id = public.current_tenant_id()));

alter policy culturi_superadmin_delete on public.culturi
  using (public.is_superadmin());

alter policy culturi_superadmin_insert on public.culturi
  with check (public.is_superadmin());

alter policy culturi_superadmin_select on public.culturi
  using (public.is_superadmin());

alter policy culturi_superadmin_update on public.culturi
  using (public.is_superadmin())
  with check (public.is_superadmin());

alter policy culturi_update on public.culturi
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy etape_cultura_delete on public.etape_cultura
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy etape_cultura_insert on public.etape_cultura
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy etape_cultura_select on public.etape_cultura
  using ((tenant_id = public.current_tenant_id()));

alter policy etape_cultura_update on public.etape_cultura
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy farmer_legal_docs_delete_own on public.farmer_legal_docs
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_legal_docs_insert_own on public.farmer_legal_docs
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_legal_docs_select_own on public.farmer_legal_docs
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_legal_docs_select_superadmin on public.farmer_legal_docs
  using (public.is_superadmin());

alter policy farmer_legal_docs_update_own on public.farmer_legal_docs
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_legal_docs_update_superadmin on public.farmer_legal_docs
  using (public.is_superadmin())
  with check (public.is_superadmin());

alter policy farmer_weekly_summary_runs_delete on public.farmer_weekly_summary_runs
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_weekly_summary_runs_insert on public.farmer_weekly_summary_runs
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy farmer_weekly_summary_runs_select on public.farmer_weekly_summary_runs
  using ((tenant_id = public.current_tenant_id()));

alter policy farmer_weekly_summary_runs_update on public.farmer_weekly_summary_runs
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy integrations_google_contacts_admin_delete on public.integrations_google_contacts
  using (((( SELECT auth.uid() AS uid) = user_id) AND public.is_superadmin()));

alter policy integrations_google_contacts_admin_insert on public.integrations_google_contacts
  with check (((( SELECT auth.uid() AS uid) = user_id) AND public.is_superadmin() AND (tenant_id = ( SELECT tenants.id
   FROM public.tenants
  WHERE (tenants.owner_user_id = ( SELECT auth.uid() AS uid))
 LIMIT 1))));

alter policy integrations_google_contacts_admin_select on public.integrations_google_contacts
  using (((( SELECT auth.uid() AS uid) = user_id) AND public.is_superadmin()));

alter policy integrations_google_contacts_admin_update on public.integrations_google_contacts
  using (((( SELECT auth.uid() AS uid) = user_id) AND public.is_superadmin()))
  with check (((( SELECT auth.uid() AS uid) = user_id) AND public.is_superadmin() AND (tenant_id = ( SELECT tenants.id
   FROM public.tenants
  WHERE (tenants.owner_user_id = ( SELECT auth.uid() AS uid))
 LIMIT 1))));

alter policy integrations_google_contacts_superadmin_delete on public.integrations_google_contacts
  using (public.is_superadmin());

alter policy integrations_google_contacts_superadmin_insert on public.integrations_google_contacts
  with check (public.is_superadmin());

alter policy integrations_google_contacts_superadmin_select on public.integrations_google_contacts
  using (public.is_superadmin());

alter policy integrations_google_contacts_superadmin_update on public.integrations_google_contacts
  using (public.is_superadmin())
  with check (public.is_superadmin());

alter policy investitii_delete on public.investitii
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy investitii_insert on public.investitii
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy investitii_select on public.investitii
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy investitii_update on public.investitii
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy magazie_miscari_delete on public.magazie_miscari
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id) AND (tip <> 'iesire_tratament'::text)));

alter policy magazie_miscari_insert on public.magazie_miscari
  with check (((tenant_id = public.current_tenant_id()) AND (tip = ANY (ARRAY['intrare'::text, 'corectie'::text])) AND (aplicare_produs_id IS NULL) AND (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare p
  WHERE ((p.id = magazie_miscari.produs_id) AND ((p.tenant_id IS NULL) OR (p.tenant_id = public.current_tenant_id()))))) AND ((cheltuiala_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.cheltuieli_diverse c
  WHERE ((c.id = magazie_miscari.cheltuiala_id) AND (c.tenant_id = public.current_tenant_id()))))) AND (public.is_tenant_owner(tenant_id) OR (public.operator_can_write('tratamente'::text) AND (pret_total_lei IS NULL) AND (cheltuiala_id IS NULL)))));

alter policy magazie_miscari_select on public.magazie_miscari
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy magazie_miscari_update on public.magazie_miscari
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id) AND (tip <> 'iesire_tratament'::text)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id) AND (tip = ANY (ARRAY['intrare'::text, 'corectie'::text])) AND (aplicare_produs_id IS NULL)));

alter policy magazie_produse_delete on public.magazie_produse
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy magazie_produse_insert on public.magazie_produse
  with check (((tenant_id = public.current_tenant_id()) AND public.operator_can_write('tratamente'::text) AND (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare p
  WHERE ((p.id = magazie_produse.produs_id) AND ((p.tenant_id IS NULL) OR (p.tenant_id = public.current_tenant_id())))))));

alter policy magazie_produse_select on public.magazie_produse
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy magazie_produse_update on public.magazie_produse
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_write('tratamente'::text)))
  with check (((tenant_id = public.current_tenant_id()) AND public.operator_can_write('tratamente'::text)));

alter policy memento_analize_sezon_insert on public.memento_analize_sezon
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy memento_analize_sezon_select on public.memento_analize_sezon
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy memento_analize_sezon_update on public.memento_analize_sezon
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy "Superadmin can read message_log" on public.message_log
  using (public.is_superadmin());

alter policy meteo_cache_insert on public.meteo_cache
  with check ((tenant_id = public.current_tenant_id()));

alter policy meteo_cache_select on public.meteo_cache
  using ((tenant_id = public.current_tenant_id()));

alter policy meteo_cache_update on public.meteo_cache
  using ((tenant_id = public.current_tenant_id()))
  with check ((tenant_id = public.current_tenant_id()));

alter policy miscari_stoc_delete on public.miscari_stoc
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy miscari_stoc_insert on public.miscari_stoc
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy miscari_stoc_select on public.miscari_stoc
  using ((tenant_id = public.current_tenant_id()));

alter policy miscari_stoc_update on public.miscari_stoc
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy nomenclatoare_delete on public.nomenclatoare
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy nomenclatoare_insert on public.nomenclatoare
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy nomenclatoare_select on public.nomenclatoare
  using ((tenant_id = public.current_tenant_id()));

alter policy nomenclatoare_update on public.nomenclatoare
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy notificari_preferinte_insert_own on public.notificari_preferinte
  with check ((user_id = auth.uid()));

alter policy notificari_preferinte_select_own on public.notificari_preferinte
  using ((user_id = auth.uid()));

alter policy notificari_preferinte_update_own on public.notificari_preferinte
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));

alter policy parcele_delete on public.parcele
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy parcele_insert on public.parcele
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy parcele_select on public.parcele
  using ((tenant_id = public.current_tenant_id()));

alter policy parcele_update on public.parcele
  using ((tenant_id = public.current_tenant_id()))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy parcele_planuri_delete on public.parcele_planuri
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy parcele_planuri_insert on public.parcele_planuri
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy parcele_planuri_select on public.parcele_planuri
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy parcele_planuri_update on public.parcele_planuri
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy planuri_anuntate_select on public.planuri_anuntate
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy planuri_linii_exceptii_delete on public.planuri_linii_exceptii
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy planuri_linii_exceptii_insert on public.planuri_linii_exceptii
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_exceptii.plan_linie_id) AND (l.tenant_id = public.current_tenant_id())))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_exceptii.parcela_id) AND (p.tenant_id = public.current_tenant_id()))))));

alter policy planuri_linii_exceptii_select on public.planuri_linii_exceptii
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy planuri_linii_sarite_delete on public.planuri_linii_sarite
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy planuri_linii_sarite_insert on public.planuri_linii_sarite
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_sarite.plan_linie_id) AND (l.tenant_id = public.current_tenant_id())))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_sarite.parcela_id) AND (p.tenant_id = public.current_tenant_id()))))));

alter policy planuri_linii_sarite_select on public.planuri_linii_sarite
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy planuri_linii_sarite_update on public.planuri_linii_sarite
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii l
  WHERE ((l.id = planuri_linii_sarite.plan_linie_id) AND (l.tenant_id = public.current_tenant_id())))) AND (EXISTS ( SELECT 1
   FROM public.parcele p
  WHERE ((p.id = planuri_linii_sarite.parcela_id) AND (p.tenant_id = public.current_tenant_id()))))));

alter policy planuri_template_superadmin_write on public.planuri_template
  using (public.is_superadmin(( SELECT auth.uid() AS uid)))
  with check (public.is_superadmin(( SELECT auth.uid() AS uid)));

alter policy planuri_template_linii_superadmin_write on public.planuri_template_linii
  using (public.is_superadmin(( SELECT auth.uid() AS uid)))
  with check (public.is_superadmin(( SELECT auth.uid() AS uid)));

alter policy planuri_tratament_delete on public.planuri_tratament
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy planuri_tratament_insert on public.planuri_tratament
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy planuri_tratament_select on public.planuri_tratament
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy planuri_tratament_update on public.planuri_tratament
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy planuri_tratament_linie_produse_delete on public.planuri_tratament_linie_produse
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy planuri_tratament_linie_produse_insert on public.planuri_tratament_linie_produse
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii linie
  WHERE ((linie.id = planuri_tratament_linie_produse.plan_linie_id) AND (linie.tenant_id = public.current_tenant_id())))) AND ((produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare produs
  WHERE ((produs.id = planuri_tratament_linie_produse.produs_id) AND ((produs.tenant_id IS NULL) OR (produs.tenant_id = public.current_tenant_id()))))))));

alter policy planuri_tratament_linie_produse_select on public.planuri_tratament_linie_produse
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy planuri_tratament_linie_produse_update on public.planuri_tratament_linie_produse
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text)) AND (EXISTS ( SELECT 1
   FROM public.planuri_tratament_linii linie
  WHERE ((linie.id = planuri_tratament_linie_produse.plan_linie_id) AND (linie.tenant_id = public.current_tenant_id())))) AND ((produs_id IS NULL) OR (EXISTS ( SELECT 1
   FROM public.produse_fitosanitare produs
  WHERE ((produs.id = planuri_tratament_linie_produse.produs_id) AND ((produs.tenant_id IS NULL) OR (produs.tenant_id = public.current_tenant_id()))))))));

alter policy planuri_tratament_linii_delete on public.planuri_tratament_linii
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy planuri_tratament_linii_insert on public.planuri_tratament_linii
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy planuri_tratament_linii_select on public.planuri_tratament_linii
  using (((tenant_id = public.current_tenant_id()) AND public.operator_can_read('tratamente'::text)));

alter policy planuri_tratament_linii_update on public.planuri_tratament_linii
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy produse_delete_tenant on public.produse
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy produse_insert_tenant on public.produse
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('produse'::text))));

alter policy produse_select_tenant on public.produse
  using ((tenant_id = public.current_tenant_id()));

alter policy produse_update_tenant on public.produse
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('produse'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('produse'::text))));

alter policy produse_fitosanitare_delete on public.produse_fitosanitare
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy produse_fitosanitare_insert on public.produse_fitosanitare
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy produse_fitosanitare_select on public.produse_fitosanitare
  using (((tenant_id IS NULL) OR (tenant_id = public.current_tenant_id())));

alter policy produse_fitosanitare_update on public.produse_fitosanitare
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('tratamente'::text))));

alter policy profiles_insert_own on public.profiles
  with check ((id = auth.uid()));

alter policy profiles_select_superadmin on public.profiles
  using (public.is_superadmin(( SELECT auth.uid() AS uid)));

alter policy profiles_superadmin_select on public.profiles
  using (public.is_superadmin());

alter policy recoltari_delete on public.recoltari
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy recoltari_insert on public.recoltari
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('recoltari'::text))));

alter policy recoltari_select on public.recoltari
  using ((tenant_id = public.current_tenant_id()));

alter policy recoltari_update on public.recoltari
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('recoltari'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('recoltari'::text))));

alter policy reguli_recomandare_superadmin_write on public.reguli_recomandare_platforma
  using (public.is_superadmin(( SELECT auth.uid() AS uid)))
  with check (public.is_superadmin(( SELECT auth.uid() AS uid)));

alter policy "authenticated can select adjustments" on public.shop_campaign_adjustments
  using ((campaign_id IN ( SELECT shop_campaigns.id
   FROM public.shop_campaigns
  WHERE (shop_campaigns.tenant_id = public.current_tenant_id()))));

alter policy "authenticated can select rewards" on public.shop_campaign_milestone_rewards
  using ((campaign_id IN ( SELECT shop_campaigns.id
   FROM public.shop_campaigns
  WHERE (shop_campaigns.tenant_id = public.current_tenant_id()))));

alter policy "authenticated can select milestones" on public.shop_campaign_milestones
  using ((campaign_id IN ( SELECT shop_campaigns.id
   FROM public.shop_campaigns
  WHERE (shop_campaigns.tenant_id = public.current_tenant_id()))));

alter policy "authenticated can select own campaigns" on public.shop_campaigns
  using ((tenant_id = public.current_tenant_id()));

alter policy shop_campaigns_delete on public.shop_campaigns
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy shop_campaigns_insert on public.shop_campaigns
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy shop_campaigns_update on public.shop_campaigns
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy shop_notify_requests_superadmin_select on public.shop_notify_requests
  using (public.is_superadmin());

alter policy "superadmin can update shop_notify_requests" on public.shop_notify_requests
  using (public.is_superadmin())
  with check (public.is_superadmin());

alter policy shop_order_erp_links_tenant_select on public.shop_order_erp_links
  using ((tenant_id = public.current_tenant_id()));

alter policy "authenticated can select shop_orders" on public.shop_orders
  using ((tenant_id = public.current_tenant_id()));

alter policy "authenticated can update shop_orders" on public.shop_orders
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('comenzi'::text) OR public.operator_can_write('livrari'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('comenzi'::text) OR public.operator_can_write('livrari'::text))));

alter policy "superadmin can all shop_products" on public.shop_products
  using (public.is_superadmin())
  with check (public.is_superadmin());

alter policy solar_climate_logs_delete on public.solar_climate_logs
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy solar_climate_logs_insert on public.solar_climate_logs
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy solar_climate_logs_select on public.solar_climate_logs
  using ((tenant_id = public.current_tenant_id()));

alter policy solar_climate_logs_update on public.solar_climate_logs
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy stadii_fenologice_parcela_delete on public.stadii_fenologice_parcela
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy stadii_fenologice_parcela_insert on public.stadii_fenologice_parcela
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy stadii_fenologice_parcela_select on public.stadii_fenologice_parcela
  using ((tenant_id = public.current_tenant_id()));

alter policy stadii_fenologice_parcela_update on public.stadii_fenologice_parcela
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('parcele'::text))));

alter policy stock_reservations_delete on public.stock_reservations
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy stock_reservations_insert on public.stock_reservations
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('comenzi'::text))));

alter policy stock_reservations_select on public.stock_reservations
  using ((tenant_id = public.current_tenant_id()));

alter policy stock_reservations_update on public.stock_reservations
  using (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('comenzi'::text))))
  with check (((tenant_id = public.current_tenant_id()) AND (public.is_tenant_owner(tenant_id) OR public.operator_can_write('comenzi'::text))));

alter policy tenant_settings_insert on public.tenant_settings
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy tenant_settings_select on public.tenant_settings
  using ((tenant_id = public.current_tenant_id()));

alter policy tenant_settings_update on public.tenant_settings
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy tenants_owner_or_superadmin_insert on public.tenants
  with check (((owner_user_id = ( SELECT auth.uid() AS uid)) OR public.is_superadmin()));

alter policy tenants_owner_or_superadmin_select on public.tenants
  using (((owner_user_id = ( SELECT auth.uid() AS uid)) OR public.is_superadmin()));

alter policy tenants_superadmin_delete on public.tenants
  using (public.is_superadmin());

alter policy tenants_superadmin_update on public.tenants
  using (public.is_superadmin(( SELECT auth.uid() AS uid)))
  with check (public.is_superadmin(( SELECT auth.uid() AS uid)));

alter policy vanzari_delete on public.vanzari
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_insert on public.vanzari
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_select on public.vanzari
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_update on public.vanzari
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_delete on public.vanzari_butasi
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_insert on public.vanzari_butasi
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_select on public.vanzari_butasi
  using ((tenant_id = public.current_tenant_id()));

alter policy vanzari_butasi_update on public.vanzari_butasi
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_items_delete on public.vanzari_butasi_items
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_items_insert on public.vanzari_butasi_items
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_items_select on public.vanzari_butasi_items
  using ((tenant_id = public.current_tenant_id()));

alter policy vanzari_butasi_items_update on public.vanzari_butasi_items
  using (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)))
  with check (((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id)));

alter policy vanzari_butasi_plati_owner_select on public.vanzari_butasi_plati
  using ((public.is_tenant_owner(tenant_id) OR public.is_superadmin()));

commit;
