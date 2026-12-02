import { describe, expect, it } from 'vitest'

import { randuriDinComenziLivrate, seInchidePeLoc, starePret, sumarFaraPret } from '@/lib/vanzari/fara-pret'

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

  it('adună kilogramele pe grupuri', () => {
    const sumar = sumarFaraPret([
      { cantitateKg: 10, pretLeiKg: 3, orderKind: 'manual' },
      { cantitateKg: 13.5, pretLeiKg: 0, orderKind: 'consum_propriu' },
      { cantitateKg: 5, pretLeiKg: 0, orderKind: 'cadou' },
      { cantitateKg: 2.25, pretLeiKg: 0, orderKind: 'manual' },
      { cantitateKg: 1, pretLeiKg: 0, orderKind: 'manual', dataOrigin: 'shop_order_bridge' },
    ])
    expect(sumar.faraPret).toEqual({ numar: 1, kg: 2.25 })
    expect(sumar.gratuit.numar).toBe(3)
    expect(sumar.gratuit.kg).toBe(19.5)
    expect(sumar.gratuit.peFel).toEqual({ cadou: 5, consum_propriu: 13.5, pierdere: 0, magazin: 1 })
  })

  it('ia din comenzi doar pe cele livrate, cu kilogramele vânzării', () => {
    const randuri = randuriDinComenziLivrate([
      { status: 'livrata', cantitate_kg: 10, pret_per_kg: 0, order_kind: 'manual', linked_vanzare: { cantitate_kg: 8 } },
      { status: 'confirmata', cantitate_kg: 4, pret_per_kg: 0, order_kind: 'manual' },
    ])
    expect(randuri).toEqual([{ cantitateKg: 8, pretLeiKg: 0, orderKind: 'manual', dataOrigin: undefined }])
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
    const { buildVanzareRows, incasatInLuna, vanzariFaraPret } = await import('@/lib/vanzari/view')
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
    const rows = buildVanzareRows(
      [vanzare('v1', 'c1', 0), vanzare('v2', 'c2', 0, 3), vanzare('v3', 'c3', 30, 5)],
      [],
      [comanda('c1', 'manual'), comanda('c2', 'cadou'), comanda('c3', 'manual')],
    )
    expect(rows.map((row) => row.starePret)).toEqual(['fara_pret', 'gratuit', 'cu_pret'])
    expect(rows[1].orderKind).toBe('cadou')
    const grupe = vanzariFaraPret(rows)
    expect(grupe.faraPret.map((row) => row.id)).toEqual(['v1'])
    expect(grupe.gratuite.map((row) => row.id)).toEqual(['v2'])
    expect(incasatInLuna(rows, { year: 2026, month: 7 })).toEqual({ lei: 150, kg: 5, count: 1 })
  })
})
