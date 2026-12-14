-- Promptul 48: listele scurte pentru ecranele care au nevoie de un tabel al altui modul. Nu schimbă nicio politică: se
-- aplică PRIMA, DUPĂ ce aplicația din promptul 48 e publicată. NEAPLICATĂ la scriere. Se poate rula de mai multe ori.
-- `operator_can_read` întoarce adevărat și pentru proprietar. Comenzi se întreabă cu `operator_can_write`, fiindcă
-- operatorii vechi, fără drepturi salvate, au doar scrierea.
-- Anulare: docs/redesign/rls/anulare-48-functii.sql (după anularea celorlalte două).

begin;
set local lock_timeout = '3s';

-- Recoltările pe zi și parcelă: fără culegător, tarif, bani, observații. Tratamentele primesc doar ziua și parcela.
create or replace function public.recoltari_pentru_module()
returns table (data date, parcela_id uuid, kg_cal1 numeric, kg_cal2 numeric, nr_culegatori integer, created_at timestamptz)
language sql stable security definer set search_path = ''
as $f$
  with d as materialized (
    select public.operator_can_read('recoltari') or public.operator_can_read('culegatori')
             or public.operator_can_read('parcele') as kg,
           public.operator_can_read('tratamente') as zile
  )
  select r.data, r.parcela_id,
         case when d.kg then sum(r.kg_cal1) end,
         case when d.kg then sum(r.kg_cal2) end,
         case when d.kg then count(distinct r.culegator_id)::integer end,
         case when d.kg then max(r.created_at) end
  from public.recoltari r
  cross join d
  where r.tenant_id = (select public.current_tenant_id())
    and (d.kg or d.zile)
  group by r.data, r.parcela_id, d.kg
  order by r.data desc;
$f$;

-- Tratamentele aplicate. Recoltările primesc doar aplicările făcute, cu pauză, și doar produsele care o dau. Parcelele
-- primesc și planificatele, felul și numele produselor. Nimeni nu primește de aici doze, cantități, note, cine, vreme.
-- `produse`: rândurile aplicării, altfel produsul din antet (aplicările vechi din plan), ca pauzaAplicarii din aplicație.
create or replace function public.aplicari_pentru_module()
returns table (
  id uuid, parcela_id uuid, status text, data_planificata date, data_aplicata timestamptz,
  metoda_aplicare text, tip_interventie text, lot_id uuid, created_at timestamptz, produse jsonb
)
language sql stable security definer set search_path = ''
as $f$
  with d as materialized (
    select public.operator_can_read('tratamente') or public.operator_can_read('parcele') as fisa,
           public.operator_can_read('recoltari') as pauza
  )
  select a.id, a.parcela_id, a.status,
         case when d.fisa then a.data_planificata end,
         a.data_aplicata,
         case when d.fisa then a.metoda_aplicare end,
         case when d.fisa then a.tip_interventie end,
         case when d.fisa then a.lot_id end,
         a.created_at,
         case when d.fisa then p.toate else c.cu_pauza end
  from public.aplicari_tratament a
  cross join d
  left join public.produse_fitosanitare f
    on f.id = a.produs_id and (f.tenant_id is null or f.tenant_id = a.tenant_id)
  cross join lateral (
    select coalesce(
      (
        select jsonb_agg(jsonb_build_object(
                 'ordine', x.ordine, 'nume', x.produs_nume_snapshot, 'tip', x.tip_snapshot, 'pauza_zile', x.phi_zile_snapshot
               ) order by x.ordine)
        from public.aplicari_tratament_produse x
        where x.aplicare_id = a.id and x.tenant_id = a.tenant_id
      ),
      case when f.id is not null or a.produs_nume_manual is not null then
        jsonb_build_array(jsonb_build_object(
          'ordine', 1, 'nume', coalesce(f.nume_comercial, a.produs_nume_manual), 'tip', f.tip, 'pauza_zile', f.phi_zile
        ))
      end,
      '[]'::jsonb
    ) as toate
  ) p
  cross join lateral (
    select jsonb_agg(e.rand) as cu_pauza
    from jsonb_array_elements(p.toate) as e(rand)
    where (e.rand ->> 'pauza_zile')::integer > 0
  ) c
  where a.tenant_id = (select public.current_tenant_id())
    and (
      (d.fisa and a.status in ('aplicata', 'planificata'))
      or (d.pauza and a.status = 'aplicata' and c.cu_pauza is not null)
    )
  order by a.created_at desc;
$f$;

-- Setările fermei, cât folosește ecranul operatorului: fără coordonate, fără celelalte perioade, fără Acasă.
-- Prețul perioadei active (ca resolvePretStandard: fără perioadă = început de sezon; rezervele le pune aplicația) și
-- pragurile: „Scrie” pe Comenzi sau Clienți. Pragul capcanelor și ce apare implicit în raportul analizei: Tratamente.
create or replace function public.setari_pentru_module()
returns table (
  are_loc boolean, pret_standard_perioada text, pret_standard_activ_lei_kg numeric,
  pret_prag_minim_lei_kg numeric, pret_prag_maxim_lei_kg numeric, prag_capcane jsonb, analize_public_implicit jsonb
)
language sql stable security definer set search_path = ''
as $f$
  with d as materialized (
    select public.operator_can_write('comenzi') or public.operator_can_write('clienti') as pret,
           public.operator_can_read('tratamente') as tratamente
  )
  select s.latitudine_default is not null and s.longitudine_default is not null,
         case when d.pret then s.pret_standard_perioada end,
         case when d.pret then
           case s.pret_standard_perioada
             when 'varf' then s.pret_standard_varf_lei_kg
             when 'mediu' then s.pret_standard_mediu_lei_kg
             else s.pret_standard_inceput_lei_kg
           end
         end,
         case when d.pret then s.pret_prag_minim_lei_kg end,
         case when d.pret then s.pret_prag_maxim_lei_kg end,
         case when d.tratamente then s.prag_capcane end,
         case when d.tratamente then s.analize_public_implicit end
  from public.tenant_settings s
  cross join d
  where s.tenant_id = (select public.current_tenant_id());
$f$;

-- Produsul culturii pentru comanda nouă: fără preț, descriere, poze.
create or replace function public.produse_pentru_comenzi()
returns table (id uuid, nume text, status text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $f$
  select p.id, p.nume, p.status, p.created_at
  from public.produse p
  where p.tenant_id = (select public.current_tenant_id())
    and (
      (select public.operator_can_read('produse'))
      or (select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi'))
    )
  order by p.nume;
$f$;

revoke execute on function public.recoltari_pentru_module() from public, anon;
revoke execute on function public.aplicari_pentru_module() from public, anon;
revoke execute on function public.setari_pentru_module() from public, anon;
revoke execute on function public.produse_pentru_comenzi() from public, anon;
grant execute on function public.recoltari_pentru_module() to authenticated, service_role;
grant execute on function public.aplicari_pentru_module() to authenticated, service_role;
grant execute on function public.setari_pentru_module() to authenticated, service_role;
grant execute on function public.produse_pentru_comenzi() to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
