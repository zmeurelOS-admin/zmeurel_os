/**
 * Proba locală a migrărilor din promptul 49, pe un Postgres 17 în memorie (PGlite). Nu atinge nicio bază reală.
 *
 * PGlite nu e dependență a proiectului. Se instalează într-un folder temporar și se dă calea lui:
 *   npm --prefix <folder> install --ignore-scripts @electric-sql/pglite@0.3
 *   PGLITE_DIR=<folder> node docs/redesign/indexuri/proba-49-local.mjs
 *
 * Mesajul WhatsApp: migrarea de două ori, proprietarul salvează și recitește, cine primește textul, limita de 600.
 * Indexurile: migrarea de două ori, garda (fiecare fel de abatere, fiecare pereche), anularea (de două ori), reluarea.
 * Schema e un schelet cu doar coloanele atinse; indexurile vin din `indexuri-productie.json`, iar funcțiile de sesiune
 * sunt copiate din producție (14.12.2026).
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
const MESAJ = citeste('supabase/migrations/20261218100000_mesaj_whatsapp.sql')
const INDEXURI = citeste('supabase/migrations/20261218110000_indexuri_duble.sql')
const ANULARE = citeste('docs/redesign/indexuri/anulare-49.sql')
const PRODUCTIE = JSON.parse(citeste('docs/redesign/indexuri/indexuri-productie.json'))

const db = new PGlite()
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

// ─── Schema ──────────────────────────────────────────────────────────────────────────────────────
await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('proba.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role;
create table public.tenants (id uuid primary key, owner_user_id uuid, created_at timestamptz default now());
create table public.farm_members (user_id uuid, tenant_id uuid, role text, is_active boolean, modules_access jsonb, created_at timestamptz default now());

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
`)

// Tabelele indexurilor, cu doar coloanele indexate.
const TIPURI = { tenant_id: 'uuid', user_id: 'uuid', parcela_id: 'uuid', client_id: 'uuid', campaign_id: 'uuid', created_at: 'timestamptz', dismissed_on: 'date', threshold: 'numeric' }
const tabele = new Map()
for (const { sters_def } of PRODUCTIE) {
  const [, tabel, coloane] = /ON public\.(\w+) USING btree \((.*)\)$/.exec(sters_def)
  const lista = tabele.get(tabel) ?? tabele.set(tabel, new Set()).get(tabel)
  for (const coloana of coloane.split(', ')) lista.add(coloana.split(' ')[0])
}
for (const [tabel, coloane] of tabele) {
  await db.exec(`create table public.${tabel} (${[...coloane].map((c) => `${c} ${TIPURI[c] ?? 'text'}`).join(', ')});`)
}
for (const rand of PRODUCTIE) {
  await db.exec(rand.sters_def)
  if (!rand.unic) await db.exec(rand.pereche_def)
  else {
    const [, tabel, coloane] = /ON public\.(\w+) USING btree (\(.*\))$/.exec(rand.pereche_def)
    await db.exec(`alter table public.${tabel} add constraint ${rand.pereche} unique ${coloane}`)
  }
}
const indexuri = async () =>
  Object.fromEntries((await db.query("select indexname, indexdef from pg_indexes where schemaname = 'public' order by 1")).rows.map((r) => [r.indexname, r.indexdef]))
const AZI = await indexuri()
for (const rand of PRODUCTIE) {
  assert.equal(AZI[rand.sters], rand.sters_def)
  assert.equal(AZI[rand.pereche], rand.pereche_def)
}

// ─── 1. Mesajul WhatsApp ─────────────────────────────────────────────────────────────────────────
// Politicile de azi din producție (20261217120000).
await db.exec(`
alter table public.tenant_settings enable row level security;
grant select, insert, update on public.tenant_settings to authenticated;
create policy tenant_settings_select on public.tenant_settings for select to authenticated using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));
create policy tenant_settings_insert on public.tenant_settings for insert to authenticated with check (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));
create policy tenant_settings_update on public.tenant_settings for update to authenticated using (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id)) with check (tenant_id = (select public.current_tenant_id()) and public.is_tenant_owner(tenant_id));
`)
const [T1, T2] = [id(1), id(2)]
const UTILIZATORI = {
  proprietar: id(100),
  'proprietar B': id(101),
  'Clienți, Citește': [id(102), [['clienti', 'read']]],
  'Clienți, Scrie': [id(103), [['clienti', 'write']]],
  'Comenzi și Livrări, Scrie': [id(104), [['comenzi', 'write'], ['livrari', 'write']]],
  'vechi, fără drepturi salvate': [id(105), null],
  'Clienți, dar oprit': [id(106), [['clienti', 'write']], false],
}
await db.query('insert into public.tenants (id, owner_user_id) values ($1, $2), ($3, $4)', [T1, id(100), T2, id(101)])
for (const u of Object.values(UTILIZATORI)) {
  if (typeof u === 'string') continue
  const [uid, acces, activ = true] = u
  await db.query("insert into public.farm_members (user_id, tenant_id, role, is_active, modules_access) values ($1, $2, 'operator', $3, $4)", [
    uid, T1, activ, acces && JSON.stringify(acces.map(([module, level]) => ({ module, level }))),
  ])
}
async function ca(nume, sql, parametri = [], rol = 'authenticated') {
  const u = nume ? UTILIZATORI[nume] : ''
  await db.query("select set_config('proba.uid', $1, false)", [typeof u === 'string' ? u : u[0]])
  await db.exec(`set role ${rol}`)
  try {
    return (await db.query(sql, parametri)).rows
  } finally {
    await db.exec('reset role')
  }
}
const politici = async () => (await db.query("select * from pg_policies where schemaname = 'public' order by tablename, policyname")).rows
const politiciInainte = await politici()

await db.exec(MESAJ)
const salveaza = (nume, ferma, text) =>
  ca(nume, 'insert into public.tenant_settings (tenant_id, whatsapp_b2b_message) values ($1, $2) on conflict (tenant_id) do update set whatsapp_b2b_message = excluded.whatsapp_b2b_message returning tenant_id', [ferma, text])
const functia = async (nume) => (await ca(nume, 'select public.mesaj_whatsapp_pentru_clienti() as m'))[0].m
const dinTabel = async (nume) => (await ca(nume, 'select whatsapp_b2b_message as m from public.tenant_settings')).map((r) => r.m)

assert.equal(await functia('Clienți, Scrie'), null, 'fără rând în setări: null')
await salveaza('proprietar', T1, 'Avem zmeură azi!')
await salveaza('proprietar B', T2, 'Mesajul fermei B')
await db.exec(MESAJ)
console.log('mesaj: migrarea trece de două ori, mesajele salvate rămân')

assert.deepEqual(await dinTabel('proprietar'), ['Avem zmeură azi!'])
assert.deepEqual(await dinTabel('proprietar B'), ['Mesajul fermei B'])
assert.equal((await salveaza('proprietar', T1, 'Mesaj nou')).length, 1)
assert.deepEqual(await dinTabel('proprietar'), ['Mesaj nou'])
const primesc = {}
for (const nume of Object.keys(UTILIZATORI)) primesc[nume] = await functia(nume)
console.table(primesc)
assert.deepEqual(primesc, {
  proprietar: 'Mesaj nou',
  'proprietar B': 'Mesajul fermei B',
  'Clienți, Citește': 'Mesaj nou',
  'Clienți, Scrie': 'Mesaj nou',
  'Comenzi și Livrări, Scrie': null,
  'vechi, fără drepturi salvate': null,
  'Clienți, dar oprit': null,
})
for (const nume of ['Clienți, Scrie', 'Comenzi și Livrări, Scrie']) {
  assert.deepEqual(await dinTabel(nume), [], `${nume}: tabelul rămâne închis`)
  await assert.rejects(salveaza(nume, T1, 'schimbat de operator'), /row-level security/)
}
await assert.rejects(ca(null, 'select public.mesaj_whatsapp_pentru_clienti()', [], 'anon'), /permission denied/)
assert.equal((await salveaza('proprietar', T1, 'ă'.repeat(600))).length, 1, '600 de caractere încap')
await assert.rejects(salveaza('proprietar', T1, 'ă'.repeat(601)), /tenant_settings_whatsapp_b2b_message_check/)
assert.deepEqual(await politici(), politiciInainte, 'nicio politică schimbată')
console.log('mesaj: proprietarul salvează și recitește; operatorul îl primește doar cu Clienți; limita de 600 ține')

// ─── 2. Indexurile duble ─────────────────────────────────────────────────────────────────────────
const inainte = await indexuri()
const randuri = (await db.query('select * from public.tenant_settings order by tenant_id')).rows

/** Strică ceva, cere ca garda să oprească totul, apoi pune la loc. */
async function gardaOpreste(ce, strica, repara, mesaj) {
  await db.exec(strica)
  const stricat = await indexuri()
  await assert.rejects(db.exec(INDEXURI), mesaj, ce)
  await db.exec('rollback')
  assert.deepEqual(await indexuri(), stricat, `${ce}: garda nu șterge nimic`)
  await db.exec(repara)
  assert.deepEqual(await indexuri(), inainte, `${ce}: reparat`)
}
// Fiecare pereche, pe rând, lipsă.
for (const rand of PRODUCTIE) {
  const [, tabel, coloane] = /ON public\.(\w+) USING btree (\(.*\))$/.exec(rand.pereche_def)
  await gardaOpreste(
    `${rand.pereche} lipsă`,
    rand.unic ? `alter table public.${tabel} drop constraint ${rand.pereche}` : `drop index public.${rand.pereche}`,
    rand.unic ? `alter table public.${tabel} add constraint ${rand.pereche} unique ${coloane}` : rand.pereche_def,
    new RegExp(`${rand.sters}: perechea ${rand.pereche} lipsește`),
  )
}
console.log(`indexuri: garda se oprește la fiecare dintre cele ${PRODUCTIE.length} perechi lipsă`)

const inlocuit = (nume, def) => [`drop index public.${nume}; ${def}`, `drop index public.${nume}; ${AZI[nume]}`]
const ALERTE = 'alert_dismissals_tenant_user_day_idx'
for (const [ce, nume, def, mesaj] of [
  ['altă ordine a coloanelor', ALERTE, `create index ${ALERTE} on public.alert_dismissals (user_id, tenant_id, dismissed_on)`, /altă definiție/],
  ['mai puține coloane', ALERTE, `create index ${ALERTE} on public.alert_dismissals (tenant_id, user_id)`, /altă definiție/],
  ['altă sortare', 'idx_analytics_events_created_at', 'create index idx_analytics_events_created_at on public.analytics_events (created_at)', /altă definiție/],
  ['predicat', 'idx_clienti_tenant_id', 'create index idx_clienti_tenant_id on public.clienti (tenant_id) where tenant_id is not null', /altă definiție/],
  ['alt tabel', 'idx_clienti_tenant_id', 'create index idx_clienti_tenant_id on public.parcele (tenant_id)', /altă definiție/],
  ['indexul de șters schimbat', 'idx_parcele_tenant', 'create index idx_parcele_tenant on public.parcele (tenant_id) where tenant_id is not null', /idx_parcele_tenant: indexul are altă definiție/],
  ['indexul de șters unic', 'idx_parcele_tenant', 'create unique index idx_parcele_tenant on public.parcele (tenant_id)', /idx_parcele_tenant: indexul de șters e unic/],
]) {
  await gardaOpreste(ce, ...inlocuit(nume, def), mesaj)
}
await gardaOpreste(
  'constrângerea înlocuită cu un index unic simplu',
  'alter table public.farm_invites drop constraint farm_invites_token_key; create unique index farm_invites_token_key on public.farm_invites (token)',
  'drop index public.farm_invites_token_key; alter table public.farm_invites add constraint farm_invites_token_key unique (token)',
  /felul așteptat/,
)
const valid = (stare) => `update pg_index set indisvalid = ${stare} where indexrelid = 'public.idx_vanzari_client'::regclass`
await gardaOpreste('pereche nevalidă', valid(false), valid(true), /idx_vanzari_client nu e validă/)
console.log('indexuri: garda se oprește la ordine, coloane, sortare, predicat, tabel, constrângere, index nevalid')

for (let rulare = 0; rulare < 2; rulare++) {
  await db.exec(INDEXURI)
  const dupa = await indexuri()
  const asteptat = Object.fromEntries(Object.entries(inainte).filter(([nume]) => !PRODUCTIE.some((r) => r.sters === nume)))
  assert.deepEqual(dupa, asteptat, 'pleacă exact cele 26, restul rămân neatinse')
}
assert.equal(Object.keys(inainte).length - Object.keys(await indexuri()).length, 26)
console.log('indexuri: migrarea trece de două ori, pleacă exact 26')

for (let rulare = 0; rulare < 2; rulare++) {
  await db.exec(ANULARE)
  assert.deepEqual(await indexuri(), inainte, 'anularea reface exact definițiile din producție')
}
await db.exec(INDEXURI)
await db.exec(ANULARE)
assert.deepEqual(await indexuri(), inainte)
assert.deepEqual((await db.query('select * from public.tenant_settings order by tenant_id')).rows, randuri, 'niciun rând atins')
console.log('indexuri: anularea trece de două ori și reface exact starea de azi\nTOTUL TRECE')
