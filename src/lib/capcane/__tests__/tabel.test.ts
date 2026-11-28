import { describe, expect, it } from 'vitest'

import type { GrupCapcane, StareGrup } from '@/lib/capcane'
import { randuriTabelCapcane } from '@/lib/capcane/tabel'

const grup = (id: string, parcela: string, extra: Partial<GrupCapcane> = {}): GrupCapcane => ({
  id,
  parcela_id: parcela,
  tip: 'drosophila',
  nr_bucati: 3,
  data_montare: '2026-06-01',
  data_urmatoarea_verificare: null,
  interval_verificare_zile: 7,
  interval_atractant_zile: null,
  data_schimb_atractant: null,
  status: 'activa',
  observatii: null,
  foto_url: null,
  ...extra,
})

describe('randuriTabelCapcane (promptul 36, §A2)', () => {
  const nume = new Map([
    ['p1', 'Maravilla 2'],
    ['p2', 'Maravilla 10'],
  ])

  it('activele întâi, după parcelă (cu numere în ordine), cu starea din listă', () => {
    const stare = new Map<string, StareGrup>([['g2', { ultimaVerificare: '2026-06-20', capturiSaptamana: 7, capturiUltima: 4, pestePrag: true }]])
    const randuri = randuriTabelCapcane([grup('g1', 'p2'), grup('g2', 'p1'), grup('g3', 'p1', { status: 'scoasa' })], stare, nume)
    expect(randuri.map((r) => r.id)).toEqual(['g2', 'g1', 'g3'])
    expect(randuri[0]).toMatchObject({ parcela: 'Maravilla 2', tip: 'Drosophila', bucati: 3, ultimaVerificare: '2026-06-20', capturiSaptamana: 7, pestePrag: true })
    expect(randuri[1]).toMatchObject({ ultimaVerificare: null, capturiSaptamana: null, pestePrag: false })
  })

  it('un grup scos nu e „peste prag”, chiar dacă ultima săptămână a fost', () => {
    const stare = new Map<string, StareGrup>([['g1', { ultimaVerificare: '2026-06-20', capturiSaptamana: 9, capturiUltima: 9, pestePrag: true }]])
    expect(randuriTabelCapcane([grup('g1', 'p1', { status: 'scoasa' })], stare, nume)[0]?.pestePrag).toBe(false)
  })

  it('parcelă necunoscută: „Parcelă”', () => {
    expect(randuriTabelCapcane([grup('g1', 'pX')], new Map(), nume)[0]?.parcela).toBe('Parcelă')
  })
})
