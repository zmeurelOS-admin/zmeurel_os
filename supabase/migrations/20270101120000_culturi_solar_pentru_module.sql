-- 20270101120000_culturi_solar_pentru_module.sql (promptul 54, §6). NEAPLICATĂ la scriere.
-- Aceleași drepturi ca `parcele_pentru_module()`, care rămâne neschimbată.
begin;

create or replace function public.culturi_solar_pentru_module()
returns table (id uuid, solar_id uuid, tip_planta text, soi text, nr_plante integer, activa boolean, created_at timestamptz)
language sql stable security definer set search_path = ''
as $f$
  select c.id, c.solar_id, c.tip_planta, c.soi, case when d.da then c.nr_plante end, c.activa, c.created_at
  from public.culturi c
  cross join (
    select public.operator_can_read('parcele') or public.operator_can_read('recoltari')
        or public.operator_can_read('tratamente') or public.operator_can_read('activitati') as da
  ) d
  where c.tenant_id = (select public.current_tenant_id())
    and (
      d.da
      or (select public.operator_can_read('culegatori'))
      or (select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi'))
      or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari'))
    )
  order by c.created_at, c.id;
$f$;

revoke execute on function public.culturi_solar_pentru_module() from public, anon;
grant execute on function public.culturi_solar_pentru_module() to authenticated, service_role;

commit;

notify pgrst, 'reload schema';
