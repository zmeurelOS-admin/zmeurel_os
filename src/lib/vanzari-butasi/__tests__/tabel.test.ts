import { describe, expect, it } from 'vitest'

import type { VanzareButasi } from '@/lib/supabase/queries/vanzari-butasi'
import { esteDeLivrat, randuriTabelButasi, restComanda, soiuriComanda, stareComandaButasi } from '@/lib/vanzari-butasi/tabel'

const comanda = (id: string, extra: Partial<VanzareButasi> = {}): VanzareButasi => ({
  id,
  id_vanzare_butasi: id,
  data: '2026-03-01',
  data_comanda: '2026-03-01',
  data_livrare_estimata: '2026-04-01',
  status: 'noua',
  client_id: null,
  client_nume_manual: 'Ion',
  parcela_sursa_id: null,
  adresa_livrare: null,
  avans_suma: 100,
  avans_data: null,
  total_lei: 300,
  observatii: null,
  soi_butasi: null,
  cantitate_butasi: 0,
  pret_unitar_lei: 0,
  sursa_comanda: 'telefon',
  created_at: '2026-03-01T08:00:00Z',
  updated_at: '2026-03-01T08:00:00Z',
  tenant_id: 't',
  items: [
    { id: 'i1', tenant_id: 't', comanda_id: id, soi: 'Maravilla', cantitate: 20, pret_unitar: 10, subtotal: 200, created_at: '' },
    { id: 'i2', tenant_id: 't', comanda_id: id, soi: 'Delniwa', cantitate: 10, pret_unitar: 10, subtotal: 100, created_at: '' },
  ],
  ...extra,
})

describe('material săditor pe desktop (promptul 36, §A5)', () => {
  it('starea, „de livrat” și restul ca pe telefon', () => {
    expect(stareComandaButasi('noua')).toBe('Nouă')
    expect(stareComandaButasi('confirmata')).toBe('În curs')
    expect(stareComandaButasi('pregatita')).toBe('În curs')
    expect(stareComandaButasi('livrata')).toBe('Livrată')
    expect(stareComandaButasi('anulata')).toBe('Anulată')
    expect(esteDeLivrat({ status: 'pregatita' })).toBe(true)
    expect(esteDeLivrat({ status: 'livrata' })).toBe(false)
    expect(restComanda({ total_lei: 300, avans_suma: 100 })).toBe(200)
    expect(restComanda({ total_lei: 100, avans_suma: 150 })).toBe(0)
  })

  it('soiurile: rândurile comenzii, altfel soiul vechi de pe comandă', () => {
    expect(soiuriComanda(comanda('a')).map((s) => `${s.soi}:${s.cantitate}`)).toEqual(['Maravilla:20', 'Delniwa:10'])
    expect(soiuriComanda(comanda('b', { items: [], soi_butasi: 'Polka', cantitate_butasi: 50, pret_unitar_lei: 4 }))).toEqual([{ soi: 'Polka', cantitate: 50, pretUnitar: 4 }])
    expect(soiuriComanda(comanda('c', { items: [] }))).toEqual([])
  })

  it('tabelul: client, soiuri, bucăți, total, rest (0 la anulate), stare', () => {
    const randuri = randuriTabelButasi([comanda('a'), comanda('b', { status: 'anulata' })], (c) => c.client_nume_manual ?? '—')
    expect(randuri[0]).toEqual({ id: 'a', client: 'Ion', dataComanda: '2026-03-01', livrare: '2026-04-01', soiuri: 'Maravilla, Delniwa', bucati: 30, total: 300, rest: 200, stare: 'Nouă' })
    expect(randuri[1]).toMatchObject({ rest: 0, stare: 'Anulată' })
  })
})
