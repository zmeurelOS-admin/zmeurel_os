// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { apeluriNeinvelite, inveleste, scoateInvelisulNou } from '../../../../scripts/rls-reguli.mjs'

/**
 * Migrările generate care învelesc politicile RLS (promptul 42, §1) schimbă doar `f()` → `(select f())`. Testul citește
 * fișierele, nu generatorul: fiecare expresie, fără învelișul nou, trebuie să fie exact cea din fotografia producției.
 */
interface Politica {
  schema: string
  tabel: string
  politica: string
  qual: string | null
  with_check: string | null
}

const citeste = (cale: string) => readFileSync(join(process.cwd(), cale), 'utf8').replace(/\r\n/g, '\n')
const FOTOGRAFIE = JSON.parse(citeste('docs/redesign/rls/politici-productie.json')) as { citit_la: string; politici: Politica[] }

const FISIERE = [
  ['public', 'supabase/migrations/20261213100000_rls_inveleste_public.sql', 'docs/redesign/rls/anulare-public.sql', 247],
  ['storage', 'supabase/migrations/20261213110000_rls_inveleste_storage.sql', 'docs/redesign/rls/anulare-storage.sql', 23],
] as const

const faraGhilimele = (nume: string) => (nume.startsWith('"') ? nume.slice(1, -1).replace(/""/g, '"') : nume)

/** Instrucțiunile `alter policy` din fișier, desfăcute. */
function politiciDin(sql: string): Politica[] {
  return [...sql.matchAll(/^alter policy ("(?:[^"]|"")+"|\w+) on (\w+)\.("(?:[^"]|"")+"|\w+)\n([\s\S]*?);$/gm)].map((m) => {
    const corp = /^(?: {2}using \(([\s\S]*?)\)(?:\n(?= {2}with check)|$))?(?: {2}with check \(([\s\S]*)\))?$/.exec(m[4])
    if (!corp) throw new Error(`Formă neașteptată: ${m[0]}`)
    return { politica: faraGhilimele(m[1]), schema: m[2], tabel: faraGhilimele(m[3]), qual: corp[1] ?? null, with_check: corp[2] ?? null }
  })
}

const cheie = (p: Politica) => `${p.schema}.${p.tabel} / ${p.politica}`
const deInvelit = (schema: string) =>
  FOTOGRAFIE.politici.filter((p) => p.schema === schema && (apeluriNeinvelite(p.qual).length > 0 || apeluriNeinvelite(p.with_check).length > 0))

describe.each(FISIERE)('migrarea politicilor din %s', (schema, fisier, anulare, numar) => {
  const sql = citeste(fisier)
  const politici = politiciDin(sql)
  const inainte = new Map(deInvelit(schema).map((p) => [cheie(p), p]))

  it('are toate politicile de învelit, o singură dată, și niciuna în plus', () => {
    expect(inainte.size).toBe(numar)
    expect(politici.map(cheie).sort()).toEqual([...inainte.keys()].sort())
  })

  it('fiecare expresie, fără învelișul nou, e cea din producție', () => {
    for (const p of politici) {
      const veche = inainte.get(cheie(p))
      expect(scoateInvelisulNou(p.qual), cheie(p)).toBe(veche?.qual)
      expect(scoateInvelisulNou(p.with_check), cheie(p)).toBe(veche?.with_check)
    }
  })

  it('niciun apel de sesiune nu a rămas neînvelit', () => {
    for (const p of politici) expect([...apeluriNeinvelite(p.qual), ...apeluriNeinvelite(p.with_check)], cheie(p)).toEqual([])
  })

  it('conține doar alter policy, setări locale și cele două gărzi, într-o tranzacție', () => {
    const rest = sql
      .replace(/^--.*$/gm, '')
      .replace(/\$lista\$[\s\S]*?\$lista\$/g, "''")
      .replace(/do \$(garda_\w+)\$[\s\S]*?\$\1\$;/g, 'GARDA;')
      .replace(/^alter policy [\s\S]*?;$/gm, '')
    const instructiuni = rest.split(';').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean)
    expect(instructiuni).toEqual(['begin', "set local lock_timeout = '3s'", "set local search_path = ''", "set local caiet.rls_politici = ''", 'GARDA', 'GARDA', 'commit'])
  })

  it('anularea pune înapoi exact expresiile din producție', () => {
    const inapoi = politiciDin(citeste(anulare))
    expect(inapoi).toHaveLength(numar)
    for (const p of inapoi) expect({ qual: p.qual, with_check: p.with_check }, cheie(p)).toEqual({ qual: inainte.get(cheie(p))?.qual, with_check: inainte.get(cheie(p))?.with_check })
  })
})

describe('învelirea', () => {
  it('învelește apelurile de sesiune și lasă cum sunt cele care citesc rândul', () => {
    expect(inveleste('((tenant_id = public.current_tenant_id()) AND public.is_tenant_owner(tenant_id))')).toBe(
      '((tenant_id = (select public.current_tenant_id())) AND public.is_tenant_owner(tenant_id))',
    )
    expect(inveleste("public.operator_can_read('tratamente'::text)")).toBe("(select public.operator_can_read('tratamente'::text))")
    expect(inveleste('((storage.foldername(name))[1] = (public.current_tenant_id())::text)')).toBe('((storage.foldername(name))[1] = ((select public.current_tenant_id()))::text)')
  })

  it('nu învelește de două ori', () => {
    const invelit = '(user_id = ( SELECT auth.uid() AS uid))'
    expect(inveleste(invelit)).toBe(invelit)
    expect(inveleste(inveleste('public.is_superadmin()'))).toBe('(select public.is_superadmin())')
    expect(inveleste('public.is_superadmin(( SELECT auth.uid() AS uid))')).toBe('(select public.is_superadmin(( SELECT auth.uid() AS uid)))')
  })
})
