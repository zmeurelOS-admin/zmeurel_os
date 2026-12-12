-- Promptul 46, §3: un operator citește tabelul unui modul doar dacă are „Citește” sau „Scrie” pe el.
-- Proprietarul citește tot, ca înainte. Politicile planului pe stadii nu mai întreabă `parcele` direct (operatorul cu
-- Tratamente și fără Parcele n-ar mai fi trecut de ele), ci `parcela_e_a_fermei`.
-- Cere 20261213200000_operator_drum_minim.sql.
--
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase, tot fișierul odată, DUPĂ ce aplicația din promptul 46
-- e publicată. Se poate rula de mai multe ori.
--
-- Totul sau nimic: garda de la început oprește migrarea dacă o politică nu mai e cea citită din producție pe 13.12.2026
-- (`i` = amprenta de azi, `d` = cea de după), iar cea de la sfârșit anulează tot dacă ceva a ieșit altfel. Dacă un tabel e
-- ținut ocupat peste 3 secunde, migrarea se anulează singură („lock timeout”): se rulează din nou.
--
-- Anulare: docs/redesign/rls/anulare-46-citire.sql.

begin;
set local lock_timeout = '3s';
set local search_path = '';

set local caiet.politici = $lista$[
  {"s":"public","t":"clienti","p":"clienti_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"d8d7ec4bc40024afeded27e93633cb8b"},
  {"s":"public","t":"culegatori","p":"culegatori_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"22c84b19ab276796732e001a26351890"},
  {"s":"public","t":"parcele","p":"parcele_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"3a5ce0cd72606a978727bb6a57ae725e"},
  {"s":"public","t":"activitati_agricole","p":"activitati_agricole_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"d0fe2cc7839a4f4842d2c70f2e41df1e"},
  {"s":"public","t":"activitati_extra_season","p":"activitati_extra_season_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"d0fe2cc7839a4f4842d2c70f2e41df1e"},
  {"s":"public","t":"culture_stage_logs","p":"culture_stage_logs_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"3a5ce0cd72606a978727bb6a57ae725e"},
  {"s":"public","t":"culturi","p":"culturi_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"3a5ce0cd72606a978727bb6a57ae725e"},
  {"s":"public","t":"etape_cultura","p":"etape_cultura_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"3a5ce0cd72606a978727bb6a57ae725e"},
  {"s":"public","t":"solar_climate_logs","p":"solar_climate_logs_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"3a5ce0cd72606a978727bb6a57ae725e"},
  {"s":"public","t":"stadii_fenologice_parcela","p":"stadii_fenologice_parcela_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"cec1068c58206623761431e7b6389751"},
  {"s":"public","t":"configurari_parcela_sezon","p":"configurari_parcela_sezon_select","i":"4a038d3458ca540971c6c90756e1ad60","d":"cec1068c58206623761431e7b6389751"},
  {"s":"public","t":"planuri_linii_sarite","p":"planuri_linii_sarite_insert","i":"de746fada7614d46124108b11c8ede31","d":"0256552573c71ea099682d528d7d4bcf"},
  {"s":"public","t":"planuri_linii_sarite","p":"planuri_linii_sarite_update","i":"909016f4d52d941fb9e8993d07976e63","d":"e58556e345adfa5b68478ffa92139098"},
  {"s":"public","t":"planuri_linii_exceptii","p":"planuri_linii_exceptii_insert","i":"93b388034ec273e5652573ee297038e9","d":"8523b0e2ae6159b5a3f0db7876ffeece"}
]$lista$;

do $garda_inainte$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where (a is null and i is not null) or a not in (coalesce(i, d), d)) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici schimbate sau lipsă față de 13.12.2026 (nimic nu s-a modificat): %', v_rele; end if;
end;
$garda_inainte$;

alter policy clienti_select on public.clienti
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('clienti')));

alter policy culegatori_select on public.culegatori
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('culegatori')));

alter policy parcele_select on public.parcele
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('parcele')));

alter policy activitati_agricole_select on public.activitati_agricole
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('activitati')));

alter policy activitati_extra_season_select on public.activitati_extra_season
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('activitati')));

alter policy culture_stage_logs_select on public.culture_stage_logs
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('parcele')));

alter policy culturi_select on public.culturi
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('parcele')));

alter policy etape_cultura_select on public.etape_cultura
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('parcele')));

alter policy solar_climate_logs_select on public.solar_climate_logs
  using (tenant_id = (select public.current_tenant_id()) and (select public.operator_can_read('parcele')));

alter policy stadii_fenologice_parcela_select on public.stadii_fenologice_parcela
  using (tenant_id = (select public.current_tenant_id()) and ((select public.operator_can_read('parcele')) or (select public.operator_can_read('tratamente'))));

alter policy configurari_parcela_sezon_select on public.configurari_parcela_sezon
  using (tenant_id = (select public.current_tenant_id()) and ((select public.operator_can_read('parcele')) or (select public.operator_can_read('tratamente'))));

alter policy planuri_linii_sarite_insert on public.planuri_linii_sarite
  with check (
    tenant_id = (select public.current_tenant_id())
    and (public.is_tenant_owner(tenant_id) or (select public.operator_can_write('tratamente')))
    and exists (
      select 1 from public.planuri_tratament_linii l
      where l.id = planuri_linii_sarite.plan_linie_id and l.tenant_id = (select public.current_tenant_id())
    )
    and public.parcela_e_a_fermei(parcela_id)
  );

alter policy planuri_linii_sarite_update on public.planuri_linii_sarite
  with check (
    tenant_id = (select public.current_tenant_id())
    and (public.is_tenant_owner(tenant_id) or (select public.operator_can_write('tratamente')))
    and exists (
      select 1 from public.planuri_tratament_linii l
      where l.id = planuri_linii_sarite.plan_linie_id and l.tenant_id = (select public.current_tenant_id())
    )
    and public.parcela_e_a_fermei(parcela_id)
  );

alter policy planuri_linii_exceptii_insert on public.planuri_linii_exceptii
  with check (
    tenant_id = (select public.current_tenant_id())
    and (public.is_tenant_owner(tenant_id) or (select public.operator_can_write('tratamente')))
    and exists (
      select 1 from public.planuri_tratament_linii l
      where l.id = planuri_linii_exceptii.plan_linie_id and l.tenant_id = (select public.current_tenant_id())
    )
    and public.parcela_e_a_fermei(parcela_id)
  );

do $garda_dupa$
declare v_rele text; v_nr integer;
begin
  select count(*), string_agg(t || ' / ' || p, ', ') filter (where a is null or a <> d) into v_nr, v_rele
  from (
    select l.*, (
      select md5(concat_ws('|', b.cmd, b.roles::text, b.permissive, coalesce(b.qual, '-'), coalesce(b.with_check, '-')))
      from pg_policies b where b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
    ) as a
    from jsonb_to_recordset(current_setting('caiet.politici')::jsonb) as l(s text, t text, p text, i text, d text)
  ) x;
  if v_nr = 0 then raise exception 'Lista politicilor e goală: rulează tot fișierul.'; end if;
  if v_rele is not null then raise exception 'Politici ieșite altfel decât în plan (nimic nu s-a salvat): %', v_rele; end if;
end;
$garda_dupa$;

commit;
