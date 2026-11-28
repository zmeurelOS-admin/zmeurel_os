import { describe, expect, it } from 'vitest'

import type { StocProdus } from '@/lib/magazie/stoc'
import { coloaneTabelMagazie, randuriTabelMagazie } from '@/lib/magazie/tabel'

const produs = (id: string, nume: string, extra: Partial<StocProdus> = {}): StocProdus => ({
  produs_id: id,
  nume,
  tip: 'fungicid',
  unitate: 'l',
  stoc: 2,
  prag: 1,
  doza_ultima: null,
  aplicari_ramase: null,
  pe_terminate: false,
  pret_mediu: 50,
  valoare: 100,
  ultima_miscare: null,
  ...extra,
})

describe('tabelul Magaziei (promptul 36, §A2)', () => {
  const stoc = [produs('a', 'Switch'), produs('b', 'Ampelos', { pe_terminate: true, stoc: 0.2, valoare: 10 }), produs('c', 'Bellis')]

  it('pe terminate întâi, apoi după nume', () => {
    expect(randuriTabelMagazie(stoc, { esteProprietar: true }).map((r) => r.produs)).toEqual(['Ampelos', 'Bellis', 'Switch'])
  })

  it('proprietarul vede valoarea; operatorul nu (nici coloana, nici cifra)', () => {
    expect(randuriTabelMagazie(stoc, { esteProprietar: true })[0]?.valoare).toBe(10)
    expect(randuriTabelMagazie(stoc, { esteProprietar: false }).every((r) => r.valoare === null)).toBe(true)
    expect(coloaneTabelMagazie({ esteProprietar: true })).toContain('valoare')
    expect(coloaneTabelMagazie({ esteProprietar: false })).not.toContain('valoare')
  })

  it('păstrează unitatea, pragul și „pe terminate”', () => {
    expect(randuriTabelMagazie(stoc, { esteProprietar: false })[0]).toMatchObject({ id: 'b', stoc: 0.2, unitate: 'l', prag: 1, peTerminate: true })
  })
})
