-- Promptul 53, §6: limita la conturile noi și la demo-uri, ținută în bază.
-- NEAPLICATĂ la scriere. Doar aditivă, se poate rula de mai multe ori. Fără ea, conturile se fac ca înainte.
-- Anulare: drop function public.ia_loc_cont_nou(text, text); drop function public.curata_incercarile_de_cont();
--          drop table public.incercari_cont;

begin;
set local lock_timeout = '3s';

create table if not exists public.incercari_cont (
  id bigint generated always as identity primary key,
  fel text not null constraint incercari_cont_fel_check check (fel in ('cont', 'demo')),
  amprenta text not null constraint incercari_cont_amprenta_check check (amprenta ~ '^[0-9a-f]{32}$'),
  created_at timestamptz not null default now()
);
create index if not exists incercari_cont_amprenta_idx on public.incercari_cont (amprenta, fel, created_at);
create index if not exists incercari_cont_created_at_idx on public.incercari_cont (created_at);
comment on table public.incercari_cont is
  'Conturile și demo-urile cerute, ca să nu facă cineva mii. Adresa de internet doar ca amprentă (HMAC cu o cheie de pe server). Se șterg după 2 zile.';

alter table public.incercari_cont enable row level security;
revoke all on public.incercari_cont from anon, authenticated;

-- `true` = are loc (și se numără); `false` = prea multe de la aceeași adresă. Oamenii dintr-o rețea mobilă pot împărți
-- adresa, deci pragurile sunt largi: 20 de conturi pe oră și 60 pe zi, 40 de demo-uri pe oră și 150 pe zi.
-- O cerere refuzată nu se numără: cine așteaptă are din nou loc.
create or replace function public.ia_loc_cont_nou(p_fel text, p_amprenta text)
returns boolean
language plpgsql security definer set search_path = ''
as $f$
declare
  v_ora integer;
  v_zi integer;
begin
  -- Două cereri în aceeași clipă, de la aceeași adresă, se numără pe rând.
  perform pg_advisory_xact_lock(hashtextextended('cont_nou:' || p_fel || ':' || p_amprenta, 0));
  select count(*) filter (where i.created_at > now() - interval '1 hour'), count(*)
    into v_ora, v_zi
    from public.incercari_cont i
   where i.amprenta = p_amprenta and i.fel = p_fel and i.created_at > now() - interval '1 day';
  if v_ora >= (case p_fel when 'demo' then 40 else 20 end) or v_zi >= (case p_fel when 'demo' then 150 else 60 end) then
    return false;
  end if;
  insert into public.incercari_cont (fel, amprenta) values (p_fel, p_amprenta);
  return true;
end;
$f$;
revoke execute on function public.ia_loc_cont_nou(text, text) from public, anon, authenticated;
grant execute on function public.ia_loc_cont_nou(text, text) to service_role;

-- Chemată zilnic de /api/cron/admin-metrics-daily, pas separat de restul.
create or replace function public.curata_incercarile_de_cont()
returns integer
language plpgsql security definer set search_path = ''
as $f$
declare
  v_sterse integer;
begin
  delete from public.incercari_cont where created_at < now() - interval '2 days';
  get diagnostics v_sterse = row_count;
  return v_sterse;
end;
$f$;
revoke execute on function public.curata_incercarile_de_cont() from public, anon, authenticated;
grant execute on function public.curata_incercarile_de_cont() to service_role;

notify pgrst, 'reload schema';
commit;
