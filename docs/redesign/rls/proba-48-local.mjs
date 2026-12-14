/**
 * Proba locală a migrărilor din promptul 48, pe un Postgres 17 în memorie (PGlite). Nu atinge nicio bază reală.
 *
 * PGlite nu e dependență a proiectului. Se instalează într-un folder temporar și se dă calea lui:
 *   npm --prefix <folder> install --ignore-scripts @electric-sql/pglite@0.3
 *   PGLITE_DIR=<folder> node docs/redesign/rls/proba-48-local.mjs
 *
 * Verifică: amprentele politicilor de azi, migrările rulate de două ori, cine ce vede, garda la o politică schimbată,
 * anulările. Scrie `src/test/fixtures/drum-minim-48.json` (ce întorc tabelul și funcțiile), folosit de testele unitare.
 * Schema de aici e un schelet cu doar coloanele atinse; funcțiile de sesiune sunt copiate din producție (14.12.2026).
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RADACINA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const require = createRequire(join(process.env.PGLITE_DIR ?? RADACINA, 'package.json'))
const { PGlite } = require('@electric-sql/pglite')

const citeste = (cale) => readFileSync(join(RADACINA, cale), 'utf8').replace(/\r\n/g, '\n')
const MIGRARI = [
  'supabase/migrations/20261217100000_operator_drum_minim_rest.sql',
  'supabase/migrations/20261217110000_operator_citire_recoltari_tratamente_produse.sql',
  'supabase/migrations/20261217120000_operator_citire_setari_stoc.sql',
]
const ANULARI = ['proprietar', 'module', 'functii'].map((nume) => `docs/redesign/rls/anulare-48-${nume}.sql`)

/** Tabel → politica de citire de azi. */
const POLITICI = {
  recoltari: 'recoltari_select',
  aplicari_tratament: 'aplicari_tratament_select',
  aplicari_tratament_produse: 'aplicari_tratament_produse_select',
  produse: 'produse_select_tenant',
  tenant_settings: 'tenant_settings_select',
  ajustari_stoc: 'ajustari_stoc_select',
  miscari_stoc: 'miscari_stoc_select',
  stock_reservations: 'stock_reservations_select',
}

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const T1 = id(1)
const T2 = id(2)
const acces = (lista) => (lista === null ? null : lista.map(([module, level]) => ({ module, level })))
const UTILIZATORI = {
  proprietar: { uid: id(100), ferma: T1 },
  'proprietar B': { uid: id(101), ferma: T2 },
  'operator A': { uid: id(102), acces: [['comenzi', 'write'], ['tratamente', 'write'], ['recoltari', 'read']] },
  'operator Recoltări': { uid: id(103), acces: [['recoltari', 'write']] },
  'operator Tratamente': { uid: id(104), acces: [['tratamente', 'write']] },
  'operator Produse': { uid: id(105), acces: [['produse', 'write']] },
  'operator Culegători': { uid: id(106), acces: [['culegatori', 'write']] },
  'operator Parcele': { uid: id(107), acces: [['parcele', 'read']] },
  'operator Comenzi': { uid: id(108), acces: [['comenzi', 'write']] },
  'operator Clienți': { uid: id(109), acces: [['clienti', 'write']] },
  'operator Comenzi citire': { uid: id(110), acces: [['comenzi', 'read']] },
  'operator vechi': { uid: id(111), acces: null },
  'operator Lucrări': { uid: id(112), acces: [['activitati', 'write']] },
}

const db = new PGlite()

const SCHEMA = `
create role anon; create role authenticated; create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('proba.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role;

create table public.tenants (id uuid primary key, owner_user_id uuid, created_at timestamptz default now());
create table public.farm_members (user_id uuid, tenant_id uuid, role text, is_active boolean, modules_access jsonb, created_at timestamptz default now());
create table public.recoltari (id uuid primary key default gen_random_uuid(), tenant_id uuid, data date, culegator_id uuid, parcela_id uuid,
  kg_cal1 numeric not null default 0, kg_cal2 numeric not null default 0, valoare_munca_lei numeric default 0, observatii text,
  created_at timestamptz default now());
create table public.produse_fitosanitare (id uuid primary key, tenant_id uuid, nume_comercial text not null, tip text, phi_zile integer,
  substanta_activa text, frac_irac text);
create table public.aplicari_tratament (id uuid primary key, tenant_id uuid, parcela_id uuid, produs_id uuid, produs_nume_manual text,
  data_planificata date, data_aplicata timestamptz, doza_l_per_ha numeric, status text not null, observatii text, operator text,
  meteo_snapshot jsonb, metoda_aplicare text, tip_interventie text, lot_id uuid, created_at timestamptz not null);
create table public.aplicari_tratament_produse (id uuid primary key default gen_random_uuid(), tenant_id uuid, aplicare_id uuid,
  ordine integer, produs_nume_snapshot text not null, tip_snapshot text, phi_zile_snapshot integer, cantitate_totala numeric);
create table public.tenant_settings (tenant_id uuid primary key, latitudine_default double precision, longitudine_default double precision,
  pret_standard_inceput_lei_kg numeric, pret_standard_varf_lei_kg numeric, pret_standard_mediu_lei_kg numeric, pret_standard_perioada text,
  pret_prag_minim_lei_kg numeric, pret_prag_maxim_lei_kg numeric, prag_capcane jsonb, analize_public_implicit jsonb);
create table public.produse (id uuid primary key default gen_random_uuid(), tenant_id uuid, nume text, status text, pret_unitar numeric,
  created_at timestamptz default now());
create table public.ajustari_stoc (id uuid primary key default gen_random_uuid(), tenant_id uuid);
create table public.miscari_stoc (id uuid primary key default gen_random_uuid(), tenant_id uuid);
create table public.stock_reservations (id uuid primary key default gen_random_uuid(), tenant_id uuid);

create function public.current_tenant_id() returns uuid language sql stable security definer set search_path to 'public' as $f$
  select coalesce(
    (select fm.tenant_id from public.farm_members fm where fm.user_id = auth.uid() and fm.is_active = true and fm.role = 'operator' order by fm.created_at asc limit 1),
    (select t.id from public.tenants t where t.owner_user_id = auth.uid() order by t.created_at asc limit 1))
$f$;
create function public.is_tenant_owner(p_tenant uuid) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select exists (select 1 from public.tenants t where t.id = p_tenant and t.owner_user_id = auth.uid())
$f$;
create function public.operator_can_read(p_module text) returns boolean language plpgsql stable security definer set search_path to 'public' as $f$
declare v_tenant_id uuid; v_access jsonb;
begin
  if auth.uid() is null then return false; end if;
  select public.current_tenant_id() into v_tenant_id;
  if v_tenant_id is null then return false; end if;
  if public.is_tenant_owner(v_tenant_id) then return true; end if;
  select fm.modules_access into v_access from public.farm_members fm
  where fm.user_id = auth.uid() and fm.tenant_id = v_tenant_id and fm.is_active = true and fm.role = 'operator' order by fm.created_at asc limit 1;
  if not found or v_access is null or jsonb_typeof(v_access) <> 'array' then return false; end if;
  if exists (select 1 from jsonb_array_elements(v_access) as item(value) where item.value ->> 'module' = p_module and item.value ->> 'level' in ('read', 'write')) then return true; end if;
  if p_module = 'tratamente'
    and not exists (select 1 from jsonb_array_elements(v_access) as item(value) where item.value ->> 'module' = 'tratamente')
    and exists (select 1 from jsonb_array_elements(v_access) as item(value) where item.value ->> 'module' = 'activitati' and item.value ->> 'level' in ('read', 'write'))
  then return true; end if;
  return false;
end;
$f$;
create function public.operator_can_write(p_module text) returns boolean language plpgsql stable security definer set search_path to 'public' as $f$
declare v_tenant_id uuid; v_modules_access jsonb; v_has_valid_access boolean := false; v_has_write_access boolean := false;
begin
  if auth.uid() is null then return false; end if;
  if p_module not in ('comenzi','livrari','recoltari','clienti','tratamente','culegatori','produse','activitati','parcele') then return false; end if;
  select public.current_tenant_id() into v_tenant_id;
  if v_tenant_id is null then return false; end if;
  if public.is_tenant_owner(v_tenant_id) then return true; end if;
  select fm.modules_access into v_modules_access from public.farm_members fm
  where fm.user_id = auth.uid() and fm.tenant_id = v_tenant_id and fm.is_active = true and fm.role = 'operator' order by fm.created_at asc limit 1;
  if not found then return false; end if;
  if jsonb_typeof(v_modules_access) <> 'array' then return p_module in ('comenzi', 'livrari'); end if;
  select exists (select 1 from jsonb_array_elements(v_modules_access) as a(value) where a.value ->> 'module' in ('comenzi','livrari','recoltari','clienti','tratamente','culegatori','produse','activitati','parcele') and a.value ->> 'level' in ('read', 'write')) into v_has_valid_access;
  select exists (select 1 from jsonb_array_elements(v_modules_access) as a(value) where a.value ->> 'module' = p_module and a.value ->> 'level' = 'write') into v_has_write_access;
  if v_has_write_access then return true; end if;
  if not v_has_valid_access and p_module in ('comenzi', 'livrari') then return true; end if;
  return false;
end;
$f$;
`

await db.exec(SCHEMA)
for (const [tabel, politica] of Object.entries(POLITICI)) {
  await db.exec(`
    alter table public.${tabel} enable row level security;
    grant select, insert, update, delete on public.${tabel} to authenticated;
    create policy ${politica} on public.${tabel} for select to authenticated using (tenant_id = (select public.current_tenant_id()));`)
}

// În producție catalogul are politicile lui; aici ajunge dreptul de citire.
await db.exec('grant select on public.produse_fitosanitare to authenticated;')

// ─── Datele ──────────────────────────────────────────────────────────────────────────────────────
for (const [ferma, proprietar] of [[T1, UTILIZATORI.proprietar.uid], [T2, UTILIZATORI['proprietar B'].uid]]) {
  await db.query('insert into public.tenants (id, owner_user_id) values ($1, $2)', [ferma, proprietar])
}
for (const [nume, u] of Object.entries(UTILIZATORI)) {
  if (nume.startsWith('proprietar')) continue
  await db.query('insert into public.farm_members (user_id, tenant_id, role, is_active, modules_access) values ($1, $2, $3, true, $4)', [
    u.uid, T1, 'operator', u.acces === null ? null : JSON.stringify(acces(u.acces)),
  ])
}

const [P1, P2, C1, C2] = [id(201), id(202), id(301), id(302)]
for (const [ferma, zi, culegator, parcela, c1, c2, moment] of [
  [T1, '2026-09-01', C1, P1, 12, 1.5, '2026-09-01T08:00:00Z'],
  [T1, '2026-09-01', C2, P1, 8, 0, '2026-09-01T09:00:00Z'],
  [T1, '2026-09-01', C1, P2, 4, 0, '2026-09-01T10:00:00Z'],
  [T1, '2026-09-03', C1, P1, 6, 0.5, '2026-09-03T07:00:00Z'],
  [T1, '2025-07-12', C2, P1, 3, 0, '2025-07-12T07:00:00Z'],
  [T1, '2026-09-02', C1, null, 2, 0, '2026-09-02T07:00:00Z'],
  [T2, '2026-09-01', null, null, 99, 0, '2026-09-01T07:00:00Z'],
]) {
  await db.query('insert into public.recoltari (tenant_id, data, culegator_id, parcela_id, kg_cal1, kg_cal2, valoare_munca_lei, created_at) values ($1,$2,$3,$4,$5,$6,30,$7)', [ferma, zi, culegator, parcela, c1, c2, moment])
}

await db.query("insert into public.produse_fitosanitare (id, tenant_id, nume_comercial, tip, phi_zile) values ($1, null, 'Global cu pauză', 'fungicid', 7)", [id(401)])
/** [n, ferma, parcela, status, aplicată, planificată, metodă, produsul din antet, manual, rândurile de produse] */
const APLICARI = [
  [1, T1, P1, 'aplicata', '2026-09-02T22:30:00Z', null, 'foliar', null, 'Mai multe', [[1, 'Fără pauză', 'foliar', 0, 100], [2, 'Cu pauză 5', 'insecticid', 5, 50], [3, 'Cu pauză 14', 'fungicid', 14, 20]]],
  [2, T1, P1, 'aplicata', '2026-08-20T09:00:00Z', null, 'fertirigare', null, 'Îngrășământ', [[1, 'Îngrășământ', 'ingrasamant', null, 500]]],
  [3, T1, P2, 'aplicata', '2026-09-01T09:00:00Z', null, null, id(401), null, []],
  [4, T1, P2, 'aplicata', '2026-09-01T09:00:00Z', null, 'granulat_sol', null, 'Gunoi', []],
  [5, T1, P1, 'planificata', null, '2026-09-20', 'foliar', null, 'Planificat', [[1, 'Planificat', 'fungicid', 3, null]]],
  [6, T1, P1, 'anulata', null, '2026-09-05', 'foliar', null, 'Anulat', [[1, 'Anulat', 'fungicid', 30, null]]],
  [7, T1, P1, 'omisa', null, '2026-09-05', 'foliar', null, 'Omis', []],
  [8, T1, P1, 'reprogramata', null, '2026-09-05', 'foliar', null, 'Reprogramat', []],
  [9, T1, P1, 'ciorna', null, null, 'foliar', null, 'Ciornă', []],
  [10, T2, null, 'aplicata', '2026-09-01T09:00:00Z', null, 'foliar', null, 'Altă fermă', [[1, 'Altă fermă', 'fungicid', 9, 1]]],
]
for (const [n, ferma, parcela, status, aplicata, planificata, metoda, produsId, manual, produse] of APLICARI) {
  await db.query(
    "insert into public.aplicari_tratament (id, tenant_id, parcela_id, produs_id, produs_nume_manual, data_planificata, data_aplicata, doza_l_per_ha, status, observatii, operator, metoda_aplicare, created_at) values ($1,$2,$3,$4,$5,$6,$7,3,$8,'notă','Ion',$9,$10)",
    [id(500 + n), ferma, parcela ?? P1, produsId, manual, planificata, aplicata, status, metoda, `2026-09-${String(n).padStart(2, '0')}T12:00:00Z`],
  )
  for (const [ordine, nume, tip, phi, cantitate] of produse) {
    await db.query('insert into public.aplicari_tratament_produse (tenant_id, aplicare_id, ordine, produs_nume_snapshot, tip_snapshot, phi_zile_snapshot, cantitate_totala) values ($1,$2,$3,$4,$5,$6,$7)', [ferma, id(500 + n), ordine, nume, tip, phi, cantitate])
  }
}
await db.query(
  "insert into public.tenant_settings values ($1, 47.2, 26.6, 31, 22, 27, 'mediu', 10, 80, '{\"drosophila\":{\"prag\":2}}', '{\"tratamente\":false}'), ($2, null, null, 99, 99, 99, 'varf', null, null, null, null)",
  [T1, T2],
)
for (const ferma of [T1, T2]) {
  await db.query("insert into public.produse (tenant_id, nume, status, pret_unitar) values ($1, 'Zmeură proaspătă', 'activ', 45)", [ferma])
  for (const tabel of ['ajustari_stoc', 'miscari_stoc', 'stock_reservations']) await db.query(`insert into public.${tabel} (tenant_id) values ($1)`, [ferma])
}

// ─── Ajutoare ────────────────────────────────────────────────────────────────────────────────────
async function ca(nume, sql, parametri = [], rol = 'authenticated') {
  await db.query("select set_config('proba.uid', $1, false)", [nume ? UTILIZATORI[nume].uid : ''])
  await db.exec(`set role ${rol}`)
  try {
    return (await db.query(sql, parametri)).rows
  } finally {
    await db.exec('reset role')
  }
}
const amprente = async () => {
  await db.exec('begin')
  await db.exec("set local search_path = ''")
  const { rows } = await db.query("select tablename, md5(concat_ws('|', cmd, roles::text, permissive, coalesce(qual,'-'), coalesce(with_check,'-'))) a from pg_policies where schemaname = 'public' and cmd = 'SELECT'")
  await db.exec('rollback')
  return Object.fromEntries(rows.map((r) => [r.tablename, r.a]))
}
const AZI = await amprente()
for (const tabel of Object.keys(POLITICI)) assert.equal(AZI[tabel], '4a038d3458ca540971c6c90756e1ad60', `amprenta de azi: ${tabel}`)

const vede = async () => {
  const tot = {}
  for (const nume of Object.keys(UTILIZATORI)) {
    tot[nume] = {}
    for (const tabel of Object.keys(POLITICI)) tot[nume][tabel] = (await ca(nume, `select count(*)::int n from public.${tabel}`))[0].n
  }
  return tot
}
const inainte = await vede()

// ─── Migrările, de două ori ──────────────────────────────────────────────────────────────────────
for (let rulare = 0; rulare < 2; rulare++) for (const fisier of MIGRARI) await db.exec(citeste(fisier))
console.log('migrările trec de două ori')

const dupa = await vede()
/** Cine vede rândurile fermei lui, întregi, după migrări. */
const CITESC = {
  recoltari: ['operator A', 'operator Recoltări', 'operator Culegători'],
  aplicari_tratament: ['operator A', 'operator Tratamente', 'operator Lucrări'],
  aplicari_tratament_produse: ['operator A', 'operator Tratamente', 'operator Lucrări'],
  produse: ['operator Produse'],
  tenant_settings: [],
  ajustari_stoc: [],
  miscari_stoc: [],
  stock_reservations: [],
}
for (const [nume, tabele] of Object.entries(dupa)) {
  for (const [tabel, n] of Object.entries(tabele)) {
    const asteptat = nume.startsWith('proprietar') || CITESC[tabel].includes(nume) ? inainte[nume][tabel] : 0
    assert.equal(n, asteptat, `${tabel} · ${nume}`)
    assert.ok(inainte[nume][tabel] > 0, `${tabel} · ${nume}: fără rânduri înainte`)
  }
}
console.log('citirea tabelelor: ca în plan')

const functie = (nume, f) => ca(nume, `select * from public.${f}()`)
for (const f of ['recoltari_pentru_module', 'aplicari_pentru_module', 'setari_pentru_module', 'produse_pentru_comenzi']) {
  await assert.rejects(ca(null, `select * from public.${f}()`, [], 'anon'), /permission denied/, `${f}: anon`)
}

const rezumat = {}
for (const nume of Object.keys(UTILIZATORI)) {
  const [r, a, s, p] = await Promise.resolve([
    await functie(nume, 'recoltari_pentru_module'),
    await functie(nume, 'aplicari_pentru_module'),
    await functie(nume, 'setari_pentru_module'),
    await functie(nume, 'produse_pentru_comenzi'),
  ])
  rezumat[nume] = {
    recoltari: `${r.length} ${r.length ? (r[0].kg_cal1 === null ? 'fără kg' : 'cu kg') : ''}`.trim(),
    aplicari: a.length,
    setari: s.length ? ['are_loc', 'pret_standard_perioada', 'pret_standard_activ_lei_kg', 'pret_prag_minim_lei_kg', 'prag_capcane', 'analize_public_implicit'].filter((k) => s[0][k] !== null).join(',') : '-',
    produse: p.length,
  }
}
console.table(rezumat)
assert.equal(rezumat['proprietar B'].recoltari, '1 cu kg', 'proprietarul B vede doar ferma lui')
assert.equal(rezumat['operator Tratamente'].recoltari, '5 fără kg')
assert.equal(rezumat['operator Parcele'].recoltari, '5 cu kg')
assert.equal(rezumat['operator Comenzi'].recoltari, '0')
assert.equal(rezumat['operator vechi'].recoltari, '0')
assert.equal(rezumat['operator Recoltări'].aplicari, 2, 'Recoltări: doar aplicările făcute, cu pauză')
assert.equal(rezumat['operator Parcele'].aplicari, 5, 'Parcele: aplicate și planificate')
assert.equal(rezumat['operator Comenzi'].aplicari, 0)
assert.equal(rezumat['operator Comenzi'].setari, 'are_loc,pret_standard_perioada,pret_standard_activ_lei_kg,pret_prag_minim_lei_kg')
assert.equal(rezumat['operator Clienți'].setari, rezumat['operator Comenzi'].setari)
assert.equal(rezumat['operator vechi'].setari, rezumat['operator Comenzi'].setari)
assert.equal(rezumat['operator Comenzi citire'].setari, 'are_loc')
assert.equal(rezumat['operator Tratamente'].setari, 'are_loc,prag_capcane,analize_public_implicit')
for (const nume of ['operator Comenzi', 'operator Comenzi citire', 'operator vechi', 'operator Produse']) assert.equal(rezumat[nume].produse, 1, nume)
for (const nume of ['operator Recoltări', 'operator Parcele', 'operator Clienți']) assert.equal(rezumat[nume].produse, 0, nume)

// ─── Ce citesc testele unitare ───────────────────────────────────────────────────────────────────
const tabelAplicari = await ca('proprietar', `
  select a.id, a.parcela_id, a.status, to_char(a.data_planificata, 'YYYY-MM-DD') data_planificata, a.data_aplicata, a.metoda_aplicare,
         a.tip_interventie, a.lot_id, a.created_at, a.produs_id, a.produs_nume_manual,
         (select jsonb_build_object('id', f.id, 'nume_comercial', f.nume_comercial, 'tip', f.tip, 'phi_zile', f.phi_zile, 'substanta_activa', f.substanta_activa, 'frac_irac', f.frac_irac)
            from public.produse_fitosanitare f where f.id = a.produs_id) produs,
         coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'ordine', x.ordine, 'produs_nume_snapshot', x.produs_nume_snapshot, 'tip_snapshot', x.tip_snapshot, 'phi_zile_snapshot', x.phi_zile_snapshot, 'cantitate_totala', x.cantitate_totala) order by x.ordine)
            from public.aplicari_tratament_produse x where x.aplicare_id = a.id), '[]'::jsonb) produse
  from public.aplicari_tratament a order by a.created_at desc`)
const scurtAplicari = async (nume) =>
  ca(nume, `select id, parcela_id, status, to_char(data_planificata, 'YYYY-MM-DD') data_planificata, data_aplicata, metoda_aplicare, tip_interventie, lot_id, created_at, produse from public.aplicari_pentru_module()`)
const scurtRecoltari = async (nume) =>
  ca(nume, `select to_char(data, 'YYYY-MM-DD') data, parcela_id, kg_cal1::float8, kg_cal2::float8, nr_culegatori, created_at from public.recoltari_pentru_module()`)
const tabelRecoltari = await ca('proprietar', `select id, to_char(data, 'YYYY-MM-DD') data, parcela_id, culegator_id, kg_cal1::float8, kg_cal2::float8, created_at from public.recoltari order by data desc`)

const PRETURI = []
const VALORI = [null, 0, 12.5]
for (const perioada of [null, 'inceput', 'varf', 'mediu']) {
  for (const inceput of VALORI) for (const varf of VALORI) for (const mediu of VALORI) {
    const rand = { pret_standard_perioada: perioada, pret_standard_inceput_lei_kg: inceput, pret_standard_varf_lei_kg: varf === null ? null : varf && varf + 1, pret_standard_mediu_lei_kg: mediu === null ? null : mediu && mediu + 2 }
    await db.query('update public.tenant_settings set pret_standard_perioada = $2, pret_standard_inceput_lei_kg = $3, pret_standard_varf_lei_kg = $4, pret_standard_mediu_lei_kg = $5 where tenant_id = $1', [T1, perioada, rand.pret_standard_inceput_lei_kg, rand.pret_standard_varf_lei_kg, rand.pret_standard_mediu_lei_kg])
    const [minim] = await ca('operator Comenzi', 'select pret_standard_perioada, pret_standard_activ_lei_kg::float8 from public.setari_pentru_module()')
    PRETURI.push({ rand, minim })
  }
}
mkdirSync(join(RADACINA, 'src/test/fixtures'), { recursive: true })
writeFileSync(
  join(RADACINA, 'src/test/fixtures/drum-minim-48.json'),
  `${JSON.stringify(
    {
      nota: 'Generat de docs/redesign/rls/proba-48-local.mjs. Nu se scrie de mână.',
      md5_functii: createHash('md5').update(citeste(MIGRARI[0])).digest('hex'),
      aplicari: { tabel: tabelAplicari, recoltari: await scurtAplicari('operator Recoltări'), parcele: await scurtAplicari('operator Parcele') },
      recoltari: { tabel: tabelRecoltari, parcele: await scurtRecoltari('operator Parcele'), tratamente: await scurtRecoltari('operator Tratamente') },
      preturi: PRETURI,
    },
    null,
    1,
  )}\n`,
)
console.log(`fixture scrisă (${PRETURI.length} combinații de preț)`)

// ─── Garda: o politică schimbată între timp oprește tot fișierul ─────────────────────────────────
for (const fisier of [ANULARI[0], ANULARI[1]]) await db.exec(citeste(fisier))
for (const [fisier, tabel, politica] of [
  [MIGRARI[1], 'produse', POLITICI.produse],
  [MIGRARI[2], 'miscari_stoc', POLITICI.miscari_stoc],
]) {
  await db.exec(`alter policy ${politica} on public.${tabel} using (tenant_id = (select public.current_tenant_id()) and 1 = 1)`)
  const schimbate = await amprente()
  await assert.rejects(db.exec(citeste(fisier)), /Politici schimbate sau lipsă/)
  await db.exec('rollback')
  assert.deepEqual(await amprente(), schimbate, 'garda nu lasă nimic modificat')
  await db.exec(`alter policy ${politica} on public.${tabel} using (tenant_id = (select public.current_tenant_id()))`)
}
console.log('garda se oprește la o politică schimbată')

// ─── Anulările ───────────────────────────────────────────────────────────────────────────────────
for (const fisier of MIGRARI) await db.exec(citeste(fisier))
for (const fisier of ANULARI) await db.exec(citeste(fisier))
assert.deepEqual(await amprente(), AZI, 'anulările aduc exact politicile de azi')
assert.deepEqual(await vede().then((v) => v['operator Comenzi citire']), inainte['operator Comenzi citire'])
const ramase = await db.query("select proname from pg_proc where proname in ('recoltari_pentru_module','aplicari_pentru_module','setari_pentru_module','produse_pentru_comenzi')")
assert.equal(ramase.rows.length, 0)
console.log('anulările: politicile exact ca azi, funcțiile șterse\nTOTUL TRECE')
