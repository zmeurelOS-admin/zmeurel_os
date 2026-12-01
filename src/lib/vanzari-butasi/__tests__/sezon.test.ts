import { describe, expect, it } from 'vitest'

import {
  alegereSezonDinAdresa,
  anSezonComanda,
  comenziInSezon,
  inceputSezonButasi,
  ramasDinSezoaneleTrecute,
  sezonPentruZi,
  sezoaneDisponibile,
  sumarSezonButasi,
  textDinSezonulTrecut,
} from '../sezon'

const lei = (n: number) => `${n.toLocaleString('ro-RO')} lei`

const comanda = (id: string, data_comanda: string, extra: Partial<{ status: string; total_lei: number; avans_suma: number }> = {}) => ({
  id,
  data_comanda,
  created_at: `${data_comanda}T10:00:00Z`,
  status: extra.status ?? 'noua',
  total_lei: extra.total_lei ?? 100,
  avans_suma: extra.avans_suma ?? 0,
})

describe('sezonul de butași (promptul 37, §4)', () => {
  it('începe la 1 octombrie, sau mai devreme la „Da, începem” din anul acela', () => {
    expect(inceputSezonButasi(2026, '2026-08-20')).toBe('2026-08-20')
    // Apăsat după 1 octombrie: sezonul rămâne de la 1 octombrie (comenzile vin deja din toamnă).
    expect(inceputSezonButasi(2026, '2026-11-21')).toBe('2026-10-01')
    // Confirmarea e din alt an: anul cerut merge pe 1 octombrie.
    expect(inceputSezonButasi(2025, '2026-08-20')).toBe('2025-10-01')
    expect(inceputSezonButasi(2026, null)).toBe('2026-10-01')
  })

  it('fără „Da, începem” (ferme noi, demo-uri): 1 octombrie', () => {
    expect(sezonPentruZi('2026-09-30', null).eticheta).toBe('2025–2026')
    expect(sezonPentruZi('2026-10-01', null).eticheta).toBe('2026–2027')
    expect(sezonPentruZi('2026-11-30', undefined).eticheta).toBe('2026–2027')
  })

  it('cu extrasezonul pornit devreme (20 august): sezonul nou începe atunci', () => {
    expect(sezonPentruZi('2026-08-10', '2026-08-20').an).toBe(2025)
    expect(sezonPentruZi('2026-08-20', '2026-08-20').an).toBe(2026)
  })

  it('ferma lui Andrei (citit, nu scris): „Da, începem” pe 21 noiembrie 2026, comenzile din 17–18 noiembrie sunt în 2026–2027', () => {
    const inceput = '2026-11-21'
    const noiembrie = [
      comanda('ilie', '2026-11-17', { status: 'noua', total_lei: 900 }),
      comanda('puiu', '2026-11-18', { status: 'livrata', total_lei: 275, avans_suma: 275 }),
      comanda('vecin', '2026-11-18', { status: 'livrata', total_lei: 200, avans_suma: 200 }),
      comanda('catalin', '2026-11-18', { status: 'noua', total_lei: 15 }),
    ]
    const februarieMartie = ['2026-02-01', '2026-02-02', '2026-02-02', '2026-02-09', '2026-03-02'].map((data, index) =>
      comanda(`v${index}`, data, { status: 'livrata', total_lei: 100, avans_suma: 100 }),
    )
    const toate = [...februarieMartie, ...noiembrie]
    const sezon = sezonPentruZi('2026-12-01', inceput).an
    expect(sezon).toBe(2026)
    expect(comenziInSezon(toate, sezon, sezon, inceput).map((c) => c.id)).toEqual(['ilie', 'puiu', 'vecin', 'catalin'])
    expect(comenziInSezon(toate, 2025, sezon, inceput)).toHaveLength(5)
    expect(textDinSezonulTrecut(ramasDinSezoaneleTrecute(toate, sezon, inceput), lei)).toBeNull()
  })

  it('o comandă din ianuarie e în sezonul trecut, una din noiembrie în cel curent, una din iulie în cel următor', () => {
    expect(anSezonComanda(comanda('a', '2026-01-15'), null)).toBe(2025)
    expect(anSezonComanda(comanda('b', '2026-11-17'), null)).toBe(2026)
    // Vara (după prima recoltare, înainte de extrasezon): sezoanele sunt lipite, iulie 2026 ține de 2025–2026.
    expect(anSezonComanda(comanda('c', '2026-07-10'), null)).toBe(2025)
    // La fel, iulie 2027 ține de 2026–2027: sezonul 2027–2028 începe abia în octombrie 2027.
    expect(anSezonComanda(comanda('d', '2027-07-10'), null)).toBe(2026)
  })

  it('cele 5 comenzi din februarie–martie 2026, încasate, cad în 2025–2026 și nu apar la „Din sezonul trecut”', () => {
    const comenzi = ['2026-02-10', '2026-02-20', '2026-03-01', '2026-03-12', '2026-03-28'].map((data, index) =>
      comanda(`f${index}`, data, { status: 'livrata', total_lei: 500, avans_suma: 500 }),
    )
    for (const item of comenzi) expect(anSezonComanda(item, null)).toBe(2025)
    const ramas = ramasDinSezoaneleTrecute(comenzi, 2026, null)
    expect(ramas.comenzi).toBe(0)
    expect(textDinSezonulTrecut(ramas, lei)).toBeNull()
  })

  it('„Din sezonul trecut”: nelivrate sau neîncasate, fără anulate; textul', () => {
    const comenzi = [
      comanda('a', '2026-03-01', { status: 'livrata', total_lei: 1000, avans_suma: 250 }),
      comanda('b', '2026-04-01', { status: 'noua', total_lei: 500, avans_suma: 0 }),
      comanda('c', '2026-04-02', { status: 'anulata', total_lei: 900 }),
      comanda('d', '2026-11-02', { status: 'noua', total_lei: 300 }),
    ]
    const ramas = ramasDinSezoaneleTrecute(comenzi, 2026, null)
    expect(ramas.ids).toEqual(['a', 'b'])
    expect(ramas.nelivrate).toBe(1)
    expect(ramas.deIncasatLei).toBe(1250)
    expect(textDinSezonulTrecut(ramas, lei)).toBe('Din sezonul trecut: 2 comenzi · 1.250 lei de încasat')
    expect(textDinSezonulTrecut({ comenzi: 1, nelivrate: 1, deIncasatLei: 0, ids: ['x'] }, lei)).toBe('Din sezonul trecut: 1 comandă nelivrată')
  })

  it('comenziInSezon: anul, „toate”, „trecute”; fără dată = sezonul curent', () => {
    const comenzi = [comanda('a', '2026-03-01'), comanda('b', '2026-11-02'), { ...comanda('c', '2026-01-01'), data_comanda: '', created_at: null }]
    expect(comenziInSezon(comenzi, 2026, 2026, null).map((c) => c.id)).toEqual(['b', 'c'])
    expect(comenziInSezon(comenzi, 2025, 2026, null).map((c) => c.id)).toEqual(['a'])
    expect(comenziInSezon(comenzi, 'toate', 2026, null)).toHaveLength(3)
    expect(comenziInSezon(comenzi, 'trecute', 2026, null).map((c) => c.id)).toEqual(['a'])
  })

  it('selectorul: sezonul curent și cele cu comenzi, cele mai noi întâi; adresa', () => {
    const comenzi = [comanda('a', '2024-11-01'), comanda('b', '2026-02-01')]
    expect(sezoaneDisponibile(comenzi, 2026, null).map((s) => s.eticheta)).toEqual(['2026–2027', '2025–2026', '2024–2025'])
    expect(alegereSezonDinAdresa(null, 2026)).toBe(2026)
    expect(alegereSezonDinAdresa('2025', 2026)).toBe(2025)
    expect(alegereSezonDinAdresa('toate', 2026)).toBe('toate')
    expect(alegereSezonDinAdresa('2030', 2026)).toBe(2026)
    expect(alegereSezonDinAdresa('abc', 2026)).toBe(2026)
  })
})

describe('caseta din Bani: sumarul sezonului de butași', () => {
  it('comenzile sezonului curent (fără anulate), încasat / de încasat și ce a rămas din trecut', () => {
    const comenzi = [
      comanda('a', '2026-11-02', { status: 'livrata', total_lei: 900, avans_suma: 900 }),
      comanda('b', '2026-11-20', { status: 'noua', total_lei: 300, avans_suma: 100 }),
      comanda('c', '2026-11-21', { status: 'anulata', total_lei: 500 }),
      comanda('d', '2026-03-01', { status: 'livrata', total_lei: 400, avans_suma: 150 }),
    ]
    expect(sumarSezonButasi(comenzi, '2026-12-01', null)).toEqual({
      sezon: { an: 2026, eticheta: '2026–2027' },
      comenzi: 2,
      livrate: 1,
      valoareLei: 1200,
      incasatLei: 1000,
      deIncasatLei: 200,
      ramasTrecutLei: 250,
    })
  })
})
