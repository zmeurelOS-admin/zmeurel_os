/**
 * Proba locală a migrării `20261231100000_metrici_garda_service_role.sql` (promptul 52, §2), pe un Postgres în
 * memorie (PGlite). Nu atinge nicio bază reală.
 *
 * PGlite nu e dependență a proiectului. Se instalează într-un folder temporar și se dă calea lui:
 *   npm --prefix <folder> install --ignore-scripts @electric-sql/pglite@0.3
 *   PGLITE_DIR=<folder> node docs/redesign/metrici/proba-52-local.mjs
 *
 * Schema de aici are doar coloanele pe care le citește funcția.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RADACINA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const require = createRequire(join(process.env.PGLITE_DIR ?? RADACINA, 'package.json'))
const { PGlite } = require('@electric-sql/pglite')

const citeste = (cale) => readFileSync(join(RADACINA, cale), 'utf8').replace(/\r\n/g, '\n')
const MIGRARE = citeste('supabase/migrations/20261231100000_metrici_garda_service_role.sql')

const db = new PGlite()
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const SUPERADMIN = id(1)
const OBISNUIT = id(2)
const FERMA = id(11)
const FERMA_EXCLUSA = id(12)

let verificari = 0
const egal = (a, b, ce) => {
  assert.deepStrictEqual(a, b, ce)
  verificari += 1
  console.log(`ok  ${ce}`)
}

await db.exec(`
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('proba.uid', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('proba.rol', true), '')::text $$;
grant usage on schema auth, public to anon, authenticated, service_role;

create table public.profiles (id uuid primary key, is_superadmin boolean not null default false);
create function public.is_superadmin(p uuid) returns boolean language sql stable security definer
  as $$ select coalesce((select is_superadmin from public.profiles where id = p), false) $$;
create table public.tenants (id uuid primary key, exclude_from_analytics boolean not null default false);
create table public.parcele (tenant_id uuid);
create table public.recoltari (tenant_id uuid, data date, kg_cal1 numeric, kg_cal2 numeric);
create table public.vanzari (tenant_id uuid, data date, cantitate_kg numeric, pret_lei_kg numeric);
create table public.vanzari_butasi (tenant_id uuid, data date, cantitate_butasi int, pret_unitar_lei numeric);
create table public.activitati_agricole (tenant_id uuid, data_aplicare date);
create table public.tenant_metrics_daily (
  date date primary key, total_tenants int, total_parcele int, total_recoltari int, total_vanzari int,
  total_kg_cal1 numeric, total_kg_cal2 numeric, total_revenue_lei numeric, updated_at timestamptz
);

-- Funcția veche, ca în producție la gardă: migrarea o înlocuiește.
create function public.refresh_tenant_metrics_daily(p_date date default current_date)
returns public.tenant_metrics_daily language plpgsql security definer set search_path = public as $$
begin raise exception 'FORBIDDEN'; end $$;

insert into public.profiles values ('${SUPERADMIN}', true), ('${OBISNUIT}', false);
insert into public.tenants values ('${FERMA}', false), ('${FERMA_EXCLUSA}', true);
insert into public.parcele values ('${FERMA}'), ('${FERMA}'), ('${FERMA_EXCLUSA}');
insert into public.recoltari values ('${FERMA}', '2026-12-29', 10, 2), ('${FERMA}', '2026-12-28', 100, 0), ('${FERMA_EXCLUSA}', '2026-12-29', 50, 5);
insert into public.vanzari values ('${FERMA}', '2026-12-29', 4, 20);
insert into public.vanzari_butasi values ('${FERMA}', '2026-12-29', 3, 5);
`)

// Funcția de mai sus nu are corpul din producție, deci garda md5 refuză. Așa trebuie.
await assert.rejects(db.exec(MIGRARE), /s-a schimbat între timp/)
await db.exec('rollback')
verificari += 1
console.log('ok  cu alt corp decât cel știut, migrarea nu modifică nimic')

await db.exec('drop function public.refresh_tenant_metrics_daily(date)')
await db.exec(MIGRARE)
await db.exec(MIGRARE)
verificari += 1
console.log('ok  migrarea trece de două ori')

const corp = MIGRARE.split('as $function$')[1].split('$function$;')[0]
const inBaza = (await db.query(`select prosrc from pg_proc where proname = 'refresh_tenant_metrics_daily'`)).rows[0].prosrc
const md5 = (text) => createHash('md5').update(text).digest('hex')
egal(md5(inBaza.replace(/\r/g, '')), md5(corp), 'corpul din bază e cel din fișier')

const cheama = async (rolPostgres, rolToken, uid) => {
  await db.exec(`reset role; select set_config('proba.rol', '${rolToken}', false), set_config('proba.uid', '${uid}', false)`)
  if (rolPostgres) await db.exec(`set role ${rolPostgres}`)
  try {
    await db.query(`select public.refresh_tenant_metrics_daily('2026-12-29')`)
    return 'trece'
  } catch (eroare) {
    return eroare.message.includes('FORBIDDEN') ? 'FORBIDDEN' : eroare.code
  } finally {
    await db.exec('reset role')
  }
}

egal(await cheama('service_role', 'service_role', ''), 'trece', 'service_role trece')
egal(await cheama(null, 'authenticated', SUPERADMIN), 'trece', 'superadminul trece de gardă')
egal(await cheama(null, 'authenticated', OBISNUIT), 'FORBIDDEN', 'un cont obișnuit e refuzat de gardă')
egal(await cheama(null, '', ''), 'FORBIDDEN', 'fără sesiune, refuzat de gardă')
egal(await cheama('authenticated', 'authenticated', SUPERADMIN), '42501', 'prin API, superadminul nu are EXECUTE')
egal(await cheama('authenticated', 'authenticated', OBISNUIT), '42501', 'prin API, un cont obișnuit nu are EXECUTE')
egal(await cheama('anon', 'anon', ''), '42501', 'anon nu are EXECUTE')

const rand = (await db.query(`select total_tenants, total_parcele, total_recoltari, total_vanzari,
  total_kg_cal1::float kg1, total_kg_cal2::float kg2, total_revenue_lei::float lei from public.tenant_metrics_daily where date = '2026-12-29'`)).rows[0]
egal(
  rand,
  { total_tenants: 1, total_parcele: 2, total_recoltari: 1, total_vanzari: 1, kg1: 10, kg2: 2, lei: 95 },
  'rândul zilei are cifrele ei, fără ferma exclusă',
)

console.log(`\n${verificari} verificări trecute`)
process.exit(0)
