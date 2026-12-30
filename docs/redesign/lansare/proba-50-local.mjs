/**
 * Proba locală a migrărilor din promptul 50, pe un Postgres 17 în memorie (PGlite). Nu atinge nicio bază reală.
 *
 * PGlite nu e dependență a proiectului. Se instalează într-un folder temporar și se dă calea lui:
 *   npm --prefix <folder> install --ignore-scripts @electric-sql/pglite@0.3
 *   PGLITE_DIR=<folder> node docs/redesign/lansare/proba-50-local.mjs
 *
 * Coloanele, tipurile, cheile și drepturile implicite vin din `schema-productie.json` (citite din producție, fără date).
 * Funcțiile de sesiune și triggerul de înscriere sunt copiate din producție (30.12.2026). Celelalte politici, triggere
 * și funcții de pe tabelele atinse nu sunt copiate.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RADACINA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const require = createRequire(join(process.env.PGLITE_DIR ?? RADACINA, 'package.json'))
const { PGlite } = require('@electric-sql/pglite')

const citeste = (cale) => readFileSync(join(RADACINA, cale), 'utf8').replace(/\r\n/g, '\n')
const M1 = citeste('supabase/migrations/20261230100000_lansare_sursa_vizitei.sql')
const M2 = citeste('supabase/migrations/20261230110000_lansare_erori_feedback.sql')
const M3 = citeste('supabase/migrations/20261230120000_lansare_admin.sql')
const ANULARE = citeste('docs/redesign/lansare/anulare-50.sql')
const SCHEMA = JSON.parse(citeste('docs/redesign/lansare/schema-productie.json'))

const db = new PGlite()
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const FERMA_ANDREI = '99485d6b-f186-49db-a379-bb9a12d34968'
let verificari = 0
const ok = (conditie, ce) => {
  assert.ok(conditie, ce)
  verificari += 1
  console.log(`ok  ${ce}`)
}
const egal = (a, b, ce) => {
  assert.deepStrictEqual(a, b, ce)
  verificari += 1
  console.log(`ok  ${ce}`)
}

// ─── Schema, ca în producție ─────────────────────────────────────────────────────────────────────
await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('proba.uid', true), '')::uuid $$;
create function public.uuid_generate_v4() returns uuid language sql as $$ select gen_random_uuid() $$;
grant usage on schema auth, public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to authenticated, service_role;
`)

const TABELE = [...new Set(SCHEMA.coloane.map((c) => c.tabel))]
// Din `auth.users` doar coloanele folosite; din rest, toate.
const DIN_AUTH = new Set(['id', 'email', 'created_at', 'last_sign_in_at', 'raw_user_meta_data'])
const IMPLICIT_SIMPLU = /^('.*'::[\w\s\[\]]+|true|false|-?\d+|now\(\)|CURRENT_DATE|gen_random_uuid\(\)|uuid_generate_v4\(\)|auth\.uid\(\))$/
for (const tabel of TABELE) {
  const coloane = SCHEMA.coloane
    .filter((c) => c.tabel === tabel && (tabel !== 'auth.users' || DIN_AUTH.has(c.nume)))
    .map((c) => {
      const implicit = tabel === 'auth.users' && c.nume === 'created_at' ? 'now()' : c.implicit
      return `"${c.nume}" ${c.tip}${c.notnull ? ' not null' : ''}${implicit && IMPLICIT_SIMPLU.test(implicit) ? ` default ${implicit}` : ''}`
    })
  await db.exec(`create table ${tabel} (${coloane.join(', ')});`)
}
const CHEI = [...SCHEMA.chei].sort((a, b) => Number(!a.def.startsWith('PRIMARY')) - Number(!b.def.startsWith('PRIMARY')))
let cheiPuse = 0
for (const cheie of CHEI) {
  const tinta = /REFERENCES ([\w.]+)\(/.exec(cheie.def)?.[1]
  if (tinta && !TABELE.includes(tinta.includes('.') ? tinta : `public.${tinta}`)) continue
  await db.exec(`alter table ${cheie.tabel} add constraint ${cheie.nume} ${cheie.def}`)
  cheiPuse += 1
}
console.log(`schema: ${TABELE.length} tabele, ${cheiPuse} chei din producție`)

await db.exec(`
create function public.is_superadmin(check_user_id uuid default auth.uid()) returns boolean language plpgsql security definer set search_path to 'public' as $f$
begin
  if auth.uid() is null then return false; end if;
  return exists (select 1 from public.profiles p where p.id = check_user_id and coalesce(p.is_superadmin, false) = true);
end;
$f$;
create function public.is_tenant_owner(p_tenant uuid) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select exists (select 1 from public.tenants t where t.id = p_tenant and t.owner_user_id = auth.uid())
$f$;
create function public.handle_auth_user_created() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare created_tenant_id uuid; farm_name text;
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  farm_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'farm_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), '') || '''s Farm',
    'Ferma mea');
  insert into public.tenants (nume_ferma, owner_user_id) values (farm_name, new.id) returning id into created_tenant_id;
  update public.profiles set tenant_id = created_tenant_id, updated_at = now() where id = new.id;
  return new;
end;
$f$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_auth_user_created();
`)

// ─── Ajutoare ────────────────────────────────────────────────────────────────────────────────────
const rand = async (sql, parametri) => (await db.query(sql, parametri)).rows[0]
const randuri = async (sql, parametri) => (await db.query(sql, parametri)).rows

/** Rulează ca un utilizator (`uid`), cu rolul dat. */
async function ca(uid, sql, parametri = [], rol = 'authenticated') {
  await db.query("select set_config('proba.uid', $1, false)", [uid ?? ''])
  await db.exec(`set role ${rol}`)
  try {
    return (await db.query(sql, parametri)).rows
  } finally {
    await db.exec('reset role')
    await db.query("select set_config('proba.uid', '', false)")
  }
}
const serviciu = (sql, parametri) => ca(null, sql, parametri, 'service_role')
const refuzat = async (promisiune, ce, tipar = /permission denied|row-level security|DOAR_SUPERADMIN/) => {
  await assert.rejects(promisiune, tipar, ce)
  verificari += 1
  console.log(`ok  ${ce}`)
}
const ferma = async (uid) => (await rand('select id from public.tenants where owner_user_id = $1', [uid])).id

async function cont(n, email, { varsta = '1 hour', nume = null } = {}) {
  const uid = id(n)
  await db.query(`insert into auth.users (id, email, created_at, last_sign_in_at) values ($1, $2, now() - $3::interval, now())`, [uid, email, varsta])
  if (nume) await db.query('update public.tenants set nume_ferma = $2 where owner_user_id = $1', [uid, nume])
  return uid
}

// ─── 1. Migrările: de două ori, anulare de două ori, din nou ─────────────────────────────────────
// Un cont dinainte de migrare păstrează „Suceava”.
const VECHI = await cont(8, 'vechi@x.ro', { varsta: '60 days', nume: 'Ferma veche' })
egal((await rand('select localitate from public.tenants where owner_user_id = $1', [VECHI])).localitate, 'Suceava', 'înainte: ferma nouă primește „Suceava”')

const functii = async () =>
  (await randuri("select proname from pg_proc where pronamespace = 'public'::regnamespace order by 1")).map((r) => r.proname)
const tabele = async () => (await randuri("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1")).map((r) => r.relname)
const functiiInainte = await functii()

for (const m of [M1, M1, M2, M2, M3, M3]) await db.exec(m)
ok(true, 'cele trei migrări trec de două ori fiecare')
const functiiDupa = await functii()
await db.exec(ANULARE)
await db.exec(ANULARE)
egal(await functii(), functiiInainte, 'anularea (de două ori) scoate toate funcțiile noi')
ok((await tabele()).includes('surse_inscriere'), 'anularea păstrează tabelele')
for (const m of [M1, M2, M3]) await db.exec(m)
egal(await functii(), functiiDupa, 'reluarea după anulare reface funcțiile')

// ─── 2. Drepturile pe funcții ────────────────────────────────────────────────────────────────────
const NOI = functiiDupa.filter((f) => !functiiInainte.includes(f))
const drepturi = {}
for (const r of await randuri(
  `select p.proname, has_function_privilege('anon', p.oid, 'execute') as anon,
     has_function_privilege('authenticated', p.oid, 'execute') as auth, has_function_privilege('service_role', p.oid, 'execute') as serv,
     p.prosecdef, array_to_string(p.proconfig, ',') as config
   from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = any($1) order by 1`,
  [NOI],
)) {
  drepturi[r.proname] = `${r.anon ? 'A' : '-'}${r.auth ? 'U' : '-'}${r.serv ? 'S' : '-'}`
  if (r.prosecdef) assert.match(r.config ?? '', /search_path=""/, `${r.proname}: search_path fix`)
}
egal(drepturi, {
  curata_masurarea: '--S',
  email_cont_ascuns: '-US',
  intreaba_feedback: '-US',
  lansare_conturi: '-US',
  lansare_conturi_baza: '--S',
  lansare_erori: '-US',
  lansare_fapte: '--S',
  lansare_feedback: '-US',
  lansare_formulare: '-US',
  lansare_palnie: '-US',
  noteaza_eroare_client: '--S',
  noteaza_eveniment_vizitator: '--S',
  noteaza_sursa_inscriere: '-US',
}, 'drepturile pe funcții (A = anonim, U = utilizator, S = service role); nimic pentru anonim, search_path fix')

// ─── 3. Conturile ────────────────────────────────────────────────────────────────────────────────
const ADMIN = await cont(1, 'admin@x.ro', { varsta: '100 days' })
await db.query('update public.profiles set is_superadmin = true where id = $1', [ADMIN])
const UTM = await cont(2, 'utm@x.ro', { varsta: '20 hours', nume: 'Ferma Sub Deal' })
const GOOGLE = await cont(3, 'google@x.ro', { varsta: '9 days' })
await db.query(`update public.tenants set nume_ferma = 'Ion Pop''s Farm' where owner_user_id = $1`, [GOOGLE])
const DEMO = await cont(4, 'z@demo.caietulfermei.local')
await cont(5, 't@example.test') // cont de test: nu apare fără p_cu_test
const OPERATOR = await cont(6, 'operator-google@x.ro')
const ANDREI = await cont(7, 'andrei@x.ro')
await db.query('delete from public.tenants where owner_user_id = $1', [ANDREI])
await db.query("insert into public.tenants (id, nume_ferma, owner_user_id) values ($1, 'Ferma lui Andrei', $2)", [FERMA_ANDREI, ANDREI])
await db.query("insert into public.farm_members (tenant_id, user_id, role, name) values ($1, $2, 'operator', 'Gelu')", [await ferma(UTM), OPERATOR])

egal((await rand('select localitate from public.tenants where owner_user_id = $1', [UTM])).localitate, null, 'după: ferma nouă nu mai e în „Suceava”')
egal((await rand('select localitate from public.tenants where owner_user_id = $1', [VECHI])).localitate, 'Suceava', 'ferma veche rămâne cum era')

// ─── 4. Vizitatorii ──────────────────────────────────────────────────────────────────────────────
const AD = '{"utm_source":"facebook","utm_campaign":"ian","utm_content":"poza1","pagina":"/"}'
const eveniment = async (viz, nume, date = '{}') =>
  (await serviciu('select public.noteaza_eveniment_vizitator($1, $2, $3::jsonb) as r', [viz, nume, date]))[0].r
ok(await eveniment(id(900), 'vizita', AD), 'vizita se scrie')
ok(!(await eveniment(id(900), 'vizita', AD)), 'aceeași vizită în aceeași zi: o singură dată')
ok(await eveniment(id(900), 'demo_pornit', AD), 'demo pornit')
ok(await eveniment(id(901), 'vizita', '{"utm_campaign":"test-e2e"}'), 'vizita de test')
ok(await eveniment(id(902), 'vizita', `{"utm_campaign":"${'x'.repeat(500)}"}`), 'valoarea prea lungă se taie, nu pică')
await refuzat(eveniment(id(903), 'altceva'), 'eveniment din afara listei: refuzat', /evenimente_vizitatori_eveniment_check/)

// ─── 5. Sursa contului ───────────────────────────────────────────────────────────────────────────
const sursa = async (uid, date) => (await ca(uid, 'select public.noteaza_sursa_inscriere($1::jsonb) as r', [date]))[0].r
ok(
  await sursa(UTM, '{"vizitator_id":"stricat","prima_vizita":"ieri?","utm_source":"facebook","utm_campaign":"ian","utm_content":"poza1"}'),
  'sursa se scrie; valorile stricate se ignoră',
)
ok(!(await sursa(UTM, '{"utm_campaign":"alta"}')), 'sursa nu se rescrie')
ok(!(await sursa(VECHI, '{}')), 'cont mai vechi de 24 h: nu')
ok(!(await sursa(DEMO, '{}')), 'demo: nu')
await refuzat(ca(null, 'select public.noteaza_sursa_inscriere()', [], 'anon'), 'anonim: nu poate chema funcția')
egal((await rand('select utm_campaign, vizitator_id, prima_vizita from public.surse_inscriere where user_id = $1', [UTM])), { utm_campaign: 'ian', vizitator_id: null, prima_vizita: null }, 'rândul sursei')

// ─── 6. Erorile ──────────────────────────────────────────────────────────────────────────────────
const eroare = async (date, user = null, tenant = null) =>
  (await serviciu('select public.noteaza_eroare_client($1::jsonb, $2, $3) as r', [JSON.stringify(date), user, tenant]))[0].r
ok(await eroare({ amprenta: 'x', sesiune: 's1', sursa: 'ecran', mesaj: 'm', pagina: '/a' }, UTM, await ferma(UTM)), 'eroarea se scrie')
ok(!(await eroare({ amprenta: 'x', sesiune: 's1', sursa: 'ecran', mesaj: 'm', pagina: '/a' })), 'aceeași eroare în aceeași sesiune: o dată')
ok(await eroare({ amprenta: 'x', sesiune: 's2', sursa: 'fereastra', mesaj: 'm', pagina: '/a' }), 'altă sesiune: se scrie')
ok(!(await eroare({ amprenta: '', sesiune: 's2', sursa: 'ecran' })), 'fără amprentă: nu')
for (let i = 1; i <= 15; i += 1) await eroare({ amprenta: `k${i}`, sesiune: 's3', sursa: 'ecran' })
egal((await rand("select count(*)::int as n from public.erori_client where sesiune = 's3'")).n, 10, 'cel mult 10 erori pe sesiune')

// ─── 7. Cine citește și cine scrie ───────────────────────────────────────────────────────────────
for (const tabel of ['evenimente_vizitatori', 'surse_inscriere', 'erori_client', 'feedback_utilizatori']) {
  await refuzat(ca(null, `select 1 from public.${tabel}`, [], 'anon'), `${tabel}: anonimul nu citește`)
  egal((await ca(UTM, `select 1 from public.${tabel}`)).length, 0, `${tabel}: contul obișnuit nu citește nimic`)
}
ok((await ca(ADMIN, 'select 1 from public.surse_inscriere')).length === 1, 'superadminul citește sursele')
ok((await ca(ADMIN, 'select 1 from public.erori_client')).length > 0, 'superadminul citește erorile')
await refuzat(ca(UTM, 'insert into public.surse_inscriere (user_id) values ($1)', [UTM]), 'sursa nu se scrie direct în tabel')
await refuzat(ca(UTM, "insert into public.erori_client (amprenta, sesiune, sursa, mesaj) values ('a','b','ecran','m')"), 'erorile nu se scriu direct')
await refuzat(ca(UTM, "insert into public.evenimente_vizitatori (vizitator_id, eveniment) values (gen_random_uuid(), 'vizita')"), 'vizitele nu se scriu direct')
await refuzat(ca(UTM, "select public.noteaza_eveniment_vizitator(gen_random_uuid(), 'vizita')"), 'utilizatorul nu cheamă scrierea de vizite')
await refuzat(ca(UTM, "select public.noteaza_eroare_client('{}'::jsonb)"), 'utilizatorul nu cheamă scrierea de erori')
await refuzat(ca(UTM, 'update public.surse_inscriere set utm_campaign = $1', ['x']), 'sursa nu se modifică')
for (const [nume, sql] of [
  ['lansare_palnie', 'select * from public.lansare_palnie(current_date, current_date)'],
  ['lansare_conturi', 'select * from public.lansare_conturi(current_date, current_date)'],
  ['lansare_erori', 'select * from public.lansare_erori(current_date, current_date)'],
  ['lansare_formulare', 'select * from public.lansare_formulare(current_date, current_date)'],
  ['lansare_feedback', 'select * from public.lansare_feedback()'],
  ['lansare_fapte', 'select * from public.lansare_fapte(current_date, current_date, true)'],
  ['lansare_conturi_baza', 'select * from public.lansare_conturi_baza(true)'],
  ['curata_masurarea', 'select public.curata_masurarea()'],
]) {
  await refuzat(ca(UTM, sql), `${nume}: un cont obișnuit e refuzat`)
}

// ─── 8. Feedbackul ───────────────────────────────────────────────────────────────────────────────
const evenimentApp = async (uid, cand, nume = 'page_view', modul = 'general', date = '{}') =>
  db.query(`insert into public.analytics_events (tenant_id, user_id, event_name, module, event_data, created_at) values ($1, $2, $3, $4, $5::jsonb, ${cand})`, [
    await ferma(uid), uid, nume, modul, date,
  ])
const intreaba = async (uid) => (await ca(uid, 'select public.intreaba_feedback() as r'))[0].r
// Contul Google: ziua contului (acum 9 zile), a 3-a zi a lui (acum 7 zile) și azi.
await evenimentApp(GOOGLE, "now() - interval '9 days'")
await evenimentApp(GOOGLE, "now() - interval '9 days' + interval '1 minute'")
await evenimentApp(GOOGLE, "now() - interval '7 days'")
ok(!(await intreaba(GOOGLE)), 'două zile distincte: nu întreabă')
await evenimentApp(GOOGLE, 'now()')
ok(await intreaba(GOOGLE), 'a treia zi distinctă: întreabă')
// Ziua e a României: 22:30 UTC e deja ziua următoare.
for (const cand of ["timestamptz '2026-12-01 10:00+00'", "timestamptz '2026-12-01 22:30+00'", "timestamptz '2026-12-03 10:00+00'"]) await evenimentApp(UTM, cand)
ok(await intreaba(UTM), 'zilele se numără în ora României')
await db.query("delete from public.analytics_events where user_id = $1", [UTM])
for (const uid of [ADMIN, DEMO, OPERATOR]) {
  for (const zile of [0, 1, 2]) await evenimentApp(uid, `now() - interval '${zile} days'`)
}
ok(!(await intreaba(ADMIN)), 'superadminul: nu')
ok(!(await intreaba(DEMO)), 'demo: nu')
ok(!(await intreaba(OPERATOR)), 'operatorul: nu')
const raspunde = async (uid, tenant, extra = "'raspuns', 'greu', true, '0700'") =>
  ca(uid, `insert into public.feedback_utilizatori (user_id, tenant_id, stare, mesaj, pot_suna, telefon) values ($1, $2, ${extra})`, [uid, tenant])
await refuzat(raspunde(GOOGLE, await ferma(UTM)), 'răspunsul pe ferma altuia: refuzat')
await refuzat(ca(UTM, "insert into public.feedback_utilizatori (user_id, tenant_id, stare) values ($1, $2, 'nu_acum')", [GOOGLE, await ferma(GOOGLE)]), 'răspunsul în numele altuia: refuzat')
await refuzat(raspunde(GOOGLE, await ferma(GOOGLE), "'nu_acum', 'text', null, null"), '„Nu acum” nu poartă text', /feedback_utilizatori_nu_acum_gol/)
await refuzat(raspunde(GOOGLE, await ferma(GOOGLE), "'raspuns', 'text', false, '0700'"), 'telefon doar cu „Pot să te sun”', /telefon_doar_cu_acord/)
await raspunde(GOOGLE, await ferma(GOOGLE))
ok(!(await intreaba(GOOGLE)), 'după răspuns: nu mai întreabă')
await refuzat(raspunde(GOOGLE, await ferma(GOOGLE)), 'al doilea răspuns: refuzat', /feedback_utilizatori_pkey/)

// ─── 9. Pâlnia ───────────────────────────────────────────────────────────────────────────────────
const parcela = (await rand(
  "insert into public.parcele (tenant_id, id_parcela, nume_parcela, suprafata_m2, an_plantare) values ($1, 'P1', 'Deal', 100, 2024) returning id",
  [await ferma(GOOGLE)],
)).id
await db.query("insert into public.recoltari (tenant_id, id_recoltare, data, parcela_id) values ($1, 'R1', current_date, $2)", [await ferma(GOOGLE), parcela])
await db.query("insert into public.cheltuieli_diverse (tenant_id, id_cheltuiala, data, suma_lei, is_auto_generated) values ($1, 'C1', current_date, 10, true)", [await ferma(UTM)])
await db.query("insert into public.parcele (tenant_id, id_parcela, nume_parcela, suprafata_m2, an_plantare, demo_seed_id) values ($1, 'D1', 'Demo', 1, 2024, gen_random_uuid())", [await ferma(UTM)])

const PERIOADA = 'current_date - 30, current_date + 1'
const palnie = async (cuTest = false) => ca(ADMIN, `select * from public.lansare_palnie(${PERIOADA}, ${cuTest})`)
let p = await palnie()
const suma = (r, camp) => r.reduce((s, x) => s + x[camp], 0)
egal(suma(p, 'conturi'), 2, 'conturi: fără superadmin, demo, @example.test, operator, ferma lui Andrei și contul vechi')
egal(suma(await palnie(true), 'conturi'), 3, 'cu conturile de test: 3')
const ian = p.find((r) => r.campanie === 'ian')
egal(
  { viz: ian.vizitatori, deschis: ian.demo_deschis, pornit: ian.demo_pornit, conturi: ian.conturi, numita: ian.ferma_numita, notat: ian.prima_inregistrare },
  { viz: 1, deschis: 1, pornit: 1, conturi: 1, numita: 1, notat: 0 },
  'campania „ian”: manopera automată și datele demo nu sunt înregistrări',
)
const faraSursa = p.find((r) => r.sursa === '(necunoscută)')
egal(
  { conturi: faraSursa.conturi, numita: faraSursa.ferma_numita, notat: faraSursa.prima_inregistrare, r2: faraSursa.revenit_2_7, p2: faraSursa.pot_2_7, r7: faraSursa.revenit_dupa_7, p7: faraSursa.pot_dupa_7 },
  { conturi: 1, numita: 0, notat: 1, r2: 1, p2: 1, r7: 1, p7: 1 },
  'contul Google: numele pus automat nu se numără; a revenit în ziua 3 și după ziua 7',
)
ok(!p.some((r) => r.campanie === 'test-e2e'), 'campaniile „test-…” nu apar')
ok((await palnie(true)).some((r) => r.campanie === 'test-e2e'), '… decât cu conturile de test')

const conturi = await ca(ADMIN, `select * from public.lansare_conturi(${PERIOADA})`)
egal(conturi.length, 2, 'lista conturilor noi')
const g = conturi.find((r) => r.email === 'google@x.ro')
egal({ telefon: g.telefon, recoltari: g.recoltari, parcele: g.parcele }, { telefon: '0700', recoltari: 1, parcele: 1 }, 'telefonul din feedback și înregistrările')

const formular = (uid, nume, d, extra = {}) =>
  evenimentApp(uid, 'now()', nume, 'recoltari', JSON.stringify({ deschidere: d, formular: 'recoltare', ecran: 'telefon', ...extra }))
await formular(GOOGLE, 'open_create_form', 'd1')
await formular(GOOGLE, 'form_step', 'd1', { step: 'kg' })
await formular(GOOGLE, 'form_abandoned', 'd1', { step: 'kg' })
await formular(GOOGLE, 'open_create_form', 'd2')
await formular(GOOGLE, 'create_success', 'd2')
await evenimentApp(GOOGLE, 'now()', 'open_create_form', 'recoltari', '{}')
await formular(DEMO, 'open_create_form', 'd3')
egal(
  await ca(ADMIN, `select * from public.lansare_formulare(${PERIOADA})`),
  [{ formular: 'recoltare', ecran: 'telefon', deschise: 2, salvate: 1, nesalvate: 1, opriri: { kg: 1 } }],
  'formulare, conturi reale: un abandon la „kg”; evenimentele vechi fără id nu se numără',
)
egal((await ca(ADMIN, `select deschise from public.lansare_formulare(${PERIOADA}, true)`))[0]?.deschise, 1, 'formulare, demo')

const erori = await ca(ADMIN, `select * from public.lansare_erori(${PERIOADA})`)
const x = erori.find((r) => r.amprenta === 'x')
egal({ ori: x.ori, utilizatori: x.utilizatori, pagini: x.pagini }, { ori: 2, utilizatori: 1, pagini: ['/a'] }, 'eroarea grupată: 2 sesiuni, 1 utilizator')
egal((await ca(ADMIN, 'select telefon, mesaj, stare from public.lansare_feedback()'))[0], { telefon: '0700', mesaj: 'greu', stare: 'raspuns' }, 'feedbackul în admin')

// ─── 10. Curățarea ───────────────────────────────────────────────────────────────────────────────
await db.query("update public.evenimente_vizitatori set created_at = now() - interval '13 months' where vizitator_id = $1", [id(901)])
await db.query("update public.erori_client set created_at = now() - interval '91 days' where sesiune = 's2'")
const numar = async () => rand('select (select count(*) from public.evenimente_vizitatori)::int as v, (select count(*) from public.erori_client)::int as e, (select count(*) from public.analytics_events)::int as a')
const inainte = await numar()
egal((await serviciu('select public.curata_masurarea() as r'))[0].r, { erori: 1, vizite: 1 }, 'curățarea șterge doar ce e prea vechi')
egal(await numar(), { v: inainte.v - 1, e: inainte.e - 1, a: inainte.a }, '… și nu atinge analytics_events')

// ─── 11. Plafoanele pe oră ───────────────────────────────────────────────────────────────────────
await db.query("insert into public.evenimente_vizitatori (vizitator_id, eveniment) select gen_random_uuid(), 'vizita' from generate_series(1, 3000)")
ok(!(await eveniment(id(950), 'vizita')), 'peste 3000 de vizite într-o oră: nu se mai scrie')
await db.query("insert into public.erori_client (amprenta, sesiune, sursa, mesaj) select 'p', 'p' || g, 'ecran', 'm' from generate_series(1, 300) g")
ok(!(await eroare({ amprenta: 'z', sesiune: 'nou', sursa: 'ecran' })), 'peste 300 de erori într-o oră: nu se mai scrie')

// ─── 12. Ștergerea fermei și a contului ──────────────────────────────────────────────────────────
// Ca ruta GDPR: întâi datele fermei, apoi ferma, apoi utilizatorul.
await db.query('delete from public.recoltari where tenant_id = $1', [await ferma(GOOGLE)])
await db.query('delete from public.tenants where owner_user_id = $1', [GOOGLE])
egal((await rand('select tenant_id from public.feedback_utilizatori where user_id = $1', [GOOGLE])).tenant_id, null, 'ștergerea fermei nu se blochează de tabelele noi')
await db.query('delete from auth.users where id = $1', [GOOGLE])
egal((await rand('select count(*)::int as n from public.feedback_utilizatori')).n, 0, 'ștergerea contului ia și feedbackul')
await db.query('delete from auth.users where id = $1', [UTM])
egal(
  await rand('select (select count(*) from public.surse_inscriere)::int as surse, (select count(*) from public.erori_client where user_id is not null)::int as erori'),
  { surse: 0, erori: 0 },
  'ștergerea contului ia sursa și desprinde erorile de utilizator (și fără să ștergi întâi ferma)',
)

console.log(`\nToate cele ${verificari} verificări au trecut.`)
