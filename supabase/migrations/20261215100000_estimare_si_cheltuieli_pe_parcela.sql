-- Promptul 44: producția estimată pe parcelă și sezon; parcela (opțională) pe cheltuieli.
--
-- NEAPLICATĂ la scriere.
--
-- Doar coloane noi, fără valori: niciun rând existent nu se schimbă. Politicile rămân cele din 20261213210000 și
-- 20261213100000: estimarea o scrie proprietarul și operatorul cu „Scrie” pe Parcele, cheltuiala doar proprietarul.
-- Parcela unei cheltuieli trebuie să fie a aceleiași ferme (`PARCELA_ALTA_FERMA`).
--
-- Anulare (pierde estimările și parcelele puse pe cheltuieli):
--   drop trigger if exists verifica_parcela_cheltuiala on public.cheltuieli_diverse;
--   drop function if exists public.cheltuieli_verifica_parcela();
--   alter table public.cheltuieli_diverse drop column if exists parcela_id;
--   alter table public.configurari_parcela_sezon
--     drop column if exists estimare_kg, drop column if exists estimare_kg_an2, drop column if exists estimare_kg_an1,
--     drop column if exists nr_plante_sezon, drop column if exists data_recolta_an1;

begin;

alter table public.configurari_parcela_sezon
  add column if not exists estimare_kg numeric(10,2) null,
  add column if not exists estimare_kg_an2 numeric(10,2) null,
  add column if not exists estimare_kg_an1 numeric(10,2) null,
  add column if not exists nr_plante_sezon integer null,
  add column if not exists data_recolta_an1 date null;

alter table public.configurari_parcela_sezon
  drop constraint if exists configurari_parcela_sezon_estimare_valida;
alter table public.configurari_parcela_sezon
  add constraint configurari_parcela_sezon_estimare_valida check (
    (estimare_kg is null or estimare_kg > 0)
    and (estimare_kg_an2 is null or estimare_kg_an2 > 0)
    and (estimare_kg_an1 is null or estimare_kg_an1 > 0)
    and (nr_plante_sezon is null or nr_plante_sezon > 0)
    -- Ori pe toată parcela, ori pe lăstari: totalul pe lăstari se adună la citire.
    and (estimare_kg is null or (estimare_kg_an2 is null and estimare_kg_an1 is null))
    and (data_recolta_an1 is null or extract(year from data_recolta_an1) = an)
  );

comment on column public.configurari_parcela_sezon.estimare_kg is
  'Producția estimată pe toată parcela în sezonul `an`, în kg, scrisă de om. Null = fără estimare sau estimată pe lăstari.';
comment on column public.configurari_parcela_sezon.estimare_kg_an2 is
  'Estimarea de pe lăstarii de an 2 (recolta de vară), în kg.';
comment on column public.configurari_parcela_sezon.estimare_kg_an1 is
  'Estimarea de pe lăstarii de an 1 (recolta de toamnă), în kg.';
comment on column public.configurari_parcela_sezon.nr_plante_sezon is
  'Câte plante avea parcela în sezonul `an` (ținut minte la estimare sau scris de om), pentru kg pe plantă.';
comment on column public.configurari_parcela_sezon.data_recolta_an1 is
  'Ziua din care recoltările parcelei sunt de pe lăstarii de an 1. Null = din stadiile notate, altfel nedespărțit.';

alter table public.cheltuieli_diverse
  add column if not exists parcela_id uuid null references public.parcele(id) on delete set null;

create index if not exists cheltuieli_diverse_parcela_idx
  on public.cheltuieli_diverse (parcela_id) where parcela_id is not null;

comment on column public.cheltuieli_diverse.parcela_id is
  'Parcela pe care s-a cheltuit (opțional). Null = toată ferma, rândul „Comune” din profitul pe parcele.';

-- Parcela trebuie să fie a fermei cheltuielii. Rulează cu drepturile celui care scrie (fără SECURITY DEFINER): o parcelă
-- pe care nu o vede e refuzată la fel.
create or replace function public.cheltuieli_verifica_parcela()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parcela_id is not null and not exists (
    select 1 from public.parcele p where p.id = new.parcela_id and p.tenant_id = new.tenant_id
  ) then
    raise exception 'PARCELA_ALTA_FERMA' using errcode = '23514', detail = 'Parcela nu este a acestei ferme.';
  end if;
  return new;
end;
$$;

-- Numele vine după `set_tenant_id_before_insert_cheltuieli`: triggerele rulează în ordine alfabetică, iar `tenant_id`
-- trebuie să fie deja pus.
drop trigger if exists verifica_parcela_cheltuiala on public.cheltuieli_diverse;
create trigger verifica_parcela_cheltuiala
  before insert or update of parcela_id on public.cheltuieli_diverse
  for each row execute function public.cheltuieli_verifica_parcela();

notify pgrst, 'reload schema';

commit;
