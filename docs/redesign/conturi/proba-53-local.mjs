/**
 * Proba locală a migrărilor din promptul 53, pe un Postgres în memorie (PGlite). Nu atinge nicio bază reală.
 *   npm --prefix <folder> install --ignore-scripts @electric-sql/pglite@0.3
 *   PGLITE_DIR=<folder> node docs/redesign/conturi/proba-53-local.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RADACINA = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const { PGlite } = createRequire(join(process.env.PGLITE_DIR ?? RADACINA, 'package.json'))('@electric-sql/pglite')
const citeste = (f) => readFileSync(join(RADACINA, 'supabase/migrations', f), 'utf8')
const LIMITA = citeste('20261231110000_limita_conturi.sql')
const SHOP = citeste('20261231120000_shop_reguli_ca_in_productie.sql')
const ok = (ce) => console.log(`ok  ${ce}`)

const ROLURI = `create role anon; create role authenticated; create role service_role bypassrls;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create function public.is_superadmin() returns boolean language sql stable as $$ select false $$;`

async function ca(db, rol, sql, p = []) {
  await db.exec(`set role ${rol}`)
  try {
    return (await db.query(sql, p)).rows
  } finally {
    await db.exec('reset role')
  }
}

// ─── Limita la conturile noi ─────────────────────────────────────────────────────────────────────
{
  const db = new PGlite()
  await db.exec(ROLURI)
  await db.exec(LIMITA)
  await db.exec(LIMITA)
  ok('limita: se poate rula de două ori')

  const [a, b] = ['a'.repeat(32), 'b'.repeat(32)]
  const loc = async (fel, amprenta) => (await ca(db, 'service_role', 'select public.ia_loc_cont_nou($1, $2) as da', [fel, amprenta]))[0].da
  const muta = (cat) => db.query('update public.incercari_cont set created_at = created_at - $1::interval', [cat])
  const cere = async (n, fel, amprenta) => {
    let primite = 0
    for (let i = 0; i < n; i += 1) if (await loc(fel, amprenta)) primite += 1
    return primite
  }

  assert.equal(await cere(25, 'cont', a), 20)
  ok('20 de conturi pe oră de la aceeași adresă, apoi nu')
  assert.equal(await loc('cont', b), true)
  assert.equal(await loc('demo', a), true)
  ok('altă adresă și demo-ul au numărătoarea lor')
  await muta('61 minutes')
  assert.equal(await cere(25, 'cont', a), 20)
  await muta('61 minutes')
  assert.equal(await cere(25, 'cont', a), 20)
  await muta('61 minutes')
  assert.equal(await cere(5, 'cont', a), 0)
  ok('60 pe zi, chiar dacă trece ora')
  await muta('22 hours')
  assert.equal(await loc('cont', a), true)
  ok('a doua zi are din nou loc')
  assert.equal(await cere(45, 'demo', b), 40)
  ok('40 de demo-uri pe oră')

  await muta('47 hours')
  await loc('cont', b)
  const [{ n }] = await ca(db, 'service_role', 'select public.curata_incercarile_de_cont() as n')
  assert.ok(n > 0)
  assert.equal((await db.query("select count(*)::int as n from public.incercari_cont where created_at < now() - interval '2 days'")).rows[0].n, 0)
  assert.ok((await db.query('select count(*)::int as n from public.incercari_cont')).rows[0].n > 0)
  ok('curățarea șterge doar ce are peste 2 zile')

  for (const rol of ['anon', 'authenticated']) {
    await assert.rejects(ca(db, rol, 'select * from public.incercari_cont'), /permission denied/)
    await assert.rejects(ca(db, rol, `select public.ia_loc_cont_nou('cont', '${a}')`), /permission denied/)
    await assert.rejects(ca(db, rol, 'select public.curata_incercarile_de_cont()'), /permission denied/)
  }
  ok('nici vizitatorul, nici un cont nu citesc tabelul și nu cheamă funcțiile')
  await assert.rejects(loc('cont', '86.120.1.2'), /incercari_cont_amprenta_check/)
  ok('o adresă scrisă ca atare e refuzată de tabel')
}

// ─── Regulile magazinului ────────────────────────────────────────────────────────────────────────
const TABELE = `create table public.shop_products (id text primary key, available boolean default true);
create table public.shop_notify_requests (id uuid primary key default gen_random_uuid(), customer_phone text, product_id text);
alter table public.shop_products enable row level security; alter table public.shop_notify_requests enable row level security;
create policy "anon can select shop_products" on public.shop_products for select to anon using (true);
create policy "superadmin can all shop_products" on public.shop_products for all to authenticated using ((select public.is_superadmin())) with check ((select public.is_superadmin()));
create policy "shop_notify_requests_superadmin_select" on public.shop_notify_requests for select to authenticated using ((select public.is_superadmin()));
create policy "superadmin can update shop_notify_requests" on public.shop_notify_requests for update to authenticated using ((select public.is_superadmin())) with check ((select public.is_superadmin()));`
// Citită din producție pe 31.12.2026 (pg_policies și drepturile lui `anon`).
const PRODUCTIE = `create policy "anon can insert shop_notify_requests" on public.shop_notify_requests for insert to anon with check (
  customer_phone is not null and length(trim(both from customer_phone)) >= 9 and product_id is not null
  and exists (select 1 from public.shop_products where shop_products.id = shop_notify_requests.product_id and shop_products.available = true));
revoke all on public.shop_products, public.shop_notify_requests from anon;
grant select on public.shop_products to anon; grant insert on public.shop_notify_requests to anon;`
const REPO = `create policy "anon can insert shop_notify_requests" on public.shop_notify_requests for insert to anon with check (true);
create policy "authenticated can select shop_notify_requests" on public.shop_notify_requests for select to authenticated using (true);
create policy "authenticated can update shop_notify_requests" on public.shop_notify_requests for update to authenticated using (true) with check (true);
create policy "authenticated can all shop_products" on public.shop_products for all to authenticated using (true) with check (true);`

const reguli = async (db) =>
  JSON.stringify([
    (await db.query(`select tablename, policyname, cmd, roles::text, qual, with_check from pg_policies order by 1, 2`)).rows,
    (await db.query(`select relname, relacl::text from pg_class where relname in ('shop_products', 'shop_notify_requests') order by 1`)).rows,
  ])

const productie = new PGlite()
await productie.exec(ROLURI + TABELE + PRODUCTIE)
const inainte = await reguli(productie)
await productie.exec(SHOP)
assert.equal(await reguli(productie), inainte)
ok('magazin, ca în producție: nicio regulă și niciun drept schimbat')

const repo = new PGlite()
await repo.exec(ROLURI + TABELE + REPO)
await repo.exec("insert into public.shop_products values ('zmeura', true), ('oprit', false)")
assert.equal((await ca(repo, 'authenticated', "update public.shop_products set available = false where id = 'zmeura' returning id")).length, 1)
await repo.exec("update public.shop_products set available = true where id = 'zmeura'")
await repo.exec(SHOP)
await repo.exec(SHOP)
assert.equal(JSON.stringify(JSON.parse(await reguli(repo))[0]), JSON.stringify(JSON.parse(inainte)[0]))
ok('magazin, bază din migrări: după, regulile sunt cele din producție')
assert.equal((await ca(repo, 'authenticated', 'update public.shop_products set available = false returning id')).length, 0)
await ca(repo, 'anon', "insert into public.shop_notify_requests (customer_phone, product_id) values ('0700000000', 'zmeura')")
await assert.rejects(ca(repo, 'anon', "insert into public.shop_notify_requests (customer_phone, product_id) values ('0700000000', 'oprit')"), /row-level security/)
await assert.rejects(ca(repo, 'anon', 'select * from public.shop_notify_requests'), /permission denied/)
assert.equal((await ca(repo, 'authenticated', 'select * from public.shop_notify_requests')).length, 0)
ok('un cont obișnuit nu mai schimbă produsele și nu citește cererile; vizitatorul trimite doar o cerere bună')
console.log('Gata.')
