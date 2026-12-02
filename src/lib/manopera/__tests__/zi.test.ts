import { describe, expect, it } from 'vitest'

import {
  MARCAJ_MANOPERA,
  cheieManoperaZi,
  esteRandManopera,
  planManoperaZi,
  zileManoperaGresite,
  type CheltuialaManopera,
} from '@/lib/manopera/zi'

const vechi = (id: string, data: string, suma: number, created_at: string): CheltuialaManopera => ({
  id,
  data,
  categorie: 'Manoperă cules',
  descriere: `${MARCAJ_MANOPERA} Manoperă cules ${data}`,
  suma_lei: suma,
  auto_cheie: null,
  created_at,
})

describe('manopera pe zi (promptul 38-financiar, §2)', () => {
  it('cheia zilei', () => {
    expect(cheieManoperaZi('2026-07-14T10:00:00Z')).toBe('manopera:2026-07-14')
  })

  it('recunoaște rândurile automate, nu și o cheltuială de mână cu aceeași categorie', () => {
    expect(esteRandManopera({ categorie: 'Manoperă cules', descriere: `${MARCAJ_MANOPERA} x`, auto_cheie: null })).toBe(true)
    expect(esteRandManopera({ categorie: 'Altceva', descriere: null, auto_cheie: 'manopera:2026-07-14' })).toBe(true)
    expect(esteRandManopera({ categorie: 'Manoperă cules', descriere: 'plătit în mână', auto_cheie: null })).toBe(false)
  })

  it('o zi cu munca 0: niciun rând, cele automate pleacă', () => {
    const plan = planManoperaZi(
      '2026-07-14',
      [{ data: '2026-07-14', valoare_munca_lei: 0 }],
      [vechi('x', '2026-07-14', 50, '2026-07-14T08:00:00Z')],
    )
    expect(plan).toEqual({ suma: 0, pastrat: null, sterse: ['x'], creeaza: false })
  })

  it('dublurile: rămâne rândul cu cheie, altfel cel mai vechi', () => {
    const recoltari = [
      { data: '2026-07-14', valoare_munca_lei: 100 },
      { data: '2026-07-14', valoare_munca_lei: 52.5 },
      { data: '2026-07-15', valoare_munca_lei: 999 },
    ]
    const cuCheie: CheltuialaManopera = {
      id: 'k',
      data: '2026-07-14',
      categorie: 'Manoperă cules',
      descriere: 'Manoperă cules',
      suma_lei: 10,
      auto_cheie: 'manopera:2026-07-14',
      created_at: '2026-07-14T12:00:00Z',
    }
    const nou = vechi('nou', '2026-07-14', 152.5, '2026-07-14T11:00:00Z')
    const cel = vechi('cel', '2026-07-14', 152.5, '2026-07-14T09:00:00Z')
    expect(planManoperaZi('2026-07-14', recoltari, [nou, cuCheie, cel])).toEqual({
      suma: 152.5,
      pastrat: 'k',
      sterse: ['cel', 'nou'],
      creeaza: false,
    })
    expect(planManoperaZi('2026-07-14', recoltari, [nou, cel])).toEqual({
      suma: 152.5,
      pastrat: 'cel',
      sterse: ['nou'],
      creeaza: false,
    })
  })

  it('ziua fără rând: se creează unul; o cheltuială de mână nu se atinge', () => {
    const deMana: CheltuialaManopera = {
      id: 'm',
      data: '2026-07-14',
      categorie: 'Manoperă cules',
      descriere: 'avans',
      suma_lei: 200,
    }
    expect(planManoperaZi('2026-07-14', [{ data: '2026-07-14', valoare_munca_lei: 80 }], [deMana])).toEqual({
      suma: 80,
      pastrat: null,
      sterse: [],
      creeaza: true,
    })
  })

  it('zilele greșite: lipsă, altă sumă, cheltuială fără recoltări', () => {
    const recoltari = [
      { data: '2026-07-10', valoare_munca_lei: 100 },
      { data: '2026-07-11', valoare_munca_lei: 50 },
      { data: '2026-10-13', valoare_munca_lei: 252.5 },
      { data: '2026-07-12', valoare_munca_lei: 30 },
    ]
    const cheltuieli = [
      vechi('a', '2026-07-11', 40, '2026-07-11T10:00:00Z'),
      vechi('b', '2026-07-12', 30, '2026-07-12T10:00:00Z'),
      vechi('c', '2026-10-13', 67.5, '2026-10-13T10:00:00Z'),
      vechi('d', '2026-10-14', 185, '2026-10-14T10:00:00Z'),
    ]
    expect(zileManoperaGresite(recoltari, cheltuieli)).toEqual([
      { zi: '2026-07-10', munca: 100, cheltuiala: 0, stare: 'lipsa' },
      { zi: '2026-07-11', munca: 50, cheltuiala: 40, stare: 'diferita' },
      { zi: '2026-10-13', munca: 252.5, cheltuiala: 67.5, stare: 'diferita' },
      { zi: '2026-10-14', munca: 0, cheltuiala: 185, stare: 'fara_recoltari' },
    ])
  })
})
