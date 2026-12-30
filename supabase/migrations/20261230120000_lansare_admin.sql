-- Promptul 50, §4 + §5 + §6 + §7: ce citește /admin/lansare. Numai funcții, nicio tabelă nouă.
-- NEAPLICATĂ la scriere. Se poate rula de mai multe ori. Se aplică după 20261230110000.
-- Funcțiile lansare_* chemate de pagină verifică singure superadminul. Cele două ajutătoare (`lansare_conturi_baza`,
-- `lansare_fapte`) nu verifică nimic, deci nu le poate chema niciun utilizator.
-- Anulare: docs/redesign/lansare/anulare-50.sql.

begin;
set local lock_timeout = '3s';

-- Conturile care se numără: proprietari reali. Afară: demo, operatori, superadminul, ferma lui Andrei și, fără
-- `p_cu_test`, conturile excluse din analytics și cele @example.test.
create or replace function public.lansare_conturi_baza(p_cu_test boolean)
returns table (user_id uuid, tenant_id uuid, email text, creat timestamptz)
language sql stable security definer set search_path = ''
as $f$
  select u.id, t.id, u.email::text, u.created_at
  from auth.users u
  join lateral (
    select x.id, x.is_demo, x.exclude_from_analytics
    from public.tenants x where x.owner_user_id = u.id order by x.created_at limit 1
  ) t on true
  left join public.profiles p on p.id = u.id
  where not coalesce(p.is_superadmin, false)
    and not public.email_cont_ascuns(u.email)
    and not t.is_demo
    and t.id <> '99485d6b-f186-49db-a379-bb9a12d34968'::uuid
    and not exists (select 1 from public.farm_members m where m.user_id = u.id and m.role = 'operator')
    and (
      p_cu_test
      or (
        not coalesce(p.exclude_from_analytics, false)
        and not t.exclude_from_analytics
        and lower(coalesce(u.email, '')) not like '%@example.test'
      )
    );
$f$;
revoke execute on function public.lansare_conturi_baza(boolean) from public, anon, authenticated;
grant execute on function public.lansare_conturi_baza(boolean) to service_role;

-- Un rând pe cont creat în perioadă: sursa, ce a notat, dacă a revenit. Ziua 1 = ziua contului, ora României.
create or replace function public.lansare_fapte(p_de date, p_pana date, p_cu_test boolean)
returns table (
  user_id uuid, tenant_id uuid, email text, creat timestamptz, sursa text, campanie text, continut text,
  ferma_numita boolean, recoltari integer, comenzi integer, cheltuieli integer, tratamente integer, parcele integer,
  revenit_2_7 boolean, pot_2_7 boolean, revenit_dupa_7 boolean, pot_dupa_7 boolean, ultima_folosire timestamptz
)
language sql stable security definer set search_path = ''
as $f$
  with cont as (
    select b.*, (b.creat at time zone 'Europe/Bucharest')::date as zi_cont,
      (now() at time zone 'Europe/Bucharest')::date as azi
    from public.lansare_conturi_baza(p_cu_test) b
    where (b.creat at time zone 'Europe/Bucharest')::date between p_de and p_pana
  )
  select
    c.user_id, c.tenant_id, c.email, c.creat,
    case when s.user_id is null then '(necunoscută)' else coalesce(s.utm_source, '') end,
    coalesce(s.utm_campaign, ''), coalesce(s.utm_content, ''),
    not (btrim(t.nume_ferma) in ('', 'Ferma mea') or t.nume_ferma ~ '''s Farm$'),
    (select count(*) from public.recoltari r where r.tenant_id = c.tenant_id and r.demo_seed_id is null)::integer,
    (select count(*) from public.comenzi o where o.tenant_id = c.tenant_id and o.demo_seed_id is null)::integer,
    (select count(*) from public.cheltuieli_diverse h
      where h.tenant_id = c.tenant_id and h.demo_seed_id is null
        and not coalesce(h.is_auto_generated, false) and h.regula_recurenta_id is null)::integer,
    (select count(*) from public.aplicari_tratament a where a.tenant_id = c.tenant_id)::integer,
    (select count(*) from public.parcele q where q.tenant_id = c.tenant_id and q.demo_seed_id is null)::integer,
    f.zile_2_7, c.azi - c.zi_cont >= 1, f.dupa_7, c.azi - c.zi_cont >= 7, f.ultima
  from cont c
  join public.tenants t on t.id = c.tenant_id
  left join public.surse_inscriere s on s.user_id = c.user_id
  cross join lateral (
    select
      coalesce(bool_or((e.created_at at time zone 'Europe/Bucharest')::date - c.zi_cont between 1 and 6), false) as zile_2_7,
      coalesce(bool_or((e.created_at at time zone 'Europe/Bucharest')::date - c.zi_cont >= 7), false) as dupa_7,
      max(e.created_at) as ultima
    from public.analytics_events e where e.user_id = c.user_id
  ) f;
$f$;
revoke execute on function public.lansare_fapte(date, date, boolean) from public, anon, authenticated;
grant execute on function public.lansare_fapte(date, date, boolean) to service_role;

-- Pâlnia, un rând pe sursă, campanie și reclamă. Totalul și filtrul le face pagina.
create or replace function public.lansare_palnie(p_de date, p_pana date, p_cu_test boolean default false)
returns table (
  sursa text, campanie text, continut text, vizitatori integer, demo_deschis integer, demo_pornit integer,
  inregistrare_inceputa integer, conturi integer, ferma_numita integer, prima_inregistrare integer,
  revenit_2_7 integer, pot_2_7 integer, revenit_dupa_7 integer, pot_dupa_7 integer
)
language plpgsql stable security definer set search_path = ''
as $f$
#variable_conflict use_column
begin
  if not public.is_superadmin() then
    raise exception 'DOAR_SUPERADMIN' using errcode = '42501';
  end if;
  return query
  with viz as (
    select coalesce(e.utm_source, '') as s, coalesce(e.utm_campaign, '') as c, coalesce(e.utm_content, '') as k,
      count(distinct e.vizitator_id) as n,
      count(distinct e.vizitator_id) filter (where e.eveniment in ('demo_deschis', 'demo_pornit')) as deschis,
      count(distinct e.vizitator_id) filter (where e.eveniment = 'demo_pornit') as pornit,
      count(distinct e.vizitator_id) filter (where e.eveniment = 'inregistrare_inceputa') as inceput
    from public.evenimente_vizitatori e
    where e.zi between p_de and p_pana and (p_cu_test or coalesce(e.utm_campaign, '') not like 'test-%')
    group by 1, 2, 3
  ), ct as (
    select f.sursa as s, f.campanie as c, f.continut as k,
      count(*) as n,
      count(*) filter (where f.ferma_numita) as numite,
      count(*) filter (where f.recoltari + f.comenzi + f.cheltuieli + f.tratamente + f.parcele > 0) as notat,
      count(*) filter (where f.revenit_2_7) as r2, count(*) filter (where f.pot_2_7) as p2,
      count(*) filter (where f.revenit_dupa_7) as r7, count(*) filter (where f.pot_dupa_7) as p7
    from public.lansare_fapte(p_de, p_pana, p_cu_test) f
    group by 1, 2, 3
  )
  select coalesce(viz.s, ct.s), coalesce(viz.c, ct.c), coalesce(viz.k, ct.k),
    coalesce(viz.n, 0)::integer, coalesce(viz.deschis, 0)::integer, coalesce(viz.pornit, 0)::integer,
    coalesce(viz.inceput, 0)::integer, coalesce(ct.n, 0)::integer, coalesce(ct.numite, 0)::integer,
    coalesce(ct.notat, 0)::integer, coalesce(ct.r2, 0)::integer, coalesce(ct.p2, 0)::integer,
    coalesce(ct.r7, 0)::integer, coalesce(ct.p7, 0)::integer
  from viz full join ct on viz.s = ct.s and viz.c = ct.c and viz.k = ct.k
  order by 4 desc, 8 desc;
end;
$f$;

create or replace function public.lansare_conturi(p_de date, p_pana date, p_cu_test boolean default false)
returns table (
  user_id uuid, creat timestamptz, ferma text, localitate text, email text, telefon text, sursa text, campanie text,
  continut text, recoltari integer, comenzi integer, cheltuieli integer, tratamente integer, parcele integer,
  ultima_intrare timestamptz
)
language plpgsql stable security definer set search_path = ''
as $f$
#variable_conflict use_column
begin
  if not public.is_superadmin() then
    raise exception 'DOAR_SUPERADMIN' using errcode = '42501';
  end if;
  return query
  select f.user_id, f.creat, t.nume_ferma::text, t.localitate, f.email,
    coalesce(nullif(btrim(q.telefon), ''), nullif(btrim(t.contact_phone), ''), nullif(btrim(p.phone), '')),
    f.sursa, f.campanie, f.continut, f.recoltari, f.comenzi, f.cheltuieli, f.tratamente, f.parcele,
    greatest(f.ultima_folosire, u.last_sign_in_at)
  from public.lansare_fapte(p_de, p_pana, p_cu_test) f
  join auth.users u on u.id = f.user_id
  join public.tenants t on t.id = f.tenant_id
  left join public.profiles p on p.id = f.user_id
  left join public.feedback_utilizatori q on q.user_id = f.user_id
  order by f.creat desc;
end;
$f$;

-- „De câte ori” = în câte sesiuni a apărut (aceeași eroare se scrie o dată pe sesiune și pagină).
create or replace function public.lansare_erori(p_de date, p_pana date)
returns table (
  amprenta text, mesaj text, stack text, pagini text[], ori integer, utilizatori integer, build text,
  browsere text[], prima timestamptz, ultima timestamptz
)
language plpgsql stable security definer set search_path = ''
as $f$
#variable_conflict use_column
begin
  if not public.is_superadmin() then
    raise exception 'DOAR_SUPERADMIN' using errcode = '42501';
  end if;
  return query
  select e.amprenta,
    (array_agg(e.mesaj order by e.created_at desc))[1],
    (array_agg(e.stack order by e.created_at desc))[1],
    (array_agg(distinct e.pagina))[1:5],
    count(distinct e.sesiune)::integer,
    count(distinct e.user_id)::integer,
    (array_agg(e.build order by e.created_at desc))[1],
    (array_agg(distinct e.browser))[1:5],
    min(e.created_at), max(e.created_at)
  from public.erori_client e
  where (e.created_at at time zone 'Europe/Bucharest')::date between p_de and p_pana
  group by e.amprenta
  order by max(e.created_at) desc
  limit 200;
end;
$f$;

-- Pe formular și ecran. Se numără doar deschiderile cu id (`deschidere`), puse din promptul 50 încolo.
-- `opriri` = ultimul pas al deschiderilor nesalvate: {"cantitate": 4, "client": 1}.
create or replace function public.lansare_formulare(p_de date, p_pana date, p_demo boolean default false, p_cu_test boolean default false)
returns table (formular text, ecran text, deschise integer, salvate integer, nesalvate integer, opriri jsonb)
language plpgsql stable security definer set search_path = ''
as $f$
#variable_conflict use_column
begin
  if not public.is_superadmin() then
    raise exception 'DOAR_SUPERADMIN' using errcode = '42501';
  end if;
  return query
  with oameni as (
    select b.user_id from public.lansare_conturi_baza(p_cu_test) b where not p_demo
    union
    select t.owner_user_id from public.tenants t join auth.users u on u.id = t.owner_user_id
    where p_demo and split_part(lower(u.email), '@', 2) in ('demo.caietulfermei.local', 'demo.zmeurel.local')
  ), ev as (
    select e.event_name, e.created_at, e.event_data ->> 'deschidere' as d,
      coalesce(e.event_data ->> 'formular', e.module) as f, coalesce(e.event_data ->> 'ecran', '') as x,
      e.event_data ->> 'step' as pas
    from public.analytics_events e
    join oameni o on o.user_id = e.user_id
    where e.event_name in ('open_create_form', 'form_step', 'create_success', 'form_abandoned')
      and e.event_data ->> 'deschidere' is not null
      and (e.created_at at time zone 'Europe/Bucharest')::date between p_de and p_pana
  ), des as (
    select ev.d, min(ev.f) as f, min(ev.x) as x,
      bool_or(ev.event_name = 'create_success') as salvat,
      (array_agg(ev.pas order by (ev.event_name = 'form_abandoned') desc, ev.created_at desc)
        filter (where ev.pas is not null))[1] as ultim
    from ev group by ev.d
  ), pasi as (
    select des.f, des.x, coalesce(des.ultim, '(necunoscut)') as pas, count(*) as n
    from des where not des.salvat group by 1, 2, 3
  )
  select des.f, des.x, count(*)::integer, (count(*) filter (where des.salvat))::integer,
    (count(*) filter (where not des.salvat))::integer,
    coalesce((select jsonb_object_agg(p.pas, p.n) from pasi p where p.f = des.f and p.x = des.x), '{}'::jsonb)
  from des
  group by des.f, des.x
  order by 5 desc, 3 desc;
end;
$f$;

create or replace function public.lansare_feedback(p_cu_test boolean default false)
returns table (
  user_id uuid, creat timestamptz, ferma text, stare text, mesaj text, pot_suna boolean, telefon text, email text
)
language plpgsql stable security definer set search_path = ''
as $f$
#variable_conflict use_column
begin
  if not public.is_superadmin() then
    raise exception 'DOAR_SUPERADMIN' using errcode = '42501';
  end if;
  return query
  select q.user_id, q.created_at, t.nume_ferma::text, q.stare, q.mesaj, q.pot_suna, q.telefon, b.email
  from public.feedback_utilizatori q
  join public.lansare_conturi_baza(p_cu_test) b on b.user_id = q.user_id
  join public.tenants t on t.id = b.tenant_id
  order by q.created_at desc;
end;
$f$;

revoke execute on function
  public.lansare_palnie(date, date, boolean), public.lansare_conturi(date, date, boolean),
  public.lansare_erori(date, date), public.lansare_formulare(date, date, boolean, boolean),
  public.lansare_feedback(boolean) from public, anon;
grant execute on function
  public.lansare_palnie(date, date, boolean), public.lansare_conturi(date, date, boolean),
  public.lansare_erori(date, date), public.lansare_formulare(date, date, boolean, boolean),
  public.lansare_feedback(boolean) to authenticated, service_role;

-- Curățarea tabelelor tehnice (întrebarea 9): chemată din cronul zilnic al metricilor, doar cu service role.
-- Nu atinge nicio dată a fermelor și niciun cont.
create or replace function public.curata_masurarea()
returns jsonb
language plpgsql security definer set search_path = ''
as $f$
declare
  v_vizite integer;
  v_erori integer;
begin
  delete from public.evenimente_vizitatori where created_at < now() - interval '12 months';
  get diagnostics v_vizite = row_count;
  delete from public.erori_client where created_at < now() - interval '90 days';
  get diagnostics v_erori = row_count;
  return jsonb_build_object('vizite', v_vizite, 'erori', v_erori);
end;
$f$;
revoke execute on function public.curata_masurarea() from public, anon, authenticated;
grant execute on function public.curata_masurarea() to service_role;

notify pgrst, 'reload schema';
commit;
