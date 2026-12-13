-- Proba migrării 43, pe baza goală din proba-43-schema.sql. Orice abatere oprește scriptul cu o eroare.
\set ON_ERROR_STOP on
set client_min_messages = warning;
create or replace function public.t_eq(p_nume text, p_avut text, p_dorit text) returns void language plpgsql as $$
begin
  if p_avut is distinct from p_dorit then raise exception 'PICAT %: avut [%], dorit [%]', p_nume, p_avut, p_dorit; end if;
  raise notice 'ok  %', p_nume;
end $$;
create or replace function public.t_jurnal(p_v uuid) returns text language sql security definer as $$
  select coalesce(string_agg(format('%s %s %s', data, suma_lei, coalesce(metoda, '-')), '; ' order by data, created_at, suma_lei), '') from public.vanzari_incasari where vanzare_id = p_v $$;
create or replace function public.t_butasi(p_c uuid) returns text language sql security definer as $$
  select coalesce(string_agg(format('%s %s %s %s', data, suma_lei, coalesce(metoda, '-'), origine), '; ' order by data, created_at, suma_lei), '') from public.vanzari_butasi_plati where comanda_id = p_c $$;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.metoda_din_antet(), public.vanzare_incasata(text), public.vanzare_suma_primita(public.vanzari),
  public.jurnal_istoric_vanzare(public.vanzari), public.jurnal_istoric_butasi(public.vanzari_butasi) from authenticated;
set client_min_messages = notice;

\set owner '00000000-0000-0000-0000-0000000000a1'
\set op '00000000-0000-0000-0000-0000000000b1'
\set f '00000000-0000-0000-0000-0000000000f1'
select public.bucharest_today() as azi \gset

insert into public.comenzi (id, tenant_id, cantitate_kg, pret_per_kg) select ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid, :'f', 10, 20 from generate_series(1, 8) i;
set role authenticated;

-- 1. Operatorul livrează, cu și fără antet; antetul greșit nu oprește livrarea.
select set_config('proba.uid', :'op', false);
select set_config('request.headers', '{"x-caiet-metoda":"transfer"}', false);
select (public.set_comanda_delivered('00000000-0000-0000-0000-000000000101', null, 'platit') -> 'vanzare' ->> 'id') as v1 \gset
select public.t_eq('livrare, operator, transfer', public.t_jurnal(:'v1'), :'azi' || ' 200.00 transfer');
select set_config('request.headers', '', false);
select (public.set_comanda_delivered('00000000-0000-0000-0000-000000000102', null, 'platit') -> 'vanzare' ->> 'id') as v2 \gset
select public.t_eq('livrare fără antet: metoda goală', public.t_jurnal(:'v2'), :'azi' || ' 200.00 -');
select set_config('request.headers', '{"x-caiet-metoda":"bitcoin"}', false);
select (public.set_comanda_delivered('00000000-0000-0000-0000-000000000103', null, 'platit') -> 'vanzare' ->> 'id') as v3 \gset
select public.t_eq('livrare cu metodă necunoscută: metoda goală', public.t_jurnal(:'v3'), :'azi' || ' 200.00 -');
select set_config('request.headers', 'nu e json', false);
select (public.set_comanda_delivered('00000000-0000-0000-0000-000000000104', null, 'platit') -> 'vanzare' ->> 'id') as v4 \gset
select public.t_eq('livrare cu antete stricate: metoda goală', public.t_jurnal(:'v4'), :'azi' || ' 200.00 -');
select set_config('request.headers', '{"x-caiet-metoda":"cash"}', false);
select (public.livreaza_comanda_cu_plata('00000000-0000-0000-0000-000000000105', null, 50, '00000000-0000-0000-0000-00000000c005') -> 'vanzare' ->> 'id') as v5 \gset
select public.t_eq('avans la ușă', public.t_jurnal(:'v5'), :'azi' || ' 50.00 cash');
select public.livreaza_comanda_cu_plata('00000000-0000-0000-0000-000000000105', null, 50, '00000000-0000-0000-0000-00000000c005') is not null as reluat;
select public.t_eq('reîncercarea nu dublează', public.t_jurnal(:'v5'), :'azi' || ' 50.00 cash');
select (public.set_comanda_delivered('00000000-0000-0000-0000-000000000106', null, 'neplatit') -> 'vanzare' ->> 'id') as v6 \gset
select public.t_eq('neplătită: nimic în jurnal', public.t_jurnal(:'v6'), '');

-- 2. Operatorul nu citește și nu scrie jurnalul.
select public.t_eq('operatorul nu vede nicio încasare', (select count(*)::text from public.vanzari_incasari), '0');
do $$ begin
  begin insert into public.vanzari_incasari (tenant_id, vanzare_id, suma_lei, data) select '00000000-0000-0000-0000-0000000000f1', gen_random_uuid(), 1, current_date; raise exception 'PICAT: a inserat';
  exception when insufficient_privilege then raise notice 'ok  operatorul nu inserează'; end;
  begin update public.vanzari_incasari set metoda = 'cash'; raise exception 'PICAT: a modificat';
  exception when insufficient_privilege then raise notice 'ok  operatorul nu modifică'; end;
  begin perform public.noteaza_incasare('vanzare', gen_random_uuid(), null, current_date, 'cash', null, null); raise exception 'PICAT: a notat';
  exception when insufficient_privilege then raise notice 'ok  operatorul nu notează documentul'; end;
end $$;

-- 3. Proprietarul: partea, restul în altă zi, documentul, corectura.
select set_config('proba.uid', :'owner', false);
select public.t_eq('proprietarul vede jurnalul', (select (count(*) >= 5)::text from public.vanzari_incasari), 'true');
select set_config('request.headers', '{"x-caiet-metoda":"card"}', false);
select public.adauga_plata_vanzare(:'v5', 150, :'azi'::date + 40, '00000000-0000-0000-0000-00000000c055') is not null as rest;
select public.t_eq('rest în altă lună', public.t_jurnal(:'v5'), :'azi' || ' 50.00 cash; ' || (:'azi'::date + 40) || ' 150.00 card');
select public.t_eq('cheia plății e id-ul rândului', (select suma_lei::text from public.vanzari_incasari where id = '00000000-0000-0000-0000-00000000c055'), '150.00');
select public.noteaza_incasare('vanzare', :'v5', '00000000-0000-0000-0000-00000000c055', null, 'transfer', 'chitanta', ' 17 ');
select public.t_eq('documentul notat', (select metoda || ' ' || document_tip || ' ' || document_nr from public.vanzari_incasari where id = '00000000-0000-0000-0000-00000000c055'), 'transfer chitanta 17');
select public.mark_comanda_incasata('00000000-0000-0000-0000-000000000106') is not null as incasat;
select public.t_eq('„Încasează” tot', public.t_jurnal(:'v6'), :'azi' || ' 200.00 card');
reset role;
update public.vanzari set status_plata = 'restanta', data_incasare = null where id = :'v5';
select public.t_eq('marcată neîncasată după plăți pe bucăți: sumele notate pe vânzare rămân', public.t_jurnal(:'v5'), (select :'azi' || ' 50.00 cash; ' || (:'azi'::date + 40) || ' 150.00 transfer'));
update public.vanzari set status_plata = 'restanta', data_incasare = null where id = :'v6';
select public.t_eq('marcată neîncasată: jurnalul se golește', public.t_jurnal(:'v6'), '');

-- 4. Vânzările de dinainte (fără jurnal): istoricul se scrie la prima schimbare, cu zilele vechi.
alter table public.vanzari disable trigger vanzari_jurnal_incasari;
insert into public.vanzari (id, tenant_id, data, cantitate_kg, pret_lei_kg, status_plata, data_incasare, suma_incasata_partial_lei, data_incasare_partiala) values
  ('00000000-0000-0000-0000-00000000d001', :'f', '2026-06-01', 10, 20, 'neplatit', null, 80, '2026-06-01'),
  ('00000000-0000-0000-0000-00000000d002', :'f', '2026-06-01', 10, 20, 'Platit', null, null, null),
  ('00000000-0000-0000-0000-00000000d003', :'f', '2026-06-01', 10, 0, 'platit', '2026-06-01', null, null),
  ('00000000-0000-0000-0000-00000000d004', :'f', '2026-06-01', 10, 20, 'platit', '2026-08-02', 80, '2026-07-01');
alter table public.vanzari enable trigger vanzari_jurnal_incasari;
set role authenticated;
select public.adauga_plata_vanzare('00000000-0000-0000-0000-00000000d001', 120, '2026-07-05', gen_random_uuid()) is not null as rest_vechi;
select public.t_eq('avansul vechi își păstrează ziua', public.t_jurnal('00000000-0000-0000-0000-00000000d001'), '2026-06-01 80.00 -; 2026-07-05 120.00 card');
select public.noteaza_incasare('vanzare', '00000000-0000-0000-0000-00000000d002', null, '2026-06-01', 'cash', 'bon', null);
select public.t_eq('document pe o vânzare veche', public.t_jurnal('00000000-0000-0000-0000-00000000d002'), '2026-06-01 200.00 cash');
select public.noteaza_incasare('vanzare', '00000000-0000-0000-0000-00000000d004', null, '2026-07-01', 'cash', null, null);
select public.t_eq('avans + rest vechi, document pe avans', public.t_jurnal('00000000-0000-0000-0000-00000000d004'), '2026-07-01 80.00 cash; 2026-08-02 120.00 -');
select public.corecteaza_pret_vanzare('00000000-0000-0000-0000-00000000d003', 15, true) is not null as pret;
select public.t_eq('„Pune prețul”, Da', public.t_jurnal('00000000-0000-0000-0000-00000000d003'), '2026-06-01 150.00 card');
do $$ begin
  perform public.noteaza_incasare('vanzare', '00000000-0000-0000-0000-00000000d003', gen_random_uuid(), '2026-06-01', 'cash', null, null); raise exception 'PICAT: rând inexistent';
exception when no_data_found then raise notice 'ok  rândul inexistent e refuzat'; end $$;

-- 5. Material săditor.
select set_config('request.headers', '{"x-caiet-metoda":"cash"}', false);
insert into public.vanzari_butasi (id, tenant_id, total_lei, avans_suma, avans_data, data_comanda) values ('00000000-0000-0000-0000-00000000e001', :'f', 1000, 300, '2026-09-05', '2026-09-01');
select public.t_eq('avansul la creare', public.t_butasi('00000000-0000-0000-0000-00000000e001'), '2026-09-05 300.00 cash avans');
select set_config('request.headers', '{"x-caiet-metoda":"transfer"}', false);
select public.adauga_plata_butasi('00000000-0000-0000-0000-00000000e001', 200, '2026-10-02', '00000000-0000-0000-0000-00000000e0a1') is not null as plata;
select public.adauga_plata_butasi('00000000-0000-0000-0000-00000000e001', 200, '2026-10-02', '00000000-0000-0000-0000-00000000e0a1') is not null as reluata;
select public.t_eq('„Încasează” la butași', public.t_butasi('00000000-0000-0000-0000-00000000e001'), '2026-09-05 300.00 cash avans; 2026-10-02 200.00 transfer plata');
select public.t_eq('avans_suma = jurnalul', (select avans_suma::text from public.vanzari_butasi where id = '00000000-0000-0000-0000-00000000e001'), '500.00');
update public.vanzari_butasi set avans_suma = 350 where id = '00000000-0000-0000-0000-00000000e001';
select public.t_eq('avans micșorat la editare', public.t_butasi('00000000-0000-0000-0000-00000000e001'), '2026-09-05 300.00 cash avans; 2026-10-02 50.00 transfer plata');
select public.noteaza_incasare('butasi', '00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000e0a1', null, 'cash', 'factura', '9');
select public.t_eq('document la butași', (select metoda || ' ' || document_tip || ' ' || document_nr from public.vanzari_butasi_plati where id = '00000000-0000-0000-0000-00000000e0a1'), 'cash factura 9');
do $$ begin
  insert into public.vanzari_butasi_plati (id, tenant_id, comanda_id, suma_lei, data) values (gen_random_uuid(), '00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-00000000e001', 1, current_date);
  raise exception 'PICAT: inserare directă';
exception when insufficient_privilege then raise notice 'ok  nimeni nu inserează direct în vanzari_butasi_plati'; end $$;
reset role;
alter table public.vanzari_butasi disable trigger vanzari_butasi_jurnal;
insert into public.vanzari_butasi (id, tenant_id, total_lei, avans_suma, avans_data, data_comanda) values ('00000000-0000-0000-0000-00000000e002', :'f', 1000, 300, '2026-09-05', '2026-09-01');
alter table public.vanzari_butasi enable trigger vanzari_butasi_jurnal;
set role authenticated;
select public.adauga_plata_butasi('00000000-0000-0000-0000-00000000e002', 100, '2026-11-02', gen_random_uuid()) is not null as plata_veche;
select public.t_eq('avansul vechi la butași își păstrează ziua', public.t_butasi('00000000-0000-0000-0000-00000000e002'), '2026-09-05 300.00 - istoric; 2026-11-02 100.00 transfer plata');

-- 6. Altă fermă, ștergerea, un jurnal stricat.
reset role;
insert into public.vanzari (id, tenant_id, cantitate_kg, pret_lei_kg, status_plata, data_incasare) values ('00000000-0000-0000-0000-00000000d009', '00000000-0000-0000-0000-0000000000f2', 1, 10, 'platit', current_date);
set role authenticated;
select public.t_eq('altă fermă nu se vede', (select count(*)::text from public.vanzari_incasari where tenant_id = '00000000-0000-0000-0000-0000000000f2'), '0');
reset role;
alter table public.vanzari_incasari add constraint stricat check (suma_lei < 1000);
insert into public.vanzari (id, tenant_id, cantitate_kg, pret_lei_kg, status_plata, data_incasare) values ('00000000-0000-0000-0000-00000000d010', :'f', 100, 20, 'platit', current_date);
select public.t_eq('jurnalul stricat nu oprește vânzarea', (select count(*)::text from public.vanzari where id = '00000000-0000-0000-0000-00000000d010') || public.t_jurnal('00000000-0000-0000-0000-00000000d010'), '1');
alter table public.vanzari_incasari drop constraint stricat;
delete from public.tenants where id = '00000000-0000-0000-0000-0000000000f1';
select public.t_eq('ștergerea fermei ia și jurnalul', (select count(*)::text from public.vanzari_incasari where tenant_id = '00000000-0000-0000-0000-0000000000f1') || (select count(*)::text from public.vanzari_butasi_plati), '00');
