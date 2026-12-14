// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { politiciDinSql } from '../../../../scripts/rls-reguli.mjs'

/** Migrările promptului 48: recoltările, tratamentele, setările, produsele și stocul. Se citesc fișierele, nu baza. */
const citeste = (cale: string) => readFileSync(join(process.cwd(), cale), 'utf8').replace(/\r\n/g, '\n')
const migrare = (nume: string) => citeste(`supabase/migrations/${nume}`)
const anulare = (nume: string) => citeste(`docs/redesign/rls/anulare-48-${nume}.sql`)

const FUNCTII = migrare('20261217100000_operator_drum_minim_rest.sql')
const POLITICI = [
  ['20261217110000_operator_citire_recoltari_tratamente_produse.sql', 'module', ['recoltari', 'aplicari_tratament', 'aplicari_tratament_produse', 'produse']],
  ['20261217120000_operator_citire_setari_stoc.sql', 'proprietar', ['tenant_settings', 'ajustari_stoc', 'miscari_stoc', 'stock_reservations']],
] as const

const tabel = (sql: string) => /\son\s+public\.(\w+)/i.exec(sql)![1]
const corpPolitica = (sql: string, nume: string) => politiciDinSql(sql).find((p) => tabel(p) === nume) ?? ''

describe.each(POLITICI)('%s', (fisier, nume, tabele) => {
  const sql = migrare(fisier)
  const politici = politiciDinSql(sql)

  it('doar modifică politicile de citire din plan', () => {
    expect(politici.map(tabel)).toEqual([...tabele])
    expect(politici.every((p) => /^alter policy \w+_select(_tenant)? on public\./.test(p))).toBe(true)
    expect(sql).not.toMatch(/\b(drop|create)\s+policy\b|\bdisable\b|^\s*(delete|update|insert|truncate)\b/im)
    expect(sql).toContain('NEAPLICATĂ la scriere')
    expect(sql).toContain("set local lock_timeout = '3s';")
  })

  it('fiecare politică are amprenta ei în gardă, diferită de cea de azi', () => {
    const lista = JSON.parse(/\$lista\$([\s\S]*?)\$lista\$/.exec(sql)![1]) as Array<{ t: string; i: string; d: string }>
    expect(lista.map((l) => l.t)).toEqual([...tabele])
    expect(lista.every((l) => /^[0-9a-f]{32}$/.test(l.d) && l.i === '4a038d3458ca540971c6c90756e1ad60' && l.i !== l.d)).toBe(true)
    expect(sql).toContain('$garda_inainte$')
    expect(sql).toContain('$garda_dupa$')
  })

  it('anularea readuce exact politicile de azi pe aceleași tabele', () => {
    const inapoi = politiciDinSql(anulare(nume))
    expect(inapoi.map(tabel).sort()).toEqual([...tabele].sort())
    for (const p of inapoi) expect(p).toMatch(/using \(tenant_id = \(select public\.current_tenant_id\(\)\)\)$/)
  })
})

describe('cine citește tabelul întreg', () => {
  const peModule = migrare(POLITICI[0][0])
  const proprietar = migrare(POLITICI[1][0])

  it.each([
    ['recoltari', ['recoltari', 'culegatori']],
    ['aplicari_tratament', ['tratamente']],
    ['aplicari_tratament_produse', ['tratamente']],
    ['produse', ['produse']],
  ] as const)('%s: doar cu dreptul pe modulul lui', (nume, asteptate) => {
    expect([...corpPolitica(peModule, nume).matchAll(/operator_can_(?:read|write)\('(\w+)'\)/g)].map((m) => m[1])).toEqual([...asteptate])
  })

  it('setările și stocul: doar proprietarul', () => {
    for (const nume of POLITICI[1][2]) {
      const politica = corpPolitica(proprietar, nume)
      expect(politica).toContain('public.is_tenant_owner(tenant_id)')
      expect(politica).not.toMatch(/operator_can|is_superadmin/)
    }
  })
})

describe('funcțiile drumului minim', () => {
  const nume = [...FUNCTII.matchAll(/create or replace function public\.(\w+)\(/g)].map((m) => m[1])
  const corp = (f: string) => FUNCTII.split(`function public.${f}(`)[1].split('$f$;')[0]

  it('sunt patru, security definer, cu search_path gol, legate de ferma mea și fără drept pentru public și anon', () => {
    expect(nume).toEqual(['recoltari_pentru_module', 'aplicari_pentru_module', 'setari_pentru_module', 'produse_pentru_comenzi'])
    expect(FUNCTII.match(/security definer set search_path = ''/g)).toHaveLength(nume.length)
    for (const f of nume) {
      expect(corp(f)).toContain('tenant_id = (select public.current_tenant_id())')
      expect(corp(f)).toContain('public.operator_can_')
      expect(FUNCTII).toContain(`revoke execute on function public.${f}() from public, anon;`)
      expect(FUNCTII).toContain(`grant execute on function public.${f}() to authenticated, service_role;`)
      expect(anulare('functii')).toContain(`drop function if exists public.${f}();`)
    }
    expect(FUNCTII).not.toMatch(/\b(alter|create|drop)\s+policy\b/i)
  })

  it('nu dau bani, persoane, doze, coordonate sau prețul produsului', () => {
    // În recoltări, culegătorul apare doar numărat.
    expect(corp('recoltari_pentru_module').replace('count(distinct r.culegator_id)', '')).not.toMatch(/culegator_id|valoare_munca|pret_|observatii/)
    expect(corp('aplicari_pentru_module')).not.toMatch(/doza|cantitate|observatii|a\.operator|meteo|created_by/)
    expect(corp('setari_pentru_module')).not.toMatch(/extrasezon|acasa/)
    expect(corp('setari_pentru_module').replace(/s\.latitudine_default is not null and s\.longitudine_default is not null/, '')).not.toMatch(/latitudine|longitudine/)
    expect(corp('produse_pentru_comenzi')).not.toMatch(/pret|descriere|poza|association/)
  })

  it('fixtura testelor unitare e generată din aceste funcții (altfel: docs/redesign/rls/proba-48-local.mjs)', () => {
    const fixtura = JSON.parse(citeste('src/test/fixtures/drum-minim-48.json')) as { md5_functii: string }
    expect(fixtura.md5_functii).toBe(createHash('md5').update(FUNCTII).digest('hex'))
  })
})
