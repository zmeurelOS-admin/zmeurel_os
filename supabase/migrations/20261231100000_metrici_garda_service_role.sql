-- Promptul 52, §2: cronul metricilor pică în fiecare noapte cu FORBIDDEN, fiindcă vine cu service role, fără utilizator.
-- NEAPLICATĂ la scriere. Se poate rula de mai multe ori. Nu atinge niciun rând.
-- Corpul e cel din producție (md5 al prosrc: 781c767f9c1a759770671a81378dc03e), nu cel din 20260402100000, care diferă.
-- Singura schimbare e garda, marcată cu `-- 52:`. Drepturile rămân doar pentru service_role.

begin;

do $garda$
declare
  v_md5 text;
begin
  select md5(replace(p.prosrc, chr(13), '')) into v_md5
  from pg_proc p
  where p.oid = to_regprocedure('public.refresh_tenant_metrics_daily(date)');

  if v_md5 is not null and v_md5 not in (
    '781c767f9c1a759770671a81378dc03e', -- corpul din producție, cel pe care îl înlocuiește migrarea
    '0be591a63414852b288c23ac19c74ac9', -- corpul de mai jos: o a doua rulare
    '667fec45e5fbbf612ea0f8ceafaeedec'  -- corpul din 20260402100000, pe care îl are o bază pornită de la zero (testele RLS)
  ) then
    raise exception 'refresh_tenant_metrics_daily s-a schimbat între timp (md5 %). Nu s-a modificat nimic.', v_md5;
  end if;
end
$garda$;

create or replace function public.refresh_tenant_metrics_daily(p_date date default current_date)
returns public.tenant_metrics_daily
language plpgsql
security definer
set search_path = public
as $function$
declare
  target_date  date := coalesce(p_date, current_date);
  metrics_row  public.tenant_metrics_daily;
begin
  if auth.role() is distinct from 'service_role' -- 52: cronul vine cu service role, fără utilizator
     and (auth.uid() is null or not public.is_superadmin(auth.uid())) then -- 52: pentru restul, regula de până acum
    raise exception 'FORBIDDEN';
  end if;

  insert into public.tenant_metrics_daily (
    date, total_tenants, total_parcele, total_recoltari, total_vanzari,
    total_kg_cal1, total_kg_cal2, total_revenue_lei, updated_at
  )
  values (
    target_date,
    (select count(distinct x.tenant_id)::int from (
       select r.tenant_id from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.exclude_from_analytics = false where r.data = target_date
       union all
       select v.tenant_id from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.exclude_from_analytics = false where v.data = target_date
       union all
       select a.tenant_id from public.activitati_agricole a inner join public.tenants te on te.id = a.tenant_id and te.exclude_from_analytics = false where a.data_aplicare = target_date
     ) x where x.tenant_id is not null),
    (select count(*)::int from public.parcele p inner join public.tenants te on te.id = p.tenant_id and te.exclude_from_analytics = false where p.tenant_id is not null),
    (select count(*)::int from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.exclude_from_analytics = false where r.data = target_date),
    (select count(*)::int from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.exclude_from_analytics = false where v.data = target_date),
    (select coalesce(sum(coalesce(r.kg_cal1,0)),0) from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.exclude_from_analytics = false where r.data = target_date),
    (select coalesce(sum(coalesce(r.kg_cal2,0)),0) from public.recoltari r inner join public.tenants te on te.id = r.tenant_id and te.exclude_from_analytics = false where r.data = target_date),
    (
      coalesce((select sum(coalesce(v.cantitate_kg,0)*coalesce(v.pret_lei_kg,0)) from public.vanzari v inner join public.tenants te on te.id = v.tenant_id and te.exclude_from_analytics = false where v.data = target_date), 0)
      +
      coalesce((select sum(coalesce(vb.cantitate_butasi,0)*coalesce(vb.pret_unitar_lei,0)) from public.vanzari_butasi vb inner join public.tenants te on te.id = vb.tenant_id and te.exclude_from_analytics = false where vb.data = target_date), 0)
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

revoke execute on function public.refresh_tenant_metrics_daily(date) from public, anon, authenticated;
grant execute on function public.refresh_tenant_metrics_daily(date) to service_role;

commit;

notify pgrst, 'reload schema';
