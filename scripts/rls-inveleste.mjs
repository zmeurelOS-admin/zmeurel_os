#!/usr/bin/env node
/**
 * Scrie migrările care învelesc funcțiile din politicile RLS în `(select …)` (promptul 42, §1). Nu se leagă la bază: citește
 * fotografia politicilor din producție, `docs/redesign/rls/politici-productie.json`. Aceeași fotografie = același SQL.
 *
 *   node scripts/rls-inveleste.mjs                       scrie migrările și fișierele de anulare
 *   node scripts/rls-inveleste.mjs --fotografie <fișier>  întâi reface fotografia, din rezultatul interogării de mai jos
 *
 * Interogarea (doar citire; cu `search_path` gol toate numele ies complete, deci SQL-ul nu depinde de setările editorului):
 *
 *   begin read only;
 *   set local search_path = '';
 *   select pg_catalog.now() as citit_la, schemaname, tablename, policyname, permissive, roles::text as roles, cmd, qual, with_check
 *   from pg_catalog.pg_policies where schemaname in ('public', 'storage')
 *   order by schemaname collate "C", tablename collate "C", policyname collate "C";
 *   rollback;
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { apeluriNeinvelite, dezveleste, functiiNecunoscute, inveleste, scoateInvelisulNou } from './rls-reguli.mjs'

const RADACINA = join(dirname(fileURLToPath(import.meta.url)), '..')
const DOSAR = join(RADACINA, 'docs/redesign/rls')
const FOTOGRAFIE = join(DOSAR, 'politici-productie.json')

const MIGRARI = [
  {
    schema: 'public',
    fisier: '20261213100000_rls_inveleste_public.sql',
    anulare: 'anulare-public.sql',
    nota: 'Tabelele aplicației.',
  },
  {
    schema: 'storage',
    fisier: '20261213110000_rls_inveleste_storage.sql',
    anulare: 'anulare-storage.sql',
    nota: 'Fișierele (`storage.objects`). Separat, fiindcă tabelul e al lui `supabase_storage_admin`: dacă editorul refuză, migrarea\n-- din `public` rămâne bună.',
  },
]

function refaFotografia(sursa) {
  const brut = readFileSync(sursa, 'utf8')
  const text = brut.trimStart().startsWith('{"result"') ? JSON.parse(brut).result : brut
  const randuri = JSON.parse(text.slice(text.indexOf('[{'), text.lastIndexOf('}]') + 2))
  const citit_la = randuri[0].citit_la
  const politici = randuri.map(({ schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check }) => ({
    schema: schemaname,
    tabel: tablename,
    politica: policyname,
    permissive,
    roluri: roles,
    cmd,
    qual,
    with_check,
  }))
  mkdirSync(DOSAR, { recursive: true })
  writeFileSync(FOTOGRAFIE, `${JSON.stringify({ citit_la, politici }, null, 2)}\n`)
}

/** Ca `quote_ident`: între ghilimele doar când e nevoie. */
const ident = (nume) => (/^[a-z_][a-z0-9_]*$/.test(nume) ? nume : `"${nume.replace(/"/g, '""')}"`)

/** Aceeași formulă ca în garda din SQL: comanda, rolurile, felul și expresiile dezvelite. */
const amprenta = (p) =>
  createHash('md5')
    .update([p.cmd, p.roluri, p.permissive, dezveleste(p.qual) ?? '-', dezveleste(p.with_check) ?? '-'].join('|'))
    .digest('hex')

function alterPolicy(p, transforma) {
  const linii = [`alter policy ${ident(p.politica)} on ${ident(p.schema)}.${ident(p.tabel)}`]
  if (p.qual != null) linii.push(`  using (${transforma(p.qual)})`)
  if (p.with_check != null) linii.push(`  with check (${transforma(p.with_check)})`)
  return `${linii.join('\n')};`
}

/** Blocul care compară politicile din bază cu lista. `dupa` cere și ca niciun apel să nu fi rămas neînvelit. */
function garda(dupa) {
  const eticheta = dupa ? 'dupa' : 'inainte'
  return `do $garda_${eticheta}$
declare
  v_uid constant text := '\\( SELECT auth\\.uid\\(\\) AS uid\\)';
  v_apel constant text := '(public\\.(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write)\\((?:auth\\.uid\\(\\)|''[a-z_]+''::text)?\\))';
  v_diferite text;
  v_nr integer;
begin
  with lista as (
    select * from jsonb_to_recordset(current_setting('caiet.rls_politici')::jsonb) as l(s text, t text, p text, a text)
  ), baza as (
    select l.s, l.t, l.p, l.a, b.cmd, b.roles, b.permissive,
      regexp_replace(regexp_replace(b.qual, v_uid, 'auth.uid()', 'g'), '\\( SELECT ' || v_apel || ' AS [a-z_]+\\)', '\\1', 'g') as q,
      regexp_replace(regexp_replace(b.with_check, v_uid, 'auth.uid()', 'g'), '\\( SELECT ' || v_apel || ' AS [a-z_]+\\)', '\\1', 'g') as w,
      regexp_replace(regexp_replace(concat_ws(' ', b.qual, b.with_check), v_uid, 'UID', 'g'),
        '\\( SELECT public\\.(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write)\\((?:UID|''[a-z_]+''::text)?\\) AS [a-z_]+\\)', 'INVELIT', 'g') as ramas
    from lista l
    left join pg_policies b on b.schemaname = l.s and b.tablename = l.t and b.policyname = l.p
  )
  select count(*), string_agg(t || ' / ' || p, ', ' order by t, p) filter (
    where cmd is null
      or md5(concat_ws('|', cmd, roles::text, permissive, coalesce(q, '-'), coalesce(w, '-'))) <> a${
        dupa
          ? `
      or ramas ~ '(auth\\.uid|public\\.(current_tenant_id|is_superadmin|operator_can_read|operator_can_write))\\('`
          : ''
      })
  into v_nr, v_diferite
  from baza;
  if v_nr = 0 then
    raise exception 'Lista politicilor e goală: rulează tot fișierul, nu o parte din el.';
  end if;
  if v_diferite is not null then
    raise exception '${
      dupa
        ? 'Politici ieșite altfel decât prin învelire (nimic nu s-a salvat): %'
        : 'Politici schimbate sau lipsă față de fotografie (nimic nu s-a modificat): %'
    }', v_diferite;
  end if;
end;
$garda_${eticheta}$;`
}

function scrie({ schema, fisier, anulare, nota }, { citit_la, politici }) {
  const deInvelit = politici.filter((p) => p.schema === schema && (apeluriNeinvelite(p.qual).length || apeluriNeinvelite(p.with_check).length))
  for (const p of deInvelit) {
    for (const expresie of [p.qual, p.with_check]) {
      const necunoscute = functiiNecunoscute(expresie)
      if (necunoscute.length) throw new Error(`${p.tabel} / ${p.politica}: funcții necunoscute: ${necunoscute.join(', ')}. Hotărăște în rls-reguli.mjs dacă se învelesc.`)
      const nou = inveleste(expresie)
      if (apeluriNeinvelite(nou).length) throw new Error(`${p.tabel} / ${p.politica}: a rămas un apel neînvelit: ${nou}`)
      if (scoateInvelisulNou(nou) !== expresie) throw new Error(`${p.tabel} / ${p.politica}: învelirea a schimbat textul`)
    }
  }
  const tabele = new Set(deInvelit.map((p) => p.tabel))
  const lista = deInvelit.map((p) => `  ${JSON.stringify({ s: p.schema, t: p.tabel, p: p.politica, a: amprenta(p) })}`).join(',\n')
  if (lista.includes('$lista$')) throw new Error('Delimitatorul listei apare într-un nume de politică')

  const migrare = `-- Promptul 42, §1: funcțiile din politicile RLS rulează o dată pe interogare, nu pe fiecare rând.
--
-- ${nota}
--
-- NEAPLICATĂ la scriere. O aplică Andrei, în editorul SQL Supabase, tot fișierul odată. Se poate rula de mai multe ori.
-- GENERATĂ de scripts/rls-inveleste.mjs din docs/redesign/rls/politici-productie.json (citită din producție la
-- ${citit_la}). Nu se editează de mână.
--
-- ${deInvelit.length} de politici, pe ${tabele.size} ${tabele.size === 1 ? 'tabel' : 'de tabele'}: singura schimbare e \`f()\` → \`(select f())\` la funcțiile care depind doar de
-- sesiune (auth.uid, current_tenant_id, is_superadmin, operator_can_read, operator_can_write). Funcțiile care primesc o
-- coloană a rândului (is_tenant_owner(tenant_id) …) rămân cum sunt. Numele, comenzile și rolurile politicilor nu se ating.
--
-- Totul sau nimic: garda de la început oprește migrarea dacă o politică s-a schimbat între timp, iar cea de la sfârșit
-- anulează tot dacă o expresie diferă altfel decât prin învelire. Dacă un tabel e ținut ocupat peste 3 secunde, migrarea
-- se anulează singură („lock timeout”): se rulează din nou.
--
-- Anulare: docs/redesign/rls/${anulare}.

begin;
set local lock_timeout = '3s';
set local search_path = '';

-- Politicile așteptate: s = schema, t = tabelul, p = politica, a = amprenta (comanda, rolurile, expresiile dezvelite).
set local caiet.rls_politici = $lista$[
${lista}
]$lista$;

${garda(false)}

${deInvelit.map((p) => alterPolicy(p, inveleste)).join('\n\n')}

${garda(true)}

commit;
`
  const inapoi = `-- Anularea migrării ${fisier} (promptul 42, §1): expresiile din producție de dinainte, citite la
-- ${citit_la}. Drepturile sunt aceleași în ambele forme; se rulează doar dacă apare o problemă.
-- GENERATĂ de scripts/rls-inveleste.mjs. Nu se editează de mână.

begin;
set local lock_timeout = '3s';
set local search_path = '';

${deInvelit.map((p) => alterPolicy(p, (expresie) => expresie)).join('\n\n')}

commit;
`
  writeFileSync(join(RADACINA, 'supabase/migrations', fisier), migrare)
  writeFileSync(join(DOSAR, anulare), inapoi)
  console.log(`${fisier}: ${deInvelit.length} politici, ${tabele.size} tabele`)
}

const unde = process.argv.indexOf('--fotografie')
if (unde > 0) refaFotografia(process.argv[unde + 1])
const fotografie = JSON.parse(readFileSync(FOTOGRAFIE, 'utf8'))
console.log(`Fotografia: ${fotografie.politici.length} politici, citită la ${fotografie.citit_la}`)
for (const migrare of MIGRARI) scrie(migrare, fotografie)
