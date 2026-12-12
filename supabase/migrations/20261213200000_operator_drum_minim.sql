-- Promptul 46, §3: listele scurte pentru ecranele care au nevoie de un tabel al altui modul (Recoltări → culegători și
-- parcele, Comenzi / Livrări → clienți, Tratamente → parcele). Fiecare funcție dă doar coloanele folosite și doar cui are
-- dreptul pe modulul care le cere. Nu schimbă nicio politică: se aplică PRIMA.
--
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase, tot fișierul odată, DUPĂ ce aplicația din promptul 46
-- e publicată. Se poate rula de mai multe ori.
--
-- `operator_can_read` întoarce adevărat și pentru proprietar. Comenzi și Livrări se întreabă cu „citește sau scrie”,
-- fiindcă operatorii vechi, fără drepturi salvate, au doar scrierea (operator_can_write), ca în aplicație.
--
-- Anulare: docs/redesign/rls/anulare-46-functii.sql (după anularea lui 20261213210000).

begin;
set local lock_timeout = '3s';

-- Clienții, cât le trebuie Comenzilor și Livrărilor: fără email, observații, legătura Google, datele de creare.
create or replace function public.clienti_pentru_comenzi()
returns table (
  id uuid, id_client text, nume_client text, telefon text, adresa text, tip text,
  pret_negociat_lei_kg numeric, latitudine double precision, longitudine double precision
)
language sql stable security definer set search_path = ''
as $f$
  select c.id, c.id_client::text, c.nume_client::text, c.telefon::text, c.adresa, c.tip,
         c.pret_negociat_lei_kg, c.latitudine, c.longitudine
  from public.clienti c
  where c.tenant_id = (select public.current_tenant_id())
    and (
      (select public.operator_can_read('clienti'))
      or (select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi'))
      or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari'))
    )
  order by c.nume_client;
$f$;

-- Culegătorii, cât le trebuie Recoltărilor și Lucrărilor: fără telefon, angajare, observații. Tariful doar cu Recoltări.
create or replace function public.culegatori_pentru_module()
returns table (id uuid, nume_prenume text, status_activ boolean, tarif_lei_kg numeric)
language sql stable security definer set search_path = ''
as $f$
  select c.id, c.nume_prenume::text, c.status_activ,
         case when (select public.operator_can_read('recoltari')) or (select public.operator_can_read('culegatori')) then c.tarif_lei_kg end
  from public.culegatori c
  where c.tenant_id = (select public.current_tenant_id())
    and (
      (select public.operator_can_read('culegatori'))
      or (select public.operator_can_read('recoltari'))
      or (select public.operator_can_read('activitati'))
    )
  order by c.nume_prenume;
$f$;

-- Parcelele, cât le trebuie celorlalte module: fără observații, coordonate, irigare, distanțe. Comenzi, Livrări și
-- Culegători primesc doar numele și cultura; mărimile vin cu Recoltări, Tratamente sau Lucrări.
create or replace function public.parcele_pentru_module()
returns table (
  id uuid, id_parcela text, nume_parcela text, tip_fruct text, soi_plantat text, cultura text, soi text,
  tip_unitate text, status text, status_operational text, rol text, apare_in_dashboard boolean,
  contribuie_la_productie boolean, created_at timestamptz,
  suprafata_m2 numeric, nr_plante integer, an_plantare integer, stadiu text, mod_lastari text, volum_solutie_l numeric
)
language sql stable security definer set search_path = ''
as $f$
  select p.id, p.id_parcela::text, p.nume_parcela::text, p.tip_fruct::text, p.soi_plantat::text, p.cultura, p.soi,
         p.tip_unitate, p.status::text, p.status_operational, p.rol, p.apare_in_dashboard,
         p.contribuie_la_productie, p.created_at,
         case when d.da then p.suprafata_m2 end, case when d.da then p.nr_plante end, case when d.da then p.an_plantare end,
         case when d.da then p.stadiu end, case when d.da then p.mod_lastari end, case when d.da then p.volum_solutie_l end
  from public.parcele p
  cross join (
    select public.operator_can_read('parcele') or public.operator_can_read('recoltari')
        or public.operator_can_read('tratamente') or public.operator_can_read('activitati') as da
  ) d
  where p.tenant_id = (select public.current_tenant_id())
    and (
      d.da
      or (select public.operator_can_read('culegatori'))
      or (select public.operator_can_read('comenzi')) or (select public.operator_can_write('comenzi'))
      or (select public.operator_can_read('livrari')) or (select public.operator_can_write('livrari'))
    )
  order by p.created_at desc;
$f$;

-- Tratamentele scrise cândva în „Activități agricole” (tipurile din tipDinActivitateVeche, src/lib/tratamente/model.ts).
-- Pentru pauza de recoltare le primesc și Recoltările și Parcelele; doza, cine a făcut și nota doar cu Tratamente.
create or replace function public.tratamente_vechi()
returns table (
  id uuid, id_activitate text, data_aplicare timestamptz, parcela_id uuid, tip_activitate text, produs_utilizat text,
  timp_pauza_zile integer, status text, created_at timestamptz, doza text, operator text, observatii text
)
language sql stable security definer set search_path = ''
as $f$
  select a.id, a.id_activitate::text, a.data_aplicare, a.parcela_id, a.tip_activitate::text, a.produs_utilizat::text,
         a.timp_pauza_zile, a.status, a.created_at,
         case when t.da then a.doza::text end, case when t.da then a.operator::text end, case when t.da then a.observatii end
  from public.activitati_agricole a
  cross join (select public.operator_can_read('tratamente') as da) t
  cross join lateral (select translate(lower(btrim(a.tip_activitate)), 'ăâîșşțţ', 'aaisstt') as tip) n
  where a.tenant_id = (select public.current_tenant_id())
    and (t.da or (select public.operator_can_read('recoltari')) or (select public.operator_can_read('parcele')))
    and (
      n.tip in ('fertirigare', 'fertigare', 'fertilizare de baza', 'fertilizare', 'fungicide/pesticide', 'fertilizare foliara', 'stropire')
      or n.tip like 'tratament%'
    )
  order by a.data_aplicare desc, a.created_at desc;
$f$;

-- Pentru politicile planului pe stadii: parcela e a fermei mele? (Azi întreabă `parcele` direct, adică prin RLS-ul ei.)
create or replace function public.parcela_e_a_fermei(p_parcela_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $f$
  select exists (
    select 1 from public.parcele p
    where p.id = p_parcela_id and p.tenant_id = (select public.current_tenant_id())
  );
$f$;

revoke execute on function public.clienti_pentru_comenzi() from public, anon;
revoke execute on function public.culegatori_pentru_module() from public, anon;
revoke execute on function public.parcele_pentru_module() from public, anon;
revoke execute on function public.tratamente_vechi() from public, anon;
revoke execute on function public.parcela_e_a_fermei(uuid) from public, anon;
grant execute on function public.clienti_pentru_comenzi() to authenticated, service_role;
grant execute on function public.culegatori_pentru_module() to authenticated, service_role;
grant execute on function public.parcele_pentru_module() to authenticated, service_role;
grant execute on function public.tratamente_vechi() to authenticated, service_role;
grant execute on function public.parcela_e_a_fermei(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
commit;
