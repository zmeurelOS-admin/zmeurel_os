import { describe, expect, it } from 'vitest'

import {
  estimareTotala,
  imparteRecolte,
  kgDinPlanta,
  kgPePlanta,
  progres,
  propunere,
  recoltariParcela,
  situatieEstimare,
  sugestiePauza,
  textAcoperire,
  textProgres,
  textRitm,
  textZile,
  totalEstimari,
  totalKg,
  ziToamna,
  type EstimareSezon,
} from '@/lib/parcele/estimare'

const estimare = (extra: Partial<EstimareSezon> = {}): EstimareSezon => ({
  parcela_id: 'm1',
  an: 2026,
  estimare_kg: null,
  estimare_kg_an2: null,
  estimare_kg_an1: null,
  nr_plante_sezon: null,
  data_recolta_an1: null,
  ...extra,
})
const rec = (data: string, kg: number, parcela = 'm1') => ({ parcela_id: parcela, data, kg_cal1: kg, kg_cal2: 0 })

describe('estimarea scrisă de om (promptul 44, §1)', () => {
  it('kg ↔ kg pe plantă; fără plante nu se poate', () => {
    expect(kgDinPlanta(2.5, 500)).toBe(1250)
    expect(kgPePlanta(1250, 500)).toBe(2.5)
    expect(kgDinPlanta(2.5, null)).toBeNull()
    expect(kgPePlanta(1250, 0)).toBeNull()
  })

  it('totalul: cel scris, altfel suma lăstarilor doar când sunt amândoi', () => {
    expect(estimareTotala(estimare({ estimare_kg: 1800 }))).toBe(1800)
    expect(estimareTotala(estimare({ estimare_kg_an2: 700, estimare_kg_an1: 1100 }))).toBe(1800)
    expect(estimareTotala(estimare({ estimare_kg_an2: 700 }))).toBeNull()
    expect(estimareTotala(null)).toBeNull()
  })
})

describe('propunerea din anul trecut', () => {
  it('kg pe plantă de atunci × plantele de acum', () => {
    expect(propunere({ kgAnTrecut: 304.8, planteAnTrecut: 400, planteAcum: 450 })).toEqual({
      kg: 342.9,
      kgPePlanta: 0.76,
      planteAnTrecut: 400,
      cuPlanteDeAzi: false,
    })
  })

  it('fără plante ținute minte: cele de azi, spus', () => {
    expect(propunere({ kgAnTrecut: 1799.98, planteAnTrecut: null, planteAcum: 500 })).toMatchObject({ kg: 1799.98, kgPePlanta: 3.6, cuPlanteDeAzi: true })
  })

  it('parcelă fără plante: kg de anul trecut; fără istoric: nimic', () => {
    expect(propunere({ kgAnTrecut: 100, planteAnTrecut: null, planteAcum: null })).toMatchObject({ kg: 100, kgPePlanta: null })
    expect(propunere({ kgAnTrecut: 0, planteAnTrecut: 500, planteAcum: 500 })).toBeNull()
  })
})

describe('cele două recolte', () => {
  const stadiu = (cohort: string, stadiu: string, data_observata: string) => ({ cohort, stadiu, data_observata })

  it('ziua pusă de om câștigă; altfel prima coacere notată pe lăstarul de an 1', () => {
    const stadii = [stadiu('floricane', 'parga', '2026-06-01'), stadiu('primocane', 'maturitate', '2026-08-20'), stadiu('primocane', 'parga', '2026-08-12')]
    expect(ziToamna({ an: 2026, mod: 'an1_an2', estimare: estimare({ data_recolta_an1: '2026-08-11' }), stadii })).toEqual({ zi: '2026-08-11', sursa: 'pusa' })
    expect(ziToamna({ an: 2026, mod: 'an1_an2', estimare: null, stadii })).toEqual({ zi: '2026-08-12', sursa: 'stadiu' })
  })

  it('fără zi și fără stadiu pe an 1, sau parcelă cu un singur lăstar: nedespărțit', () => {
    expect(ziToamna({ an: 2026, mod: 'an1_an2', estimare: null, stadii: [stadiu('floricane', 'parga', '2026-06-01')] })).toBeNull()
    expect(ziToamna({ an: 2026, mod: 'an1', estimare: estimare({ data_recolta_an1: '2026-08-11' }), stadii: [] })).toBeNull()
    expect(ziToamna({ an: 2027, mod: 'an1_an2', estimare: null, stadii: [stadiu('primocane', 'parga', '2026-08-12')] })).toBeNull()
  })

  it('pauza de cel puțin 7 zile între iulie și septembrie e doar o sugestie', () => {
    const zile = ['2026-06-16', '2026-06-30', '2026-07-30', '2026-07-31', '2026-08-11', '2026-08-12'].map((data) => ({ data }))
    expect(sugestiePauza(zile, 2026)).toEqual({ zi: '2026-07-30', pauza: 30 })
    expect(sugestiePauza([{ data: '2026-07-20' }, { data: '2026-07-31' }, { data: '2026-08-11' }, { data: '2026-08-12' }], 2026)).toEqual({ zi: '2026-07-31', pauza: 11 })
    expect(sugestiePauza([{ data: '2026-07-01' }, { data: '2026-07-04' }], 2026)).toBeNull()
    expect(sugestiePauza([{ data: '2026-05-01' }, { data: '2026-06-30' }], 2026)).toBeNull()
  })

  it('împărțirea: înainte de zi = an 2, din zi = an 1', () => {
    const { an2, an1 } = imparteRecolte([rec('2026-07-01', 10), rec('2026-08-11', 20), rec('2026-09-01', 30)], '2026-08-11')
    expect(totalKg(an2)).toBe(10)
    expect(totalKg(an1)).toBe(50)
  })
})

describe('progresul și ritmul', () => {
  const recoltari = [rec('2026-06-20', 897.86), rec('2026-09-04', 100), rec('2026-09-10', 47.7), rec('2026-09-20', 500)]

  it('exemplul din plan: 10 septembrie, Maravilla 1', () => {
    const p = progres({ estimat: 1800, recoltari, azi: '2026-09-10' })
    expect(p).toMatchObject({ recoltat: 1045.56, procent: 58, kgPeZi: 21.1, ramas: 754.44, zile: 36, peste: 0 })
    expect(textProgres(p)).toBe('Recoltat 1.046 din ~1.800 kg (58 %)')
    expect(textRitm(p)).toBe('În ultimele 7 zile: 21 kg pe zi. La ritmul ăsta, încă ~754 kg ar ține cam 36 de zile.')
  })

  it('nimic cules în ultimele 7 zile: fără ritm; peste estimare: spus', () => {
    expect(textRitm(progres({ estimat: 1800, recoltari: [rec('2026-06-20', 100)], azi: '2026-09-10' }))).toBeNull()
    expect(textRitm(progres({ estimat: 50, recoltari: [rec('2026-09-10', 100)], azi: '2026-09-10' }))).toBe('Ai trecut de estimare cu 50 kg.')
    expect(textRitm(progres({ estimat: 100, recoltari: [rec('2026-09-10', 100)], azi: '2026-09-10' }))).toBe('Ai ajuns la estimare.')
  })

  it('„de” la zile', () => {
    expect([1, 5, 19, 20, 36, 101, 119, 120].map(textZile)).toEqual(['1 zi', '5 zile', '19 zile', '20 de zile', '36 de zile', '101 zile', '119 zile', '120 de zile'])
  })

  it('recoltările parcelei: doar anul cerut, până la ziua cerută', () => {
    const toate = [rec('2025-07-01', 1), rec('2026-07-01', 2), rec('2026-12-01', 4), rec('2026-07-01', 8, 'm2')]
    expect(totalKg(recoltariParcela(toate, 'm1', 2026))).toBe(6)
    expect(totalKg(recoltariParcela(toate, 'm1', 2026, '2026-08-01'))).toBe(2)
  })
})

describe('mai multe parcele', () => {
  it('doar cele cu estimare intră la kg și la estimare', () => {
    const total = totalEstimari({
      parcele: [{ id: 'm1' }, { id: 'm2' }, { id: 'm3' }],
      estimari: [estimare({ estimare_kg: 1000 }), estimare({ parcela_id: 'm2', estimare_kg: 500 }), estimare({ parcela_id: 'm3', an: 2025, estimare_kg: 500 })],
      recoltari: [rec('2026-07-01', 600), rec('2026-07-01', 150, 'm2'), rec('2026-07-01', 999, 'm3')],
      azi: '2026-08-01',
    })
    expect(total).toEqual({ recoltat: 750, estimat: 1500, procent: 50, cuEstimare: 2, parcele: 3 })
    expect(textAcoperire(total!)).toBe('pe 2 din 3 parcele')
    expect(textAcoperire({ cuEstimare: 3, parcele: 3 })).toBeNull()
  })

  it('nicio estimare: nimic', () => {
    expect(totalEstimari({ parcele: [{ id: 'm1' }], estimari: [], recoltari: [], azi: '2026-08-01' })).toBeNull()
  })
})

describe('situația parcelei pe fișă', () => {
  const recoltari = [rec('2025-07-01', 722.09), rec('2025-08-11', 1077.89), rec('2026-07-01', 700), rec('2026-09-05', 100), rec('2026-09-05', 999, 'm2')]
  const baza = { parcela: { id: 'm1', nr_plante: 500 }, azi: '2026-09-10', mod: 'an1_an2' as const, stadii: [], recoltari, vedeRecoltari: true }

  it('pe lăstari: progres doar cu ziua de toamnă; propunerea pe lăstari din anul trecut despărțit', () => {
    const rand = estimare({ estimare_kg_an2: 800, estimare_kg_an1: 1200, data_recolta_an1: '2026-08-11' })
    const trecut = estimare({ an: 2025, data_recolta_an1: '2025-08-11', nr_plante_sezon: 400 })
    const s = situatieEstimare({ ...baza, estimari: [rand, trecut] })
    expect(s.total).toBe(2000)
    expect(s.progres).toMatchObject({ recoltat: 800, procent: 40 })
    expect(s.lastari.map((l) => [l.lastar, l.progres?.recoltat])).toEqual([['an2', 700], ['an1', 100]])
    expect(s.propunere).toMatchObject({ kg: 2249.98, planteAnTrecut: 400, cuPlanteDeAzi: false })
    expect(s.propunereLastari?.an2?.kg).toBe(902.61)
    expect(s.anTrecut.sugestie).toBeNull()

    const faraZi = situatieEstimare({ ...baza, estimari: [estimare({ estimare_kg_an2: 800 })] })
    expect(faraZi.total).toBeNull()
    expect(faraZi.lastari).toEqual([{ lastar: 'an2', estimat: 800, progres: null }])
    expect(faraZi.anTrecut.sugestie).toEqual({ zi: '2025-08-11', pauza: 41 })
  })

  it('fără drept pe Recoltări: estimarea se vede, progresul și propunerea nu', () => {
    const s = situatieEstimare({ ...baza, vedeRecoltari: false, estimari: [estimare({ estimare_kg: 1800 })] })
    expect(s.total).toBe(1800)
    expect(s.progres).toBeNull()
    expect(s.propunere).toBeNull()
  })
})
