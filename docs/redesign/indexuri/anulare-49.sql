-- Anularea migrării 20261218110000_indexuri_duble.sql (promptul 49): reface cele 26 de indexuri, exact cu definițiile din
-- producție (pg_indexes, 14.12.2026; docs/redesign/indexuri/indexuri-productie.json). Se poate rula de mai multe ori.
-- Cât se construiește un index, scrierile în tabelul lui așteaptă.

begin;
set local lock_timeout = '3s';

create index if not exists analytics_events_created_at_idx on public.analytics_events using btree (created_at desc);
create index if not exists analytics_events_module_idx on public.analytics_events using btree (module);
create index if not exists analytics_events_event_name_idx on public.analytics_events using btree (event_name);
create index if not exists analytics_events_tenant_id_idx on public.analytics_events using btree (tenant_id);
create index if not exists recoltari_parcela_id_idx on public.recoltari using btree (parcela_id);
create index if not exists vanzari_client_id_idx on public.vanzari using btree (client_id);
create index if not exists idx_cheltuieli_tenant on public.cheltuieli_diverse using btree (tenant_id);
create index if not exists idx_recoltari_tenant on public.recoltari using btree (tenant_id);
create index if not exists idx_activitati_tenant on public.activitati_agricole using btree (tenant_id);
create index if not exists idx_vanzari_tenant on public.vanzari using btree (tenant_id);
create index if not exists comenzi_tenant_idx on public.comenzi using btree (tenant_id);
create index if not exists idx_clienti_tenant on public.clienti using btree (tenant_id);
create index if not exists idx_culegatori_tenant on public.culegatori using btree (tenant_id);
create index if not exists idx_investitii_tenant on public.investitii using btree (tenant_id);
create index if not exists idx_parcele_tenant on public.parcele using btree (tenant_id);
create index if not exists profiles_tenant_id_idx on public.profiles using btree (tenant_id);
create index if not exists ajustari_stoc_tenant_idx on public.ajustari_stoc using btree (tenant_id);
create index if not exists alert_dismissals_user_tenant_idx on public.alert_dismissals using btree (tenant_id, user_id, dismissed_on);
create index if not exists crop_varieties_tenant_id_idx on public.crop_varieties using btree (tenant_id);
create index if not exists crops_tenant_id_idx on public.crops using btree (tenant_id);
create index if not exists farm_invites_token_idx on public.farm_invites using btree (token);
create index if not exists shop_campaign_milestones_campaign_id_threshold_idx on public.shop_campaign_milestones using btree (campaign_id, threshold);
create index if not exists idx_tenant_settings_tenant_id on public.tenant_settings using btree (tenant_id);
create index if not exists idx_vanzari_butasi_tenant on public.vanzari_butasi using btree (tenant_id);
create index if not exists vanzari_butasi_items_tenant_id_idx on public.vanzari_butasi_items using btree (tenant_id);
create index if not exists idx_activitati_extra_tenant on public.activitati_extra_season using btree (tenant_id);

commit;
