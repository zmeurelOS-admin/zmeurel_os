-- 20270101110000_cifre_fara_demo.sql (promptul 54, §5). NEAPLICATĂ la scriere.
-- Fără scrieri în `tenants`; zilele deja scrise în `tenant_metrics_daily` rămân.
begin;

-- Aceeași regulă ca `esteEmailDemo` (src/lib/auth/domenii-ascunse.ts), plus conturile de test. Un test compară domeniile.
create or replace function public.email_de_proba(p_email text)
returns boolean
language sql immutable set search_path = ''
as $f$
  select lower(btrim(coalesce(p_email, ''), E' \t\r\n')) ~ '@(demo\.caietulfermei\.local|demo\.zmeurel\.local|example\.test)$';
$f$;

-- Fermele și conturile care se numără: sursa unică pentru funcția de mai jos și pentru /admin/analytics.
create or replace function public.statistica_numarate()
returns table (fel text, id uuid)
language sql stable security definer set search_path = ''
as $f$
  select 'ferma', t.id
  from public.tenants t left join auth.users u on u.id = t.owner_user_id
  where t.exclude_from_analytics = false and not public.email_de_proba(u.email)
  union all
  select 'cont', p.id
  from public.profiles p left join auth.users u on u.id = p.id
  where p.exclude_from_analytics = false and not public.email_de_proba(u.email);
$f$;

-- Corpul din producție (md5 0be591a63414852b288c23ac19c74ac9), cu liniile schimbate marcate.
create or replace function public.refresh_tenant_metrics_daily(p_date date default current_date)
returns public.tenant_metrics_daily
language plpgsql
security definer
set search_path = public
as $function$
declare
  target_date  date := coalesce(p_date, current_date);
  metrics_row  public.tenant_metrics_daily;
  v_ferme      uuid[]; -- 54: fermele care se numără
begin
  if auth.role() is distinct from 'service_role' -- 52: cronul vine cu service role, fără utilizator
     and (auth.uid() is null or not public.is_superadmin(auth.uid())) then -- 52: pentru restul, regula de până acum
    raise exception 'FORBIDDEN';
  end if;

  select coalesce(array_agg(s.id), '{}') into v_ferme from public.statistica_numarate() s where s.fel = 'ferma'; -- 54

  insert into public.tenant_metrics_daily (
    date, total_tenants, total_parcele, total_recoltari, total_vanzari,
    total_kg_cal1, total_kg_cal2, total_revenue_lei, updated_at
  )
  values (
    target_date,
    (select count(distinct x.tenant_id)::int from (
       select r.tenant_id from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.id = any (v_ferme) where r.data = target_date -- 54: fără demo-uri și @example.test
       union all
       select v.tenant_id from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.id = any (v_ferme) where v.data = target_date -- 54: fără demo-uri și @example.test
       union all
       select a.tenant_id from public.activitati_agricole a inner join public.tenants te on te.id = a.tenant_id and te.id = any (v_ferme) where a.data_aplicare = target_date -- 54: fără demo-uri și @example.test
     ) x where x.tenant_id is not null),
    (select count(*)::int from public.parcele p inner join public.tenants te on te.id = p.tenant_id and te.id = any (v_ferme) where p.tenant_id is not null), -- 54: fără demo-uri și @example.test
    (select count(*)::int from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.id = any (v_ferme) where r.data = target_date), -- 54: fără demo-uri și @example.test
    (select count(*)::int from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.id = any (v_ferme) where v.data = target_date), -- 54: fără demo-uri și @example.test
    (select coalesce(sum(coalesce(r.kg_cal1,0)),0) from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.id = any (v_ferme) where r.data = target_date), -- 54: fără demo-uri și @example.test
    (select coalesce(sum(coalesce(r.kg_cal2,0)),0) from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.id = any (v_ferme) where r.data = target_date), -- 54: fără demo-uri și @example.test
    (
      coalesce((select sum(coalesce(v.cantitate_kg,0)*coalesce(v.pret_lei_kg,0)) from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.id = any (v_ferme) where v.data = target_date), 0) -- 54: fără demo-uri și @example.test
      +
      coalesce((select sum(coalesce(vb.cantitate_butasi,0)*coalesce(vb.pret_unitar_lei,0)) from public.vanzari_butasi vb inner join public.tenants te on te.id = vb.tenant_id and te.id = any (v_ferme) where vb.data = target_date), 0) -- 54: fără demo-uri și @example.test
    ),
    now()
  )
  on conflict (date) do update set
    total_tenants = excluded.total_tenants, total_parcele = excluded.total_parcele,
    total_recoltari = excluded.total_recoltari, total_vanzari = excluded.total_vanzari,
    total_kg_cal1 = excluded.total_kg_cal1, total_kg_cal2 = excluded.total_kg_cal2,
    total_revenue_lei = excluded.total_revenue_lei, updated_at = now()
  returning * into metrics_row;

  return metrics_row;
end;
$function$;

revoke execute on function public.email_de_proba(text) from public, anon, authenticated;
revoke execute on function public.statistica_numarate() from public, anon, authenticated;
revoke execute on function public.refresh_tenant_metrics_daily(date) from public, anon, authenticated;
grant execute on function public.email_de_proba(text) to service_role;
grant execute on function public.statistica_numarate() to service_role;
grant execute on function public.refresh_tenant_metrics_daily(date) to service_role;

commit;

notify pgrst, 'reload schema';
