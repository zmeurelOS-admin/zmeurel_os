-- Promptul 50, §2 + §3: sursa vizitei și evenimentele vizitatorilor fără cont.
-- NEAPLICATĂ la scriere. Doar aditivă, se poate rula de mai multe ori. Fără ea, aplicația merge ca înainte.
-- Anulare: docs/redesign/lansare/anulare-50.sql.

begin;
set local lock_timeout = '3s';

-- Fermele noi nu mai primesc „Suceava” din oficiu: din cauza valorii implicite, contul nou cu Google sare peste
-- întrebarea „Cum se cheamă ferma?”. Fermele existente nu se schimbă.
alter table public.tenants alter column localitate drop default;

-- Conturile ascunse (demo, operatori din link), pe domeniile noi și pe cele vechi. Oglinda lui `domenii-ascunse.ts`.
create or replace function public.email_cont_ascuns(p_email text)
returns boolean
language sql immutable set search_path = ''
as $f$
  select split_part(lower(btrim(coalesce(p_email, ''))), '@', 2) in (
    'demo.caietulfermei.local', 'demo.zmeurel.local', 'operator.caietulfermei.local', 'operator.zmeurel.local'
  );
$f$;
revoke execute on function public.email_cont_ascuns(text) from public, anon;
grant execute on function public.email_cont_ascuns(text) to authenticated, service_role;

create table if not exists public.evenimente_vizitatori (
  vizitator_id uuid not null,
  eveniment text not null
    constraint evenimente_vizitatori_eveniment_check
    check (eveniment in ('vizita', 'demo_deschis', 'demo_pornit', 'inregistrare_inceputa')),
  zi date not null default ((now() at time zone 'Europe/Bucharest')::date),
  pagina text constraint evenimente_vizitatori_pagina_check check (char_length(pagina) <= 200),
  utm_source text constraint evenimente_vizitatori_source_check check (char_length(utm_source) <= 100),
  utm_medium text constraint evenimente_vizitatori_medium_check check (char_length(utm_medium) <= 100),
  utm_campaign text constraint evenimente_vizitatori_campaign_check check (char_length(utm_campaign) <= 100),
  utm_content text constraint evenimente_vizitatori_content_check check (char_length(utm_content) <= 100),
  referrer text constraint evenimente_vizitatori_referrer_check check (char_length(referrer) <= 200),
  created_at timestamptz not null default now(),
  primary key (vizitator_id, eveniment, zi)
);
create index if not exists evenimente_vizitatori_zi_idx on public.evenimente_vizitatori (zi);
create index if not exists evenimente_vizitatori_created_at_idx on public.evenimente_vizitatori (created_at);
comment on table public.evenimente_vizitatori is
  'Vizitatorii paginilor publice, fără cont: id anonim din browser, cel mult un rând pe eveniment și zi. Fără IP, nume, email.';

create table if not exists public.surse_inscriere (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tenant_id uuid references public.tenants (id) on delete set null,
  vizitator_id uuid,
  utm_source text constraint surse_inscriere_source_check check (char_length(utm_source) <= 100),
  utm_medium text constraint surse_inscriere_medium_check check (char_length(utm_medium) <= 100),
  utm_campaign text constraint surse_inscriere_campaign_check check (char_length(utm_campaign) <= 100),
  utm_content text constraint surse_inscriere_content_check check (char_length(utm_content) <= 100),
  referrer text constraint surse_inscriere_referrer_check check (char_length(referrer) <= 200),
  pagina_intrare text constraint surse_inscriere_pagina_check check (char_length(pagina_intrare) <= 200),
  prima_vizita timestamptz,
  termeni_versiune text constraint surse_inscriere_termeni_check check (char_length(termeni_versiune) <= 20),
  created_at timestamptz not null default now()
);
create index if not exists surse_inscriere_tenant_idx on public.surse_inscriere (tenant_id);
comment on table public.surse_inscriere is
  'De unde a venit contul (prima vizită). Un rând pe cont, scris o singură dată prin noteaza_sursa_inscriere().';

alter table public.evenimente_vizitatori enable row level security;
alter table public.surse_inscriere enable row level security;
revoke all on public.evenimente_vizitatori, public.surse_inscriere from anon, authenticated;
grant select on public.evenimente_vizitatori, public.surse_inscriere to authenticated;

drop policy if exists evenimente_vizitatori_select_superadmin on public.evenimente_vizitatori;
create policy evenimente_vizitatori_select_superadmin on public.evenimente_vizitatori
  for select to authenticated using ((select public.is_superadmin()));

drop policy if exists surse_inscriere_select_superadmin on public.surse_inscriere;
create policy surse_inscriere_select_superadmin on public.surse_inscriere
  for select to authenticated using ((select public.is_superadmin()));

-- Chemată doar de ruta /api/masurare, cu service role. Plafonul pe oră ține și când cineva inundă ruta.
create or replace function public.noteaza_eveniment_vizitator(p_vizitator uuid, p_eveniment text, p_date jsonb default '{}'::jsonb)
returns boolean
language plpgsql security definer set search_path = ''
as $f$
begin
  if p_vizitator is null then
    return false;
  end if;
  if (select count(*) from public.evenimente_vizitatori e where e.created_at > now() - interval '1 hour') >= 3000 then
    return false;
  end if;
  insert into public.evenimente_vizitatori
    (vizitator_id, eveniment, pagina, utm_source, utm_medium, utm_campaign, utm_content, referrer)
  values (
    p_vizitator, p_eveniment,
    left(nullif(p_date ->> 'pagina', ''), 200),
    left(nullif(p_date ->> 'utm_source', ''), 100),
    left(nullif(p_date ->> 'utm_medium', ''), 100),
    left(nullif(p_date ->> 'utm_campaign', ''), 100),
    left(nullif(p_date ->> 'utm_content', ''), 100),
    left(nullif(p_date ->> 'referrer', ''), 200)
  )
  on conflict do nothing;
  return found;
end;
$f$;
revoke execute on function public.noteaza_eveniment_vizitator(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.noteaza_eveniment_vizitator(uuid, text, jsonb) to service_role;

-- Contul își notează singur sursa: doar pentru el, o singură dată, doar în primele 24 de ore și doar un cont real.
create or replace function public.noteaza_sursa_inscriere(p_sursa jsonb default '{}'::jsonb)
returns boolean
language plpgsql security definer set search_path = ''
as $f$
declare
  v_uid uuid := (select auth.uid());
  v_creat timestamptz;
  v_email text;
  v_ferma uuid;
  v_vizitator uuid;
  v_prima timestamptz;
begin
  if v_uid is null then
    return false;
  end if;
  select u.created_at, u.email into v_creat, v_email from auth.users u where u.id = v_uid;
  if v_creat is null or v_creat < now() - interval '24 hours' or public.email_cont_ascuns(v_email) then
    return false;
  end if;
  select t.id into v_ferma from public.tenants t where t.owner_user_id = v_uid order by t.created_at limit 1;
  if v_ferma is null then
    return false;
  end if;
  begin
    v_vizitator := nullif(p_sursa ->> 'vizitator_id', '')::uuid;
  exception when others then
    v_vizitator := null;
  end;
  begin
    v_prima := nullif(p_sursa ->> 'prima_vizita', '')::timestamptz;
    if v_prima > now() or v_prima < now() - interval '91 days' then
      v_prima := null;
    end if;
  exception when others then
    v_prima := null;
  end;
  insert into public.surse_inscriere
    (user_id, tenant_id, vizitator_id, utm_source, utm_medium, utm_campaign, utm_content, referrer, pagina_intrare,
     prima_vizita, termeni_versiune)
  values (
    v_uid, v_ferma, v_vizitator,
    left(nullif(p_sursa ->> 'utm_source', ''), 100),
    left(nullif(p_sursa ->> 'utm_medium', ''), 100),
    left(nullif(p_sursa ->> 'utm_campaign', ''), 100),
    left(nullif(p_sursa ->> 'utm_content', ''), 100),
    left(nullif(p_sursa ->> 'referrer', ''), 200),
    left(nullif(p_sursa ->> 'pagina_intrare', ''), 200),
    v_prima,
    left(nullif(p_sursa ->> 'termeni_versiune', ''), 20)
  )
  on conflict (user_id) do nothing;
  return found;
end;
$f$;
revoke execute on function public.noteaza_sursa_inscriere(jsonb) from public, anon;
grant execute on function public.noteaza_sursa_inscriere(jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
