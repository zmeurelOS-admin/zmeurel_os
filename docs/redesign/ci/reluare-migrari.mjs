/**
 * Reia toate migrările din repo de la zero, pe un Postgres în memorie (PGlite), și probează reparațiile din
 * promptul 52, §3. Nu atinge nicio bază reală. Durează câteva secunde.
 *
 * PGlite nu e dependență a proiectului. Se instalează într-un folder temporar și se dă calea lui:
 *   npm --prefix <folder> install --ignore-scripts @electric-sql/pglite@0.3
 *   PGLITE_DIR=<folder> node docs/redesign/ci/reluare-migrari.mjs
 *   ... --politici <fisier.json>   scrie și politicile rezultate, pentru comparația cu producția
 *
 * Schemele `auth` și `storage` de aici sunt o imitație minimă, nu serviciile Supabase.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RADACINA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const require = createRequire(join(process.env.PGLITE_DIR ?? RADACINA, 'package.json'))
const { PGlite } = require('@electric-sql/pglite')
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto')
const { uuid_ossp } = require('@electric-sql/pglite/contrib/uuid_ossp')

const DIR = 'supabase/migrations'
const ALINIERE = '20261212090000_aliniere_baza_goala.sql'
const FERMA = '99485d6b-f186-49db-a379-bb9a12d34968'
/** Ultimul commit de dinaintea gărzilor: de aici vin variantele vechi ale corecturilor de date. */
const INAINTE_DE_GARZI = process.env.COMMIT_VECHI ?? 'db4209a'
const FISIERE = readdirSync(join(RADACINA, DIR)).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()
const citeste = (f) => readFileSync(join(RADACINA, DIR, f), 'utf8')

const SCHEMA_SUPABASE = `
create role anon; create role authenticated; create role service_role bypassrls; create role supabase_admin;
create role authenticator; create role supabase_auth_admin; create role supabase_storage_admin; create role dashboard_user;
create schema auth; create schema storage; create schema extensions; create schema graphql_public; create schema realtime;
create extension if not exists pgcrypto with schema extensions; create extension if not exists "uuid-ossp" with schema extensions;
set search_path = "$user", public, extensions;
create table auth.users(id uuid primary key default gen_random_uuid(), email text, created_at timestamptz default now(), updated_at timestamptz, last_sign_in_at timestamptz, raw_user_meta_data jsonb, raw_app_meta_data jsonb, email_confirmed_at timestamptz, phone text, aud text, role text, instance_id uuid, encrypted_password text, is_anonymous boolean default false);
create table auth.identities(id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, provider text, identity_data jsonb);
create table auth.sessions(id uuid primary key, user_id uuid references auth.users(id) on delete cascade);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '')::text $$;
create function auth.email() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.email', true), '')::text $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb,'{}') $$;
create table storage.buckets(id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[], owner uuid, created_at timestamptz default now(), updated_at timestamptz default now(), avif_autodetection boolean default false, type text);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner uuid, owner_id text, metadata jsonb, created_at timestamptz default now(), updated_at timestamptz default now(), path_tokens text[], version text);
alter table storage.objects enable row level security; alter table storage.buckets enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
create function storage.filename(name text) returns text language sql immutable as $$ select split_part(name,'/',-1) $$;
create function storage.extension(name text) returns text language sql immutable as $$ select split_part(name,'.',-1) $$;
create publication supabase_realtime;
grant usage on schema auth, public, storage, extensions to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`

async function bazaGoala() {
  const db = new PGlite({ extensions: { pgcrypto, uuid_ossp } })
  await db.exec(SCHEMA_SUPABASE)
  return db
}

/** Rulează un fișier de migrare; întoarce `null` sau mesajul erorii. */
async function ruleaza(db, sql) {
  await db.exec('reset role; set search_path = "$user", public, extensions;')
  try {
    await db.exec(sql)
    return null
  } catch (eroare) {
    try {
      await db.exec('rollback')
    } catch {
      // nu era nicio tranzacție deschisă
    }
    return `${eroare.code} ${eroare.message}`
  }
}

/** Tot ce ar putea schimba fișierul de aliniere. */
async function amprenta(db) {
  // Același `search_path` la fiecare citire: altfel textul politicilor diferă doar prin scriere.
  await db.exec("reset role; set search_path = ''")
  const { rows } = await db.query(`
    select 'politica ' || schemaname || '.' || tablename || ' ' || policyname || ' ' || cmd || ' ' || roles::text || ' ' || coalesce(qual, '') || ' ' || coalesce(with_check, '') as r
      from pg_policies
    union all select 'index ' || indexdef from pg_indexes where schemaname in ('public', 'storage')
    union all select 'functie ' || n.nspname || '.' || p.proname || ' ' || md5(p.prosrc)
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
    order by 1`)
  return rows.map((rand) => rand.r)
}

let verificari = 0
const ok = (conditie, ce) => {
  assert.ok(conditie, ce)
  verificari += 1
  console.log(`ok  ${ce}`)
}

// ─── 1. Toate migrările, de la zero ──────────────────────────────────────────────────────────────
const db = await bazaGoala()
const picate = []
for (const f of FISIERE) {
  const eroare = await ruleaza(db, citeste(f))
  if (eroare) picate.push(`${f}: ${eroare.slice(0, 300)}`)
}
if (picate.length) {
  console.log(picate.join('\n'))
  console.log(`\nPică ${picate.length} din ${FISIERE.length} migrări.`)
  process.exit(1)
}
ok(true, `toate cele ${FISIERE.length} migrări trec pe o bază goală`)

const argPolitici = process.argv.indexOf('--politici')
if (argPolitici > -1) {
  await db.exec("reset role; set search_path = ''")
  const politici = (await db.query(`select schemaname schema, tablename tabel, policyname politica, permissive, roles::text roluri, cmd, qual, with_check
    from pg_policies where schemaname in ('public', 'storage') order by 1, 2, 3`)).rows
  const rls = (await db.query(`select n.nspname schema, c.relname tabel, c.relrowsecurity activ from pg_class c
    join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' order by 1, 2`)).rows
  writeFileSync(process.argv[argPolitici + 1], JSON.stringify({ politici, rls }, null, 1))
  console.log(`    ${politici.length} politici scrise în ${process.argv[argPolitici + 1]}`)
}

// ─── 2. Alinierea nu schimbă nimic când funcția există ───────────────────────────────────────────
let inainte = await amprenta(db)
assert.equal(await ruleaza(db, citeste(ALINIERE)), null)
assert.deepStrictEqual(await amprenta(db), inainte)
ok(true, 'cu funcția existentă (ca în producție), alinierea nu schimbă nimic')

// ─── 3. Alinierea nu schimbă nimic când există o fermă, chiar fără funcție ───────────────────────
const cuFerma = await bazaGoala()
for (const f of FISIERE.filter((nume) => nume < ALINIERE)) await ruleaza(cuFerma, citeste(f))
await cuFerma.exec(`insert into auth.users(email) values ('proba@example.test')`)
const ferme = (await cuFerma.query('select count(*)::int n from public.tenants')).rows[0].n
const functie = (await cuFerma.query(`select to_regprocedure('public.update_updated_at_column()') is null as lipsa`)).rows[0].lipsa
ok(ferme > 0 && functie, 'baza de probă are o fermă și nu are funcția')
inainte = await amprenta(cuFerma)
assert.equal(await ruleaza(cuFerma, citeste(ALINIERE)), null)
assert.deepStrictEqual(await amprenta(cuFerma), inainte)
ok(true, 'cu o fermă în bază, alinierea nu schimbă nimic')

// ─── 4. Corecturile de date: cu ferma prezentă, același efect înainte și după gardă ──────────────
const CORECTURI = [
  '20260622103413', '20260622103741', '20260622103806', '20260622104101', '20260622161529', '20260622173229',
  '20260624195129', '20260624195237', '20260624195349', '20260624195452',
  '20260711110000', '20260711110001', '20260711110002',
]
const eCorectura = (f) => CORECTURI.some((prefix) => f.startsWith(prefix))
const vechi = (f) => execFileSync('git', ['show', `${INAINTE_DE_GARZI}:${DIR}/${f}`], { cwd: RADACINA, encoding: 'utf8' })
const TABELE = ['vanzari', 'comenzi', 'miscari_stoc', 'recoltari', 'parcele', 'ajustari_stoc']

async function cuFermaZmeurel(sursa) {
  const baza = await bazaGoala()
  const rezultate = []
  let ferma = false
  for (const f of FISIERE) {
    if (f.slice(0, 14) > CORECTURI.at(-1)) break
    if (!eCorectura(f)) {
      await ruleaza(baza, citeste(f))
      continue
    }
    if (!ferma) {
      // Ferma, două parcele la care trimit mișcările, o comandă de test ștearsă după nume și stoc.
      const pregatire = await ruleaza(baza, `
        insert into public.tenants (id, nume_ferma) values ('${FERMA}', 'Probă');
        insert into public.parcele (id, tenant_id, id_parcela, nume_parcela, suprafata_m2, an_plantare) values
          ('5e5a6ed8-bbfb-4783-af87-bdf8f182dcc8', '${FERMA}', 'P1', 'Proba 1', 100, 2020),
          ('25ee4a8a-f106-433b-9593-5940dc99cb87', '${FERMA}', 'P2', 'Proba 2', 100, 2020);
        insert into public.comenzi (tenant_id, client_nume_manual, cantitate_kg, pret_per_kg, total, status, data_comanda, data_livrare)
          values ('${FERMA}', 'Andrei Popa', 1, 1, 1, 'noua', '2026-06-20', '2026-06-20');
        -- Stoc de pornire, ca vânzările din corecturi să aibă din ce scădea.
        insert into public.miscari_stoc (tenant_id, locatie_id, produs, calitate, depozit, tip_miscare, cantitate_kg, data, tip, cantitate_cal1, cantitate_cal2)
          values ('${FERMA}', '5e5a6ed8-bbfb-4783-af87-bdf8f182dcc8', 'Zmeură', 'cal1', 'fresh', 'recoltare', 100, '2026-06-01', 'recoltare', 100, 0);
      `)
      assert.equal(pregatire, null, `pregătirea fermei de probă: ${pregatire}`)
      ferma = true
    }
    const eroare = await ruleaza(baza, sursa(f))
    rezultate.push(`${f.slice(0, 14)} ${eroare ?? 'trece'}`)
  }
  const date = {}
  for (const tabel of TABELE) {
    const { rows } = await baza.query(`select (to_jsonb(t) - 'id' - 'created_at' - 'updated_at' - 'linked_vanzare_id' - 'referinta_id' - 'data_origin' - 'client_sync_id')::text r
      from public.${tabel} t order by 1`)
    date[tabel] = rows.map((rand) => rand.r)
  }
  return { rezultate, date }
}

const inainteDeGarzi = await cuFermaZmeurel(vechi)
const dupaGarzi = await cuFermaZmeurel(citeste)
console.log('    ' + dupaGarzi.rezultate.map((r) => r.slice(0, 110)).join('\n    '))
console.log('    rânduri: ' + TABELE.map((t) => `${t} ${dupaGarzi.date[t].length}`).join(', '))
assert.deepStrictEqual(dupaGarzi.rezultate, inainteDeGarzi.rezultate)
ok(true, `cele ${CORECTURI.length} corecturi au același rezultat (trece sau aceeași eroare)`)
assert.deepStrictEqual(dupaGarzi.date, inainteDeGarzi.date)
ok(true, 'și aceleași rânduri în tabelele atinse')

console.log(`\n${verificari} verificări trecute`)
process.exit(0)
