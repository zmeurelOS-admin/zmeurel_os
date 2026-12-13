import { describe, expect, it } from 'vitest'

import { aniRegistru, lunaDinRegistru, registru, registruPeLuna, textDocument, totalSume } from '..'

import { cheltuiala, date, investitie, jurnal, vanzare } from './date'

const AZI = '2026-12-13'
const scurt = (reg: ReturnType<typeof registru>) => reg.randuri.map((r) => [r.nr, r.data, r.incasariNumerar, r.incasariBanca, r.platiNumerar, r.platiBanca])

describe('registrul: încasările, la ziua în care au intrat banii', () => {
  it('plata parțială în altă lună decât livrarea: două rânduri, în două luni', () => {
    const reg = registru(
      date({
        vanzari: [vanzare({ id: 'v1', data: '2026-06-10', data_incasare: '2026-07-03', suma_incasata_partial_lei: 200, data_incasare_partiala: '2026-07-03' })],
        incasariVanzari: [
          jurnal({ id: 'j1', sursa_id: 'v1', suma_lei: 50, data: '2026-06-10', metoda: 'cash' }),
          jurnal({ id: 'j2', sursa_id: 'v1', suma_lei: 150, data: '2026-07-03', metoda: 'transfer' }),
        ],
      }),
      2026,
      AZI,
    )
    expect(scurt(reg)).toEqual([
      [1, '2026-06-10', 50, 0, 0, 0],
      [2, '2026-07-03', 0, 150, 0, 0],
    ])
    expect(reg.randuri.map((r) => r.explicatie)).toEqual(['Vânzare la poartă · 10 kg · avans', 'Vânzare la poartă · 10 kg · rest'])
    expect(reg.luni.map((l) => l.luna)).toEqual(['2026-06', '2026-07'])
  })

  it('avans + rest fără jurnal: avansul la ziua lui, restul la ziua încasării', () => {
    const reg = registru(date({ vanzari: [vanzare({ id: 'v1', suma_incasata_partial_lei: 80, data_incasare_partiala: '2026-06-10', data_incasare: '2026-08-01' })] }), 2026, AZI)
    expect(scurt(reg)).toEqual([
      [1, '2026-06-10', 80, 0, 0, 0],
      [2, '2026-08-01', 120, 0, 0, 0],
    ])
  })

  it('neîncasată cu avans: intră doar avansul; neîncasată fără avans: nimic', () => {
    const reg = registru(
      date({
        vanzari: [
          vanzare({ id: 'v1', status_plata: 'neplatit', data_incasare: null, suma_incasata_partial_lei: 30, data_incasare_partiala: '2026-06-11' }),
          vanzare({ id: 'v2', status_plata: 'neplatit', data_incasare: null }),
        ],
      }),
      2026,
      AZI,
    )
    expect(scurt(reg)).toEqual([[1, '2026-06-11', 30, 0, 0, 0]])
    expect(reg.randuri[0].explicatie).toContain('avans')
  })

  it('încasată fără zi de încasare: ziua vânzării', () => {
    expect(scurt(registru(date({ vanzari: [vanzare({ id: 'v1', data: '2026-05-02', data_incasare: null })] }), 2026, AZI))).toEqual([[1, '2026-05-02', 200, 0, 0, 0]])
  })

  it('jurnalul care nu se potrivește: contează suma de pe vânzare (nici mai mult, nici mai puțin)', () => {
    const cu = (suma: number) =>
      registru(
        date({
          vanzari: [vanzare({ id: 'v1', data_incasare: '2026-06-20' })],
          incasariVanzari: [jurnal({ id: 'j1', sursa_id: 'v1', suma_lei: 60, data: '2026-06-10' }), jurnal({ id: 'j2', sursa_id: 'v1', suma_lei: suma, data: '2026-06-15' })],
        }),
        2026,
        AZI,
      )
    expect(scurt(cu(300))).toEqual([[1, '2026-06-10', 60, 0, 0, 0], [2, '2026-06-15', 140, 0, 0, 0]])
    expect(scurt(cu(40))).toEqual([[1, '2026-06-10', 60, 0, 0, 0], [2, '2026-06-15', 40, 0, 0, 0], [3, '2026-06-20', 100, 0, 0, 0]])
  })

  it.each(['cadou', 'consum_propriu', 'pierdere'])('comanda „%s” și vânzarea la 0 lei nu intră', (order_kind) => {
    const reg = registru(
      date({ vanzari: [vanzare({ id: 'v1', comanda_id: 'k1' }), vanzare({ id: 'v2', pret_lei_kg: 0 })], comenzi: [{ id: 'k1', order_kind, client_nume_manual: null }] }),
      2026,
      AZI,
    )
    expect(reg.randuri).toEqual([])
  })

  it('numele clientului: din Clienți, altfel cel scris pe comandă', () => {
    const reg = registru(
      date({
        vanzari: [vanzare({ id: 'v1', client_id: 'c1' }), vanzare({ id: 'v2', comanda_id: 'k1' })],
        comenzi: [{ id: 'k1', order_kind: 'manual', client_nume_manual: 'Ana' }],
        clienti: [{ id: 'c1', nume_client: 'Selgros' }],
      }),
      2026,
      AZI,
    )
    expect(reg.randuri.map((r) => r.explicatie)).toEqual(['Vânzare Selgros · 10 kg', 'Vânzare Ana · 10 kg'])
  })
})

describe('registrul: materialul săditor', () => {
  const comanda = { id: 'b1', status: 'noua', client_id: null, client_nume_manual: 'Dan', avans_suma: 300, avans_data: '2026-09-05', data_comanda: '2026-09-01', created_at: '2026-09-01T08:00:00+00:00' }

  it('intră avansul, la ziua lui, nu totalul de la livrare', () => {
    expect(scurt(registru(date({ butasi: [comanda] }), 2026, AZI))).toEqual([[1, '2026-09-05', 300, 0, 0, 0]])
  })

  it('avansul dinaintea plăților notate stă la ziua comenzii; plățile, la ziua lor', () => {
    const reg = registru(
      date({ butasi: [{ ...comanda, avans_data: '2026-10-20' }], platiButasi: [jurnal({ id: 'p1', sursa_id: 'b1', suma_lei: 200, data: '2026-10-20', metoda: 'card' })] }),
      2026,
      AZI,
    )
    expect(scurt(reg)).toEqual([[1, '2026-09-01', 100, 0, 0, 0], [2, '2026-10-20', 0, 200, 0, 0]])
  })

  it('comanda anulată cu avans intră, marcată', () => {
    const reg = registru(date({ butasi: [{ ...comanda, status: 'anulata' }] }), 2026, AZI)
    expect(reg.randuri[0].explicatie).toBe('Material săditor · Dan · comandă anulată')
  })
})

describe('registrul: plățile', () => {
  it('numerar / bancă după metodă; fără metodă sau „alta” = numerar, marcat', () => {
    const metode = ['cash', 'transfer', 'transfer bancar', 'card', 'alta', null]
    const reg = registru(date({ cheltuieli: metode.map((metoda_plata, i) => cheltuiala({ id: `c${i}`, metoda_plata })) }), 2026, AZI)
    expect(reg.randuri.map((r) => [r.platiNumerar, r.platiBanca, r.faraMetoda])).toEqual([
      [100, 0, false], [0, 100, false], [0, 100, false], [0, 100, false], [100, 0, true], [100, 0, true],
    ])
  })

  it('investiția e o plată; documentul se scrie, iar fără document rămâne gol', () => {
    const reg = registru(
      date({ investitii: [investitie({ id: 'i1', metoda_plata: 'transfer', document_tip: 'factura', document_nr: ' 12 ' }), investitie({ id: 'i2' })] }),
      2026,
      AZI,
    )
    expect(reg.randuri.map((r) => [r.platiNumerar, r.platiBanca, r.document])).toEqual([[0, 500, 'Factură nr. 12'], [500, 0, '']])
    expect(reg.randuri[0].explicatie).toMatch(/^Investiție · Irigație/)
  })

  it('estimările nu intră, dar se numără', () => {
    const reg = registru(
      date({ cheltuieli: [cheltuiala({ id: 'c1', descriere: '  Estimare motorină' }), cheltuiala({ id: 'c2', descriere: 'după o estimare' })], investitii: [investitie({ id: 'i1', descriere: 'ESTIMARE' })] }),
      2026,
      AZI,
    )
    expect(reg.randuri.map((r) => r.sursaId)).toEqual(['c2'])
    expect(reg.estimari).toEqual([{ data: '2026-06-12', lei: 100 }, { data: '2026-06-15', lei: 500 }])
  })

  it('lunile recurente: cele trecute intră ca orice cheltuială, cele viitoare nu', () => {
    const reg = registru(date({ cheltuieli: [cheltuiala({ id: 'r1', data: '2026-12-01' }), cheltuiala({ id: 'r2', data: '2026-12-31' })] }), 2026, AZI)
    expect(reg.randuri.map((r) => r.sursaId)).toEqual(['r1'])
    expect(reg.viitoare).toEqual([{ data: '2026-12-31', lei: 100 }])
  })

  it('manopera automată apare o singură dată, ca „Manoperă cules”, în numerar, nu și ca altă cheltuială', () => {
    const reg = registru(
      date({
        cheltuieli: [
          cheltuiala({ id: 'm1', data: '2026-07-01', categorie: 'Manoperă cules', suma_lei: 270, auto_cheie: 'manopera:2026-07-01', descriere: '[AUTO_MANOPERA] Manoperă cules 01.07.2026 - 3 culegători, 45.50 kg total' }),
          cheltuiala({ id: 'm2', data: '2026-07-02', categorie: 'Manoperă cules', suma_lei: 90, descriere: '[AUTO_MANOPERA] Manoperă cules 02.07.2026 - 1 culegători, 15.00 kg total' }),
          cheltuiala({ id: 'm3', data: '2026-07-03', categorie: 'Manoperă', suma_lei: 50, descriere: 'Legat lăstari' }),
        ],
      }),
      2026,
      AZI,
    )
    expect(reg.randuri.map((r) => [r.sursa, r.explicatie, r.platiNumerar, r.faraMetoda])).toEqual([
      ['manopera', 'Manoperă cules · 3 culegători, 45,5 kg', 270, false],
      ['manopera', 'Manoperă cules · un culegător, 15 kg', 90, false],
      ['cheltuiala', 'Manoperă · Legat lăstari', 50, true],
    ])
    expect(reg.total.platiNumerar).toBe(410)
  })
})

describe('registrul: ordinea, numerotarea și totalurile', () => {
  const reg = registru(
    date({
      vanzari: [vanzare({ id: 'v1', data_incasare: '2026-06-12', created_at: '2026-06-12T10:00:00.5+00:00', pret_lei_kg: 0.01 })],
      cheltuieli: [
        cheltuiala({ id: 'c2', created_at: '2026-06-12T10:00:00+00:00', suma_lei: 0.2 }),
        cheltuiala({ id: 'c1', created_at: '2026-06-12T09:00:00+00:00', suma_lei: 0.1 }),
        cheltuiala({ id: 'c3', data: '2026-08-01', suma_lei: 10 }),
        cheltuiala({ id: 'vechi', data: '2025-12-31' }),
      ],
    }),
    2026,
    AZI,
  )

  it('pe zi, apoi după ora înregistrării; numărul de la 1, doar anul ales', () => {
    expect(reg.randuri.map((r) => [r.nr, r.sursaId])).toEqual([[1, 'c1'], [2, 'c2'], [3, 'v1'], [4, 'c3']])
  })

  it('totalul lunii și cumulul anului, fără erori de rotunjire', () => {
    expect(reg.luni[0].total).toEqual({ incasariNumerar: 0.1, incasariBanca: 0, platiNumerar: 0.3, platiBanca: 0 })
    expect(reg.luni[1].cumulat).toEqual({ incasariNumerar: 0.1, incasariBanca: 0, platiNumerar: 10.3, platiBanca: 0 })
    expect(reg.total).toEqual(reg.luni[1].cumulat)
    expect(totalSume([]).platiBanca).toBe(0)
  })

  it('o lună: numerotarea anului continuă; luna goală păstrează cumulul', () => {
    expect(registruPeLuna(reg, '2026-08').randuri.map((r) => r.nr)).toEqual([4])
    expect(lunaDinRegistru(reg, '2026-07')).toMatchObject({ randuri: [], cumulat: { platiNumerar: 0.3 } })
  })

  it('anii de ales: cel curent primul', () => {
    expect(aniRegistru(date({ cheltuieli: [cheltuiala({ id: 'a', data: '2024-01-01' }), cheltuiala({ id: 'b', data: '2030-01-01' })] }), AZI)).toEqual([2026, 2024])
  })
})

it('textul documentului', () => {
  expect([textDocument('bon', null), textDocument('altul', 'Raport Z 4'), textDocument('altul', ''), textDocument(null, '7'), textDocument(null, null)]).toEqual(['Bon', 'Raport Z 4', 'Alt document', 'nr. 7', ''])
})
