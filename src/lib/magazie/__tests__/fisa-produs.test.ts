import { describe, expect, it } from 'vitest'

import { grilaProdus, randuriMiscari, type MiscareFisa } from '../fisa-produs'
import type { StocProdus } from '../stoc'

const stoc = (extra: Partial<StocProdus> = {}): StocProdus => ({
  produs_id: 'switch',
  nume: 'Switch 62.5 WG',
  tip: 'fungicid',
  unitate: 'kg',
  stoc: 0.94,
  prag: null,
  doza_ultima: 0.06,
  aplicari_ramase: 15.6,
  pe_terminate: false,
  pret_mediu: 480,
  valoare: 451.2,
  ultima_miscare: '2026-06-03',
  ...extra,
})

const miscare = (extra: Partial<MiscareFisa>): MiscareFisa => ({
  id: 'm1',
  tip: 'intrare',
  cantitate: 1,
  data: '2026-05-20',
  pret_total_lei: 480,
  furnizor: 'Agro SRL',
  cheltuiala_id: 'c1',
  aplicare_id: null,
  metoda_aplicare: null,
  parcela_nume: null,
  nota: null,
  cantitate_aplicare: null,
  ...extra,
})

describe('fișa produsului din Magazie pe desktop (promptul 39, §1)', () => {
  it('grila: stocul, cât ajunge, pragul implicit; valoarea și prețul doar la proprietar', () => {
    const proprietar = Object.fromEntries(grilaProdus(stoc(), true).map((e) => [e.cheie, e]))
    expect(proprietar.ajunge.valoare).toBe('pentru ~16 aplicări')
    expect(proprietar.prag.valoare).toContain('implicit')
    expect(proprietar.valoare).toBeDefined()
    expect(proprietar.pret.valoare).toBe('480,00 lei/kg')
    const operator = grilaProdus(stoc({ pret_mediu: null, valoare: null }), false).map((e) => e.cheie)
    expect(operator).not.toContain('valoare')
    expect(operator).not.toContain('pret')
  })

  it('grila: stoc negativ = pericol, pe terminate = avertizare', () => {
    expect(grilaProdus(stoc({ stoc: -0.1 }), true)[0].ton).toBe('pericol')
    expect(grilaProdus(stoc({ pe_terminate: true }), true)[0].ton).toBe('avertizare')
  })

  it('mișcările: felul, cantitatea cu semn, detaliile, prețul doar la proprietar, legătura la tratament', () => {
    const miscari = [
      miscare({}),
      miscare({ id: 'm2', tip: 'iesire_tratament', cantitate: -0.06, data: '2026-06-03', pret_total_lei: null, furnizor: null, cheltuiala_id: null, aplicare_id: 'a1', metoda_aplicare: 'foliar', parcela_nume: 'Maravilla' }),
      miscare({ id: 'm3', tip: 'corectie', cantitate: 0.02, pret_total_lei: null, furnizor: null, cheltuiala_id: null, nota: '' }),
      miscare({ id: 'm4', tip: 'nescazut', cantitate: null, pret_total_lei: null, furnizor: null, cheltuiala_id: null, aplicare_id: 'a2', parcela_nume: 'Delniwa' }),
    ]
    const randuri = randuriMiscari(miscari, 'kg', true)
    expect(randuri.map((r) => r.felul)).toEqual(['Cumpărat', 'Tratament', 'Corecție', 'Nescăzut'])
    expect(randuri[0]).toMatchObject({ detalii: 'Agro SRL · la cheltuieli', pret: '480,00 lei/kg', aplicareId: null })
    expect(randuri[1]).toMatchObject({ detalii: 'Stropire · Maravilla', aplicareId: 'a1', pret: null })
    expect(randuri[1].cantitate.startsWith('−')).toBe(true)
    expect(randuri[2].detalii).toBe('„Am numărat”')
    expect(randuri[3]).toMatchObject({ cantitate: '—', aplicareId: 'a2', ton: 'avertizare' })
    expect(randuri[3].detalii).toContain('fără cantitate')
    const operator = randuriMiscari(miscari, 'kg', false)
    expect(operator[0]).toMatchObject({ detalii: 'Agro SRL', pret: null })
  })
})
