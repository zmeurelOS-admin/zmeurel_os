-- Promptul 52, §3: doar pentru o bază goală, pornită de la zero din repo (testele RLS din GitHub, un proiect nou).
-- Producția are lucruri făcute direct în bază, fără migrare: funcția `update_updated_at_column()`, 15 politici
-- altfel decât în repo, șase indexuri și o politică de stocare ștearsă. Fără ele, migrările de după se opresc.
-- Politicile vin din `docs/redesign/rls/politici-productie.json`, funcția și indexurile au fost citite din producție.
--
-- NU SE RULEAZĂ ÎN PRODUCȚIE: ar scrie politicile de dinainte peste cele de acum. De aceea totul stă într-un singur
-- bloc, care nu se poate rula pe bucăți și iese din prima dacă funcția există deja sau dacă există vreo fermă.

do $aliniere$
begin
  if to_regprocedure('public.update_updated_at_column()') is not null
     or exists (select 1 from public.tenants) then
    raise notice 'Aliniere sărită: nu e o bază goală.';
    return;
  end if;

  create function public.update_updated_at_column()
  returns trigger
  language plpgsql
  set search_path to 'public'
  as $functie$
  begin
    new.updated_at = now();
    return new;
  end;
  $functie$;

  drop policy if exists "alert_dismissals_update" on public.alert_dismissals;
  create policy "alert_dismissals_update" on public.alert_dismissals as PERMISSIVE for UPDATE to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = public.current_tenant_id()))) with check (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = public.current_tenant_id())));
  drop policy if exists "analytics_events_select_own" on public.analytics_events;
  create policy "analytics_events_select_own" on public.analytics_events as PERMISSIVE for SELECT to authenticated using (((user_id = ( SELECT auth.uid() AS uid)) AND (tenant_id = public.current_tenant_id())));
  drop policy if exists "farmer_weekly_summary_runs_select" on public.farmer_weekly_summary_runs;
  create policy "farmer_weekly_summary_runs_select" on public.farmer_weekly_summary_runs as PERMISSIVE for SELECT to authenticated using ((tenant_id = public.current_tenant_id()));
  drop policy if exists "meteo_cache_insert" on public.meteo_cache;
  create policy "meteo_cache_insert" on public.meteo_cache as PERMISSIVE for INSERT to authenticated with check ((tenant_id = public.current_tenant_id()));
  drop policy if exists "meteo_cache_select" on public.meteo_cache;
  create policy "meteo_cache_select" on public.meteo_cache as PERMISSIVE for SELECT to authenticated using ((tenant_id = public.current_tenant_id()));
  drop policy if exists "meteo_cache_update" on public.meteo_cache;
  create policy "meteo_cache_update" on public.meteo_cache as PERMISSIVE for UPDATE to authenticated using ((tenant_id = public.current_tenant_id())) with check ((tenant_id = public.current_tenant_id()));
  drop policy if exists "planuri_template_superadmin_write" on public.planuri_template;
  create policy "planuri_template_superadmin_write" on public.planuri_template as PERMISSIVE for ALL to authenticated using (public.is_superadmin(( SELECT auth.uid() AS uid))) with check (public.is_superadmin(( SELECT auth.uid() AS uid)));
  drop policy if exists "planuri_template_linii_superadmin_write" on public.planuri_template_linii;
  create policy "planuri_template_linii_superadmin_write" on public.planuri_template_linii as PERMISSIVE for ALL to authenticated using (public.is_superadmin(( SELECT auth.uid() AS uid))) with check (public.is_superadmin(( SELECT auth.uid() AS uid)));
  drop policy if exists "profiles_insert_own" on public.profiles;
  create policy "profiles_insert_own" on public.profiles as PERMISSIVE for INSERT to authenticated with check ((id = auth.uid()));
  drop policy if exists "profiles_superadmin_select" on public.profiles;
  create policy "profiles_superadmin_select" on public.profiles as PERMISSIVE for SELECT to public using (public.is_superadmin());
  drop policy if exists "reguli_recomandare_superadmin_write" on public.reguli_recomandare_platforma;
  create policy "reguli_recomandare_superadmin_write" on public.reguli_recomandare_platforma as PERMISSIVE for ALL to authenticated using (public.is_superadmin(( SELECT auth.uid() AS uid))) with check (public.is_superadmin(( SELECT auth.uid() AS uid)));
  drop policy if exists "shop_notify_requests_superadmin_select" on public.shop_notify_requests;
  create policy "shop_notify_requests_superadmin_select" on public.shop_notify_requests as PERMISSIVE for SELECT to authenticated using (public.is_superadmin());
  drop policy if exists "superadmin can update shop_notify_requests" on public.shop_notify_requests;
  create policy "superadmin can update shop_notify_requests" on public.shop_notify_requests as PERMISSIVE for UPDATE to authenticated using (public.is_superadmin()) with check (public.is_superadmin());
  drop policy if exists "authenticated can select shop_orders" on public.shop_orders;
  create policy "authenticated can select shop_orders" on public.shop_orders as PERMISSIVE for SELECT to authenticated using ((tenant_id = public.current_tenant_id()));
  drop policy if exists "superadmin can all shop_products" on public.shop_products;
  create policy "superadmin can all shop_products" on public.shop_products as PERMISSIVE for ALL to authenticated using (public.is_superadmin()) with check (public.is_superadmin());

  create index if not exists idx_ajustari_stoc_tenant on public.ajustari_stoc using btree (tenant_id);
  create index if not exists idx_analytics_events_created_at on public.analytics_events using btree (created_at desc);
  create index if not exists idx_analytics_events_event_name on public.analytics_events using btree (event_name);
  create index if not exists idx_analytics_events_module on public.analytics_events using btree (module);
  create index if not exists idx_recoltari_parcela on public.recoltari using btree (parcela_id);
  create index if not exists idx_vanzari_client on public.vanzari using btree (client_id);

  drop policy if exists produse_photos_select on storage.objects;
end
$aliniere$;
