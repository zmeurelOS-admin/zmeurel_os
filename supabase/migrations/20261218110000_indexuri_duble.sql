-- Promptul 49: șterge 26 de indexuri care au, pe același tabel, o pereche identică. Nu atinge niciun rând.
-- NEAPLICATĂ la scriere. Se poate rula de mai multe ori.
-- Garda rulează înaintea oricărei ștergeri, pe toată lista: perechea care rămâne există, e validă și are aceeași definiție
-- (tabel, metodă, coloane, ordine, predicat: tot ce scrie `pg_get_indexdef` după nume); la cele trei cu constrângere,
-- perechea e indexul unic al constrângerii. La orice abatere migrarea se oprește și nu se șterge nimic.
-- `drop index` blochează scurt tabelul: de rulat într-o oră liniștită. La „lock timeout” nu s-a schimbat nimic; se reia.
-- Definițiile din producție: docs/redesign/indexuri/indexuri-productie.json. Anulare: docs/redesign/indexuri/anulare-49.sql.

begin;
set local lock_timeout = '3s';

do $garda$
declare
  v_abateri text;
begin
  with lista (sters, pereche, unic, definitie) as (
    values
      ('analytics_events_created_at_idx', 'idx_analytics_events_created_at', false, 'ON public.analytics_events USING btree (created_at DESC)'),
      ('analytics_events_module_idx', 'idx_analytics_events_module', false, 'ON public.analytics_events USING btree (module)'),
      ('analytics_events_event_name_idx', 'idx_analytics_events_event_name', false, 'ON public.analytics_events USING btree (event_name)'),
      ('analytics_events_tenant_id_idx', 'idx_analytics_events_tenant_id', false, 'ON public.analytics_events USING btree (tenant_id)'),
      ('recoltari_parcela_id_idx', 'idx_recoltari_parcela', false, 'ON public.recoltari USING btree (parcela_id)'),
      ('vanzari_client_id_idx', 'idx_vanzari_client', false, 'ON public.vanzari USING btree (client_id)'),
      ('idx_cheltuieli_tenant', 'idx_cheltuieli_diverse_tenant_id', false, 'ON public.cheltuieli_diverse USING btree (tenant_id)'),
      ('idx_recoltari_tenant', 'idx_recoltari_tenant_id', false, 'ON public.recoltari USING btree (tenant_id)'),
      ('idx_activitati_tenant', 'idx_activitati_agricole_tenant_id', false, 'ON public.activitati_agricole USING btree (tenant_id)'),
      ('idx_vanzari_tenant', 'idx_vanzari_tenant_id', false, 'ON public.vanzari USING btree (tenant_id)'),
      ('comenzi_tenant_idx', 'idx_comenzi_tenant_id', false, 'ON public.comenzi USING btree (tenant_id)'),
      ('idx_clienti_tenant', 'idx_clienti_tenant_id', false, 'ON public.clienti USING btree (tenant_id)'),
      ('idx_culegatori_tenant', 'idx_culegatori_tenant_id', false, 'ON public.culegatori USING btree (tenant_id)'),
      ('idx_investitii_tenant', 'idx_investitii_tenant_id', false, 'ON public.investitii USING btree (tenant_id)'),
      ('idx_parcele_tenant', 'idx_parcele_tenant_id', false, 'ON public.parcele USING btree (tenant_id)'),
      ('profiles_tenant_id_idx', 'idx_profiles_tenant_id', false, 'ON public.profiles USING btree (tenant_id)'),
      ('ajustari_stoc_tenant_idx', 'idx_ajustari_stoc_tenant', false, 'ON public.ajustari_stoc USING btree (tenant_id)'),
      ('alert_dismissals_user_tenant_idx', 'alert_dismissals_tenant_user_day_idx', false, 'ON public.alert_dismissals USING btree (tenant_id, user_id, dismissed_on)'),
      ('crop_varieties_tenant_id_idx', 'idx_crop_varieties_tenant_id', false, 'ON public.crop_varieties USING btree (tenant_id)'),
      ('crops_tenant_id_idx', 'idx_crops_tenant_id', false, 'ON public.crops USING btree (tenant_id)'),
      ('farm_invites_token_idx', 'farm_invites_token_key', true, 'ON public.farm_invites USING btree (token)'),
      ('shop_campaign_milestones_campaign_id_threshold_idx', 'shop_campaign_milestones_campaign_id_threshold_key', true, 'ON public.shop_campaign_milestones USING btree (campaign_id, threshold)'),
      ('idx_tenant_settings_tenant_id', 'tenant_settings_tenant_id_key', true, 'ON public.tenant_settings USING btree (tenant_id)'),
      ('idx_vanzari_butasi_tenant', 'idx_vanzari_butasi_tenant_id', false, 'ON public.vanzari_butasi USING btree (tenant_id)'),
      ('vanzari_butasi_items_tenant_id_idx', 'idx_vanzari_butasi_items_tenant_id', false, 'ON public.vanzari_butasi_items USING btree (tenant_id)'),
      ('idx_activitati_extra_tenant', 'idx_activitati_extra_season_tenant_id', false, 'ON public.activitati_extra_season USING btree (tenant_id)')
  ),
  stare as (
    select l.*,
           s.indexrelid as s_id, s.indisunique as s_unic,
           substring(pg_get_indexdef(s.indexrelid) from ' (ON .*)$') as s_def,
           p.indexrelid as p_id, p.indisunique as p_unic,
           p.indisvalid and p.indisready and p.indislive as p_valid,
           substring(pg_get_indexdef(p.indexrelid) from ' (ON .*)$') as p_def,
           exists (select 1 from pg_constraint k where k.conindid = p.indexrelid and k.contype in ('u', 'p')) as p_constrangere
    from lista l
    left join pg_index s on s.indexrelid = to_regclass('public.' || l.sters)
    left join pg_index p on p.indexrelid = to_regclass('public.' || l.pereche)
  )
  select string_agg(sters || ': ' || motiv, '; ' order by sters)
  into v_abateri
  from (
    select sters,
           case
             when p_id is null then 'perechea ' || pereche || ' lipsește'
             when not p_valid then 'perechea ' || pereche || ' nu e validă'
             when p_def is distinct from definitie then 'perechea ' || pereche || ' are altă definiție'
             when p_unic <> unic or p_constrangere <> unic then 'perechea ' || pereche || ' nu mai are felul așteptat (unic, constrângere)'
             -- Lipsa celui de șters nu e o abatere: e a doua rulare.
             when s_id is not null and s_def is distinct from definitie then 'indexul are altă definiție'
             when s_id is not null and s_unic then 'indexul de șters e unic'
           end as motiv
    from stare
  ) a
  where motiv is not null;

  if v_abateri is not null then
    raise exception 'Indexuri schimbate, nu s-a șters nimic: %', v_abateri;
  end if;
end
$garda$;

drop index if exists public.analytics_events_created_at_idx;
drop index if exists public.analytics_events_module_idx;
drop index if exists public.analytics_events_event_name_idx;
drop index if exists public.analytics_events_tenant_id_idx;
drop index if exists public.recoltari_parcela_id_idx;
drop index if exists public.vanzari_client_id_idx;
drop index if exists public.idx_cheltuieli_tenant;
drop index if exists public.idx_recoltari_tenant;
drop index if exists public.idx_activitati_tenant;
drop index if exists public.idx_vanzari_tenant;
drop index if exists public.comenzi_tenant_idx;
drop index if exists public.idx_clienti_tenant;
drop index if exists public.idx_culegatori_tenant;
drop index if exists public.idx_investitii_tenant;
drop index if exists public.idx_parcele_tenant;
drop index if exists public.profiles_tenant_id_idx;
drop index if exists public.ajustari_stoc_tenant_idx;
drop index if exists public.alert_dismissals_user_tenant_idx;
drop index if exists public.crop_varieties_tenant_id_idx;
drop index if exists public.crops_tenant_id_idx;
drop index if exists public.farm_invites_token_idx;
drop index if exists public.shop_campaign_milestones_campaign_id_threshold_idx;
drop index if exists public.idx_tenant_settings_tenant_id;
drop index if exists public.idx_vanzari_butasi_tenant;
drop index if exists public.vanzari_butasi_items_tenant_id_idx;
drop index if exists public.idx_activitati_extra_tenant;

commit;
