import { describe, expect, it } from 'vitest'

import { seInchidePeLoc, starePret, vanzariDinAn, vanzariFaraBani } from '@/lib/vanzari/fara-pret'

describe('vânzări fără preț și gratuite', () => {
  it('o vânzare la 0 lei e „fără preț”; cadoul, consumul și pierderea sunt „gratuite”', () => {
    expect(starePret({ pretLeiKg: 30, orderKind: 'manual' })).toBe('cu_pret')
    expect(starePret({ pretLeiKg: 0, orderKind: 'manual' })).toBe('fara_pret')
    expect(starePret({ pretLeiKg: 0 })).toBe('fara_pret')
    expect(starePret({ pretLeiKg: 0, orderKind: 'cadou' })).toBe('gratuit')
    expect(starePret({ pretLeiKg: 0, orderKind: 'consum_propriu' })).toBe('gratuit')
    expect(starePret({ pretLeiKg: 0, orderKind: 'pierdere' })).toBe('gratuit')
    expect(starePret({ pretLeiKg: 0, orderKind: 'manual', dataOrigin: 'magazin_public' })).toBe('gratuit')
  })

  const vanzare = (id: string, comandaId: string | null, pret: number, kg: number, data = '2026-07-10') => ({
    id,
    comanda_id: comandaId,
    pret_lei_kg: pret,
    cantitate_kg: kg,
    data,
  })

  it('împarte vânzările la 0 lei și le adună kilogramele; cea fără comandă e „fără preț”', () => {
    const grupe = vanzariFaraBani(
      [
        vanzare('cu-pret', 'c1', 30, 10),
        vanzare('consum', 'c2', 0, 13.5),
        vanzare('cadou', 'c3', 0, 5),
        vanzare('fara-pret', 'c4', 0, 2.25),
        vanzare('magazin', 'c5', 0, 1),
        vanzare('directa-fara-pret', null, 0, 3.1),
        vanzare('directa-cu-pret', null, 25, 7),
      ],
      [
        { id: 'c1', order_kind: 'manual' },
        { id: 'c2', order_kind: 'consum_propriu' },
        { id: 'c3', order_kind: 'cadou' },
        { id: 'c4', order_kind: 'manual' },
        { id: 'c5', order_kind: 'manual', data_origin: 'shop_order_bridge' },
        // Comanda nelivrată n-are vânzare, deci nu se numără.
        { id: 'c6', order_kind: 'manual' },
      ],
    )
    expect(grupe.faraPret.vanzari.map((rand) => rand.id)).toEqual(['fara-pret', 'directa-fara-pret'])
    expect(grupe.faraPret.kg).toBe(5.35)
    expect(grupe.gratuite.vanzari.map((rand) => rand.id)).toEqual(['consum', 'cadou', 'magazin'])
    expect(grupe.gratuite.kg).toBe(19.5)
  })

  it('anul se ia după data vânzării', () => {
    const randuri = [vanzare('v1', null, 0, 1), vanzare('v2', null, 0, 1, '2025-12-31')]
    expect(vanzariDinAn(randuri, '2026').map((rand) => rand.id)).toEqual(['v1'])
  })

  it('consumul propriu și pierderea se închid pe loc, cadoul se livrează', () => {
    expect(seInchidePeLoc('consum_propriu')).toBe(true)
    expect(seInchidePeLoc('pierdere')).toBe(true)
    expect(seInchidePeLoc('cadou')).toBe(false)
    expect(seInchidePeLoc('manual')).toBe(false)
  })
})

describe('registrul de vânzări: starea prețului pe rând (promptul 38-financiar, §1)', () => {
  it('rândul ia felul comenzii; 0 lei pe vânzare = fără preț, pe cadou = gratuit; luna nu le numără la kg vândute', async () => {
    const { buildVanzareRows, incasatInLuna } = await import('@/lib/vanzari/view')
    const vanzare = (id: string, comandaId: string | null, pret: number, kg = 10) => ({
      id,
      id_vanzare: id,
      data: '2026-07-10',
      data_incasare: '2026-07-10',
      client_id: null,
      comanda_id: comandaId,
      cantitate_kg: kg,
      pret_lei_kg: pret,
      status_plata: 'platit',
      observatii_ladite: null,
      created_at: '2026-07-10T10:00:00Z',
      updated_at: '2026-07-10T10:00:00Z',
      tenant_id: 't',
    }) as unknown as import('@/lib/supabase/queries/vanzari').Vanzare
    const comanda = (id: string, kind: string) => ({
      id,
      client_nume: 'Ana',
      client_nume_manual: null,
      telefon: null,
      observatii: null,
      order_kind: kind as 'manual',
      data_origin: null,
    })
    const comenzi = [comanda('c1', 'manual'), comanda('c2', 'cadou'), comanda('c3', 'manual')]
    const rows = buildVanzareRows([vanzare('v1', 'c1', 0), vanzare('v2', 'c2', 0, 3), vanzare('v3', 'c3', 30, 5)], [], comenzi)
    expect(rows.map((row) => row.starePret)).toEqual(['fara_pret', 'gratuit', 'cu_pret'])
    expect(rows[1].orderKind).toBe('cadou')
    // Pastila de pe rând și fila „Fără bani” spun același lucru.
    const grupe = vanzariFaraBani(rows, comenzi)
    expect(grupe.faraPret.vanzari.map((row) => row.id)).toEqual(['v1'])
    expect(grupe.gratuite.vanzari.map((row) => row.id)).toEqual(['v2'])
    expect(incasatInLuna(rows, { year: 2026, month: 7 })).toEqual({ lei: 150, kg: 5, count: 1 })
  })
})
