import { describe, expect, it } from 'vitest'

import { apaLaHa, cineANotat, fisaAplicare, stadiuAplicare, textDoza, textSezon } from '../fisa-aplicare'
import { randuriDinAplicari } from '../jurnal'
import type { AplicareProdusRow, AplicareRow } from '../model'

const produs = (extra: Partial<AplicareProdusRow> = {}): AplicareProdusRow => ({
  id: 'ap1',
  ordine: 1,
  produs_id: 'switch',
  produs_nume_manual: null,
  produs_nume_snapshot: 'Switch 62.5 WG',
  substanta_activa_snapshot: null,
  tip_snapshot: 'fungicid',
  frac_irac_snapshot: 'FRAC 9+12',
  phi_zile_snapshot: 7,
  doza_ml_per_hl: 100,
  doza_l_per_ha: null,
  cantitate_totala: 500,
  unitate_cantitate: 'g',
  cantitate_text: null,
  ...extra,
})

const aplicare = (extra: Partial<AplicareRow> = {}): AplicareRow => ({
  id: 'a1',
  parcela_id: 'p1',
  status: 'aplicata',
  data_planificata: null,
  data_aplicata: '2026-06-03T08:00:00Z',
  metoda_aplicare: 'foliar',
  tip_interventie: 'fungicid',
  sursa: 'manual',
  observatii: null,
  created_at: '2026-06-03T08:00:00Z',
  produs_id: null,
  produs_nume_manual: null,
  doza_ml_per_hl: null,
  doza_l_per_ha: null,
  meteo_snapshot: null,
  produs: null,
  produse: [produs()],
  ...extra,
})

const parcele = [{ id: 'p1', suprafata_m2: 5000, cultura: 'Zmeură' }]
const cine = { userId: 'u-eu', esteOperator: false, ownerUserId: null, numeMembri: new Map([['u-ion', 'Ion']]) }

describe('fișa aplicării pe desktop (promptul 39, §1)', () => {
  it('apa la ha: din doza la 100 l și cantitatea folosită, pe suprafață', () => {
    // 500 g / 100 g la 100 l = 500 l de soluție pe 0,5 ha = 1000 l/ha.
    expect(apaLaHa([aplicare()], parcele)).toBe(1000)
  })

  it('apa la ha: „—” fără doză la 100 l sau fără suprafață', () => {
    expect(apaLaHa([aplicare({ produse: [produs({ doza_ml_per_hl: null, doza_l_per_ha: 1 })] })], parcele)).toBeNull()
    expect(apaLaHa([aplicare()], [{ id: 'p1', suprafata_m2: null }])).toBeNull()
  })

  it('stadiul: cel notat pe aplicare, altfel stadiul parcelei din ziua aplicării', () => {
    const notat = stadiuAplicare([aplicare({ stadiu_la_aplicare: 'inflorit' })], '2026-06-03', [], parcele)
    expect(notat).toBeTruthy()
    const dinFisa = stadiuAplicare([aplicare()], '2026-06-03', [{ parcela_id: 'p1', stadiu: 'inflorit', data_observata: '2026-05-28' }], parcele)
    expect(dinFisa).toBe(notat)
    expect(stadiuAplicare([aplicare()], '2026-06-03', [{ parcela_id: 'p1', stadiu: 'inflorit', data_observata: '2026-06-10' }], parcele)).toBeNull()
  })

  it('cine: „Tu”, numele din Echipa la proprietar, „Proprietarul” / „Un coleg” la operator', () => {
    expect(cineANotat('u-eu', cine)).toBe('Tu')
    expect(cineANotat('u-ion', cine)).toBe('Ion')
    const operator = { userId: 'u-ion', esteOperator: true, ownerUserId: 'u-sef', numeMembri: new Map<string, string>() }
    expect(cineANotat('u-sef', operator)).toBe('Proprietarul')
    expect(cineANotat('u-altul', operator)).toBe('Un coleg')
    expect(cineANotat(null, cine)).toBeNull()
  })

  it('doza: la 100 l, la ha, pe plantă', () => {
    expect(textDoza(produs())).toBe('100 g / 100 l')
    expect(textDoza(produs({ doza_ml_per_hl: null, doza_l_per_ha: 1.5, unitate_cantitate: 'ml' }))).toBe('1,5 l / ha')
    expect(textDoza(produs({ doza_ml_per_hl: null, cantitate_totala: null, doza_g_per_planta: 2 }))).toBe('2 g/pl')
  })

  it('pe sezon: a N-a din maximul de pe etichetă, în anul aplicării, până la ea', () => {
    const catalog = new Map([['switch', { nr_max_aplicari_per_sezon: 3, interval_min_aplicari_zile: 7 }]])
    const toate = [aplicare({ id: 'v', data_aplicata: '2026-05-10T08:00:00Z' }), aplicare(), aplicare({ id: 'dupa', data_aplicata: '2026-07-01T08:00:00Z' })]
    expect(textSezon(produs(), [aplicare()], '2026-06-03', toate, catalog)).toBe('a 2-a din 3 pe sezon')
    expect(textSezon(produs({ produs_id: null }), [aplicare()], '2026-06-03', toate, catalog)).toBeNull()
  })

  it('grila, produsele cu magazia și nota, din rândul jurnalului', () => {
    const rand = randuriDinAplicari([aplicare({ created_by: 'u-ion', observatii: 'vânt slab' })])[0]
    const fisa = fisaAplicare({
      rand,
      numeParcele: new Map([['p1', 'Maravilla']]),
      parcele,
      iesiri: [{ aplicare_produs_id: 'ap1', produs_id: 'switch', cantitate: 0.5, unitate: 'kg' }],
      stoc: [{ produs_id: 'switch', stoc: 1.5, unitate: 'kg' }],
      aplicari: [aplicare()],
      catalog: new Map(),
      stadii: [],
      cine,
    })
    const grila = Object.fromEntries(fisa.grila.map((element) => [element.cheie, element.valoare]))
    expect(grila).toMatchObject({ tip: 'Stropire', metoda: 'Foliar (stropire)', parcele: 'Maravilla', apa: '~1.000 l/ha', cine: 'Ion', stadiu: '—' })
    expect(fisa.produse).toHaveLength(1)
    expect(fisa.produse[0]).toMatchObject({ produs: 'Switch 62.5 WG', doza: '100 g / 100 l' })
    expect(fisa.produse[0].magazie).toContain('rămân')
    expect(fisa.nota).toBe('vânt slab')
    expect(fisa.dinPlan).toBeNull()
  })

  it('fără magazie: „—”', () => {
    const rand = randuriDinAplicari([aplicare()])[0]
    const fisa = fisaAplicare({ rand, numeParcele: new Map(), parcele, iesiri: [], stoc: null, aplicari: [], catalog: new Map(), stadii: [], cine })
    expect(fisa.produse[0].magazie).toBe('—')
  })
})
