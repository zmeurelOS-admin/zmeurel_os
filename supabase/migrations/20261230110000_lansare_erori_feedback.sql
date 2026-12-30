-- Promptul 50, §5: erorile din browser. („feedback” din numele fișierului e de la întrebarea scoasă înainte de aplicare.)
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

alter table public.erori_client enable row level security;
revoke all on public.erori_client from anon, authenticated;
grant select on public.erori_client to authenticated;

drop policy if exists erori_client_select_superadmin on public.erori_client;
create policy erori_client_select_superadmin on public.erori_client
  for select to authenticated using ((select public.is_superadmin()));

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

notify pgrst, 'reload schema';
commit;
