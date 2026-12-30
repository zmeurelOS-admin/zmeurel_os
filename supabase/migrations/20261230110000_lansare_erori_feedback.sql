-- Promptul 50, §5 + §7: erorile din browser și întrebarea de feedback.
-- NEAPLICATĂ la scriere. Doar aditivă, se poate rula de mai multe ori. Se aplică după 20261230100000.
-- Anulare: docs/redesign/lansare/anulare-50.sql.

begin;
set local lock_timeout = '3s';

create table if not exists public.erori_client (
  id uuid primary key default gen_random_uuid(),
  amprenta text not null constraint erori_client_amprenta_check check (char_length(amprenta) <= 64),
  sesiune text not null constraint erori_client_sesiune_check check (char_length(sesiune) <= 64),
  sursa text not null constraint erori_client_sursa_check check (sursa in ('ecran', 'fereastra', 'promisiune')),
  mesaj text not null constraint erori_client_mesaj_check check (char_length(mesaj) <= 300),
  stack text constraint erori_client_stack_check check (char_length(stack) <= 2000),
  pagina text not null default '' constraint erori_client_pagina_check check (char_length(pagina) <= 200),
  build text constraint erori_client_build_check check (char_length(build) <= 40),
  browser text constraint erori_client_browser_check check (char_length(browser) <= 80),
  user_id uuid references auth.users (id) on delete set null,
  tenant_id uuid references public.tenants (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint erori_client_o_data_pe_sesiune unique (sesiune, amprenta, pagina)
);
create index if not exists erori_client_created_at_idx on public.erori_client (created_at);
create index if not exists erori_client_user_idx on public.erori_client (user_id);
create index if not exists erori_client_tenant_idx on public.erori_client (tenant_id);
comment on table public.erori_client is
  'Erorile din browser, curățate de date personale înainte de scriere. O dată pe sesiune pentru aceeași eroare și pagină.';

create table if not exists public.feedback_utilizatori (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tenant_id uuid references public.tenants (id) on delete set null,
  stare text not null constraint feedback_utilizatori_stare_check check (stare in ('raspuns', 'nu_acum')),
  mesaj text constraint feedback_utilizatori_mesaj_check check (char_length(mesaj) <= 1000),
  pot_suna boolean,
  telefon text constraint feedback_utilizatori_telefon_check check (char_length(telefon) <= 30),
  created_at timestamptz not null default now(),
  constraint feedback_utilizatori_nu_acum_gol
    check (stare = 'raspuns' or (mesaj is null and pot_suna is null and telefon is null)),
  constraint feedback_utilizatori_telefon_doar_cu_acord check (telefon is null or pot_suna is true)
);
create index if not exists feedback_utilizatori_tenant_idx on public.feedback_utilizatori (tenant_id);
comment on table public.feedback_utilizatori is
  'Răspunsul la „Ce te-a încurcat până acum?”: un rând pe cont, o singură dată. `nu_acum` = nu mai întrebăm.';

alter table public.erori_client enable row level security;
alter table public.feedback_utilizatori enable row level security;
revoke all on public.erori_client, public.feedback_utilizatori from anon, authenticated;
grant select on public.erori_client to authenticated;
grant select, insert on public.feedback_utilizatori to authenticated;

drop policy if exists erori_client_select_superadmin on public.erori_client;
create policy erori_client_select_superadmin on public.erori_client
  for select to authenticated using ((select public.is_superadmin()));

drop policy if exists feedback_utilizatori_select_superadmin on public.feedback_utilizatori;
create policy feedback_utilizatori_select_superadmin on public.feedback_utilizatori
  for select to authenticated using ((select public.is_superadmin()));

drop policy if exists feedback_utilizatori_insert_propriu on public.feedback_utilizatori;
create policy feedback_utilizatori_insert_propriu on public.feedback_utilizatori
  for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_tenant_owner(tenant_id));

-- Chemată doar de ruta /api/erori-client, cu service role.
create or replace function public.noteaza_eroare_client(p_eroare jsonb, p_user uuid default null, p_tenant uuid default null)
returns boolean
language plpgsql security definer set search_path = ''
as $f$
declare
  v_sesiune text := left(coalesce(p_eroare ->> 'sesiune', ''), 64);
begin
  if v_sesiune = '' or coalesce(p_eroare ->> 'amprenta', '') = '' then
    return false;
  end if;
  if (select count(*) from public.erori_client e where e.created_at > now() - interval '1 hour') >= 300
     or (select count(*) from public.erori_client e where e.sesiune = v_sesiune) >= 10 then
    return false;
  end if;
  insert into public.erori_client
    (amprenta, sesiune, sursa, mesaj, stack, pagina, build, browser, user_id, tenant_id)
  values (
    left(p_eroare ->> 'amprenta', 64), v_sesiune, p_eroare ->> 'sursa',
    left(coalesce(nullif(p_eroare ->> 'mesaj', ''), '(fără mesaj)'), 300),
    left(nullif(p_eroare ->> 'stack', ''), 2000),
    left(coalesce(p_eroare ->> 'pagina', ''), 200),
    left(nullif(p_eroare ->> 'build', ''), 40),
    left(nullif(p_eroare ->> 'browser', ''), 80),
    p_user, p_tenant
  )
  on conflict (sesiune, amprenta, pagina) do nothing;
  return found;
end;
$f$;
revoke execute on function public.noteaza_eroare_client(jsonb, uuid, uuid) from public, anon, authenticated;
grant execute on function public.noteaza_eroare_client(jsonb, uuid, uuid) to service_role;

-- Întrebăm? Doar proprietarul unei ferme reale, fără răspuns dat, din a 3-a zi distinctă de folosire (ora României).
create or replace function public.intreaba_feedback()
returns boolean
language plpgsql stable security definer set search_path = ''
as $f$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null or public.is_superadmin() then
    return false;
  end if;
  if exists (select 1 from public.feedback_utilizatori f where f.user_id = v_uid)
     or exists (select 1 from public.farm_members m where m.user_id = v_uid and m.role = 'operator' and m.is_active)
     or not exists (select 1 from public.tenants t where t.owner_user_id = v_uid and not t.is_demo)
     or exists (select 1 from auth.users u where u.id = v_uid and public.email_cont_ascuns(u.email)) then
    return false;
  end if;
  return (
    select count(distinct (e.created_at at time zone 'Europe/Bucharest')::date) >= 3
    from public.analytics_events e
    where e.user_id = v_uid
  );
end;
$f$;
revoke execute on function public.intreaba_feedback() from public, anon;
grant execute on function public.intreaba_feedback() to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
