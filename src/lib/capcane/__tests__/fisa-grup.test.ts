import { describe, expect, it } from 'vitest'

import { grilaGrupCapcane, randuriVerificari } from '../fisa-grup'
import type { GrupCapcane, VerificareCapcana } from '../model'
import { totaluriPeSaptamana } from '../saptamani'

const grup = (extra: Partial<GrupCapcane> = {}): GrupCapcane => ({
  id: 'g1',
  parcela_id: 'p1',
  tip: 'drosophila',
  nr_bucati: 3,
  data_montare: '2026-06-01',
  data_urmatoarea_verificare: '2026-06-12',
  interval_verificare_zile: 7,
  interval_atractant_zile: 14,
  data_schimb_atractant: null,
  status: 'activa',
  observatii: null,
  foto_url: null,
  ...extra,
})

const verificare = (data: string, capturi: number, nr: number, extra: Partial<VerificareCapcana> = {}): VerificareCapcana => ({
  id: `${data}-${nr}`,
  grup_id: 'g1',
  data,
  capcana_nr: nr,
  capturi,
  atractant_schimbat: false,
  observatii: null,
  foto_url: null,
  ...extra,
})

describe('fișa grupului de capcane pe desktop (promptul 39, §1)', () => {
  it('grila: următoarea verificare, atractantul și pragul', () => {
    const grila = Object.fromEntries(
      grilaGrupCapcane({ grup: grup(), parcela: 'Maravilla', prag: { prag: 1, doar_in_coacere: true }, azi: '2026-06-11' }).map((e) => [e.cheie, e]),
    )
    expect(grila.parcela.valoare).toBe('Maravilla')
    expect(grila.bucati.valoare).toBe('3')
    expect(grila.urmatoarea.valoare).toBe('Mâine · la 7 zile')
    expect(grila.urmatoarea.ton).toBeUndefined()
    // Montate pe 1.06, atractant la 14 zile = 15.06.
    expect(grila.atractant.valoare).toBe('Luni 15.06')
    expect(grila.prag.valoare).toBe('1 captură / capcană / săptămână, în coacere')
  })

  it('grila: verificarea întârziată e de avertizare; grupul scos n-are scadențe', () => {
    const intarziat = grilaGrupCapcane({ grup: grup(), parcela: 'X', prag: null, azi: '2026-06-14' })
    expect(intarziat.find((e) => e.cheie === 'urmatoarea')?.ton).toBe('avertizare')
    const scos = grilaGrupCapcane({ grup: grup({ status: 'scoasa' }), parcela: 'X', prag: null, azi: '2026-06-14' })
    expect(scos.find((e) => e.cheie === 'urmatoarea')?.valoare).toBe('Scoase')
    expect(scos.find((e) => e.cheie === 'atractant')?.valoare).toBe('—')
    expect(scos.find((e) => e.cheie === 'prag')?.valoare).toBe('fără prag')
  })

  it('verificările pe zile, cele mai noi întâi, cu capturile pe capcană și „peste prag” pe săptămâna lor', () => {
    const verificari = [
      verificare('2026-06-03', 0, 1),
      verificare('2026-06-03', 1, 2),
      verificare('2026-06-10', 2, 2, { atractant_schimbat: true }),
      verificare('2026-06-10', 3, 1, { observatii: 'larve' }),
    ]
    const saptamani = totaluriPeSaptamana(verificari)
    const randuri = randuriVerificari(verificari, saptamani, saptamani.map((s) => (s.capturi ?? 0) >= 3))
    expect(randuri.map((r) => r.zi)).toEqual(['2026-06-10', '2026-06-03'])
    expect(randuri[0]).toMatchObject({ capturi: '5 capturi', peCapcana: '3, 2', pestePrag: true, detalii: 'atractant schimbat · larve' })
    expect(randuri[1]).toMatchObject({ capturi: '1 captură', peCapcana: '0, 1', pestePrag: false, detalii: null })
  })
})
