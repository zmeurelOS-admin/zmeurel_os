-- Măsurătoarea promptului 42, §1. Doar citire: tranzacție `read only`, încheiată cu rollback.
--
-- Rulează interogările aplicației ca proprietarul fermei demo umplute (615 recoltări, 610 vânzări, 630 de cheltuieli,
-- 640 de verificări de capcane), cu RLS pornit, de cinci ori fiecare, și arată mediana timpului de execuție, în ms.
-- Se rulează tot fișierul odată, în editorul SQL Supabase; rezultatul e tabelul de la sfârșit. Rezultatele de dinainte
-- de migrare sunt în docs/redesign/raport-42.md.
--
-- Dacă ferma demo a fost ștearsă între timp de curățarea zilnică, scriptul se oprește cu un mesaj. Una nouă:
--   RLS_PROBA=umple npm run test:e2e:smoke -- rls-proba     (apoi id-urile tipărite se pun mai jos)

begin read only;
set local statement_timeout = '60s';
select set_config('caiet.ferma', '869fb87a-7e1a-4290-a0ad-71ea79db5986', true),
       set_config('request.jwt.claims', '{"sub":"40a5b385-9162-4845-9222-afa17fb86dbe","role":"authenticated"}', true);
set local role authenticated;

do $masoara$
declare
  v_ferma constant text := current_setting('caiet.ferma');
  v_grup text;
  v_nume text;
  v_sql text;
  v_plan json;
  v_timp numeric;
  v_randuri bigint;
  v_rezultat jsonb := '[]';
  v_interogari jsonb;
begin
  select m.id::text into v_grup
    from public.capcane_montate m
   where m.tenant_id = v_ferma::uuid
   order by (select count(*) from public.capcane_verificari v where v.capcana_montata_id = m.id) desc
   limit 1;
  if v_grup is null then
    raise exception 'Ferma demo % nu mai există: fă una nouă cu RLS_PROBA=umple (vezi antetul).', v_ferma;
  end if;

  v_interogari := jsonb_build_array(
    jsonb_build_array('1. Recoltările pe sezon', format($q$select id,id_recoltare,data,parcela_id,culegator_id,kg_cal1,kg_cal2,pret_lei_pe_kg_snapshot,valoare_munca_lei,observatii,created_at,updated_at,tenant_id from public.recoltari where tenant_id = %L and data between '2026-03-01' and '2026-11-30' order by data desc$q$, v_ferma)),
    jsonb_build_array('2. Vânzările cu clientul', format($q$select v.id,v.id_vanzare,v.data,v.cantitate_kg,v.pret_lei_kg,v.status_plata,v.suma_incasata_partial_lei,c.nume_client,c.telefon from public.vanzari v left join public.clienti c on c.id = v.client_id where v.tenant_id = %L order by v.data desc$q$, v_ferma)),
    jsonb_build_array('3. Cheltuielile', $q$select id,id_cheltuiala,client_sync_id,data,categorie,descriere,suma_lei,furnizor,document_url,sync_status,conflict_flag,created_by,updated_by,created_at,updated_at,tenant_id from public.cheltuieli_diverse order by data desc$q$),
    jsonb_build_array('4. Raportul anual', $q$select id,data,cantitate_kg,pret_lei_kg,status_plata,client_id,comanda_id,suma_incasata_partial_lei from public.vanzari order by id limit 1000$q$),
    jsonb_build_array('4. Raportul anual', $q$select id,status,data_livrare,data_comanda,cantitate_kg,pret_per_kg,order_kind,data_origin,linked_vanzare_id from public.comenzi order by id limit 1000$q$),
    jsonb_build_array('4. Raportul anual', $q$select id,data,culegator_id,kg_cal1,kg_cal2,pret_lei_pe_kg_snapshot,valoare_munca_lei from public.recoltari order by id limit 1000$q$),
    jsonb_build_array('4. Raportul anual', $q$select id,data,categorie,descriere,suma_lei from public.cheltuieli_diverse order by id limit 1000$q$),
    jsonb_build_array('4. Raportul anual', $q$select id,data,categorie,suma_lei from public.investitii order by id limit 1000$q$),
    jsonb_build_array('4. Raportul anual', $q$select id,nume_prenume,tarif_lei_kg,status_activ from public.culegatori order by id limit 1000$q$),
    jsonb_build_array('4. Raportul anual', $q$select id,tip from public.clienti order by id limit 1000$q$),
    jsonb_build_array('4. Raportul anual', $q$select id,status,total_lei,data_livrare_estimata,data_comanda from public.vanzari_butasi order by id limit 1000$q$),
    jsonb_build_array('5. Verificările capcanelor', format($q$select id,capcana_montata_id,data_verificare,capcana_nr,nr_capturati,atractant_schimbat,observatii,foto_url from public.capcane_verificari where tenant_id = %L order by data_verificare limit 1000$q$, v_ferma)),
    jsonb_build_array('6. Salvarea unei verificări (recitirea grupului, pe fiecare rând salvat)', format($q$select max(data_verificare), max(data_verificare) filter (where atractant_schimbat) from public.capcane_verificari where capcana_montata_id = %L$q$, v_grup)),
    jsonb_build_array('7. Ferma mea (tenants)', $q$select id,nume_ferma,localitate from public.tenants$q$)
  );

  for rulare in 1..5 loop
    for v_nume, v_sql in select x->>0, x->>1 from jsonb_array_elements(v_interogari) x loop
      execute 'explain (analyze, format json) ' || v_sql into v_plan;
      v_timp := (v_plan->0->>'Execution Time')::numeric;
      v_randuri := (v_plan->0->'Plan'->>'Actual Rows')::numeric;
      v_rezultat := v_rezultat || jsonb_build_object('r', rulare, 'n', v_nume, 't', v_timp, 'c', v_randuri);
    end loop;
  end loop;
  perform set_config('caiet.masuratoare', v_rezultat::text, true);
end;
$masoara$;

with pe_rulare as (
  select n, r, sum(t) as ms, sum(c) as randuri
    from jsonb_to_recordset(current_setting('caiet.masuratoare')::jsonb) as x(r int, n text, t numeric, c bigint)
   group by n, r
)
select n as interogarea,
       max(randuri) as randuri,
       round(percentile_cont(0.5) within group (order by ms)::numeric, 1) as mediana_ms,
       string_agg(round(ms, 1)::text, ' · ' order by r) as cele_cinci_rulari
  from pe_rulare
 group by n
 order by n;

rollback;
