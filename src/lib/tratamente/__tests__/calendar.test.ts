import { describe, expect, it } from 'vitest'

import { calendarTratamente, tipPunct } from '@/lib/tratamente/calendar'
import type { RandJurnal } from '@/lib/tratamente/jurnal'

const rand = (key: string, zi: string | null, parcelaIds: string[], extra: Partial<RandJurnal> = {}): RandJurnal => ({
  key,
  stare: 'facut',
  tip: 'stropire',
  zi,
  parcelaIds,
  produse: [],
  pauza: null,
  importat: false,
  aplicari: [],
  lotId: null,
  createdAt: `${zi ?? '2026-01-01'}T08:00:00Z`,
  ...extra,
})

describe('calendarTratamente (promptul 36, §A3)', () => {
  it('tipul punctului: stropire, fertirigare / la sol, planificat (oricare tip)', () => {
    expect(tipPunct({ stare: 'facut', tip: 'stropire' })).toBe('stropire')
    expect(tipPunct({ stare: 'facut', tip: 'altele' })).toBe('stropire')
    expect(tipPunct({ stare: 'facut', tip: 'fertirigare' })).toBe('sol')
    expect(tipPunct({ stare: 'facut', tip: 'sol' })).toBe('sol')
    expect(tipPunct({ stare: 'planificat', tip: 'fertirigare' })).toBe('planificat')
  })

  it('săptămânile: de la cel târziu 1 martie până la azi + 4 săptămâni; săptămâna curentă marcată', () => {
    const cal = calendarTratamente([rand('a', '2026-05-06', ['p1'])], { azi: '2026-06-10', an: 2026, ordineParcele: ['p1'] })
    expect(cal.saptamani[0]?.start).toBe('2026-02-23') // lunea săptămânii cu 1 martie (duminică)
    expect(cal.saptamani.at(-1)?.start).toBe('2026-07-06') // 8 iunie + 4 săptămâni
    expect(cal.saptamani.filter((s) => s.curenta).map((s) => s.start)).toEqual(['2026-06-08'])
    // Toate sunt lunea, la 7 zile.
    expect(cal.saptamani.every((s, i, toate) => i === 0 || Date.parse(s.start) - Date.parse(toate[i - 1]!.start) === 7 * 86_400_000)).toBe(true)
  })

  it('o aplicare înainte de martie trage începutul mai devreme; una târzie trage sfârșitul', () => {
    const cal = calendarTratamente([rand('a', '2026-02-10', ['p1']), rand('b', '2026-10-20', ['p1'])], { azi: '2026-06-10', an: 2026, ordineParcele: ['p1'] })
    expect(cal.saptamani[0]?.start).toBe('2026-02-09')
    expect(cal.saptamani.at(-1)?.start).toBe('2026-10-19')
  })

  it('granițele anului: doar aplicările din an, fără săptămâni din anul următor', () => {
    const cal = calendarTratamente([rand('a', '2025-12-30', ['p1']), rand('b', '2026-12-30', ['p1'])], { azi: '2026-12-29', an: 2026, ordineParcele: ['p1'] })
    expect(cal.saptamani.at(-1)?.start).toBe('2026-12-28')
    const chei = cal.randuri.flatMap((r) => r.celule.flat().flatMap((p) => p.chei))
    expect(chei).toEqual(['b'])
  })

  it('o aplicare pe mai multe parcele apare pe fiecare; parcelele în ordinea din Parcele, doar cele cu aplicări', () => {
    const cal = calendarTratamente([rand('a', '2026-05-06', ['p2', 'p1'])], { azi: '2026-06-10', an: 2026, ordineParcele: ['p1', 'p3', 'p2'] })
    expect(cal.randuri.map((r) => r.parcelaId)).toEqual(['p1', 'p2'])
    const index = cal.saptamani.findIndex((s) => s.start === '2026-05-04')
    expect(cal.randuri[0]?.celule[index]).toEqual([{ tip: 'stropire', chei: ['a'] }])
    expect(cal.randuri[1]?.celule[index]).toEqual([{ tip: 'stropire', chei: ['a'] }])
  })

  it('mai multe în aceeași celulă: un punct pe tip, cu toate cheile, în ordinea stropire · sol · planificat', () => {
    const cal = calendarTratamente(
      [
        rand('pl', '2026-06-12', ['p1'], { stare: 'planificat' }),
        rand('f', '2026-06-09', ['p1'], { tip: 'fertirigare' }),
        rand('s2', '2026-06-11', ['p1']),
        rand('s1', '2026-06-08', ['p1']),
      ],
      { azi: '2026-06-10', an: 2026, ordineParcele: ['p1'] },
    )
    const index = cal.saptamani.findIndex((s) => s.curenta)
    expect(cal.randuri[0]?.celule[index]).toEqual([
      { tip: 'stropire', chei: ['s1', 's2'] },
      { tip: 'sol', chei: ['f'] },
      { tip: 'planificat', chei: ['pl'] },
    ])
  })

  it('fără dată sau fără aplicări: niciun rând', () => {
    const cal = calendarTratamente([rand('a', null, ['p1'])], { azi: '2026-06-10', an: 2026, ordineParcele: ['p1'] })
    expect(cal.randuri).toEqual([])
    expect(cal.saptamani.length).toBeGreaterThan(0)
  })
})
