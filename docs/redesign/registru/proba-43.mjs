/**
 * Proba migrării promptului 43 pe un Postgres local, gol, în memorie (PGlite; nimic din producție, nimic pe disc):
 *   node docs/redesign/registru/proba-43.mjs "<calea spre node_modules/@electric-sql/pglite>"
 * PGlite nu e dependență a proiectului. Pune schema minimă și funcțiile reale din migrări, aplică migrarea de două
 * ori, rulează proba-43.sql, apoi anularea și din nou migrarea.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const { PGlite } = await import(pathToFileURL(join(process.argv[2], 'dist/index.js')).href)
const citeste = (cale) => readFileSync(cale, 'utf8').replace(/\r\n/g, '\n')

/** Corpul unei funcții, cum e scris în migrarea ei. */
function functie(fisier, nume) {
  const sql = citeste(join('supabase/migrations', fisier))
  const start = sql.search(new RegExp(`create or replace function public\\.${nume}\\s*\\(`, 'i'))
  if (start < 0) throw new Error(`Lipsește ${nume} în ${fisier}`)
  const marcaj = /as\s+(\$\w*\$)/i.exec(sql.slice(start))
  const deschidere = start + marcaj.index + marcaj[0].length
  return `${sql.slice(start, sql.indexOf(marcaj[1], deschidere) + marcaj[1].length)};\n`
}

/** Scriptul pe comenzi (cu `$$ … $$` întregi), plus `\set` / `\gset` din psql, câte folosește proba. */
function comenzi(sql) {
  const rezultat = []
  let comanda = ''
  let dolar = null
  for (const linie of sql.split('\n')) {
    if (!comanda.trim() && (linie.startsWith('\\set ') || linie.startsWith('--'))) {
      if (linie.startsWith('\\set ')) rezultat.push(linie)
      continue
    }
    comanda += `${linie}\n`
    for (const [semn] of linie.matchAll(/\$\w*\$/g)) dolar = dolar === null ? semn : semn === dolar ? null : dolar
    if (dolar === null && /(;|\\gset)\s*$/.test(linie)) {
      rezultat.push(comanda.trim())
      comanda = ''
    }
  }
  return rezultat
}

const db = new PGlite()
let reusite = 0
const asculta = { onNotice: (mesaj) => {
  if (String(mesaj.message).startsWith('ok')) reusite += 1
  if (mesaj.severity !== 'DEBUG') console.log(`  ${mesaj.message}`)
} }

async function ruleazaProba(sql) {
  const variabile = new Map()
  for (const bruta of comenzi(sql)) {
    const set = /^\\set (\w+) '?([^']*)'?$/.exec(bruta)
    if (set) {
      variabile.set(set[1], set[2])
      continue
    }
    const gset = /\\gset\s*$/.test(bruta)
    const comanda = bruta.replace(/\\gset\s*$/, '').replace(/:'(\w+)'/g, (_, nume) => `'${variabile.get(nume)}'`)
    const { rows } = await db.query(comanda, [], asculta).catch((eroare) => {
      throw new Error(`${eroare.message}\n→ ${comanda.slice(0, 400)}`)
    })
    if (gset) for (const [nume, valoare] of Object.entries(rows[0])) variabile.set(nume, valoare instanceof Date ? valoare.toISOString().slice(0, 10) : String(valoare))
  }
}

await db.exec(
  [
    citeste('docs/redesign/registru/proba-43-schema.sql'),
    citeste('supabase/migrations/20261201100000_incasari_butasi.sql'),
    'grant insert, update, delete on public.vanzari_butasi_plati to authenticated;',
    functie('20260711100000_unified_order_stock_phase2.sql', 'set_comanda_delivered'),
    functie('20261211100000_incasare_doar_proprietar.sql', 'mark_comanda_incasata'),
    functie('20261211100000_incasare_doar_proprietar.sql', 'adauga_plata_vanzare'),
    functie('20261211100000_incasare_doar_proprietar.sql', 'livreaza_comanda_cu_plata'),
    functie('20261212130000_pune_pretul_plata.sql', 'corecteaza_pret_vanzare'),
  ].join('\n'),
)
const migrarea = citeste('supabase/migrations/20261214100000_registru_incasari_plati.sql')
await db.exec(migrarea)
await db.exec(migrarea)
await ruleazaProba(citeste('docs/redesign/registru/proba-43.sql'))
await db.exec(citeste('docs/redesign/registru/anulare-43.sql'))
const { rows } = await db.query(`select count(*)::int n from pg_trigger t join pg_class c on c.oid = t.tgrelid where not t.tgisinternal and c.relname in ('vanzari', 'vanzari_butasi', 'vanzari_butasi_plati')`)
if (rows[0].n !== 0) throw new Error('Anularea a lăsat triggere.')
await db.exec(migrarea)
const { rows: versiune } = await db.query('select version() v')
console.log(`✅ Migrarea 43: aplicată de două ori, ${reusite} verificări, anulată și aplicată din nou (${String(versiune[0].v).slice(0, 16)}).`)
