import { describe, expect, it } from 'vitest'

import { grilaAnaliza, pasiAnaliza, randuriSubstante } from '../fisa-desktop'
import type { AnalizaRow } from '../model'

const analiza = (extra: Partial<AnalizaRow> = {}): AnalizaRow => ({
  id: 'a1',
  tenant_id: 't',
  client_sync_id: null,
  created_at: '2026-06-12T08:00:00Z',
  updated_at: '2026-06-20T08:00:00Z',
  data_prelevare: '2026-06-12',
  pv_numar: '45',
  pv_poza_path: null,
  prelevat_de: 'dsvsa',
  laborator: 'Laborator Suceava',
  data_predare: '2026-06-13',
  nota: null,
  status: 'conform',
  buletin_numar: '1203',
  buletin_data: '2026-06-20',
  buletin_path: null,
  ce_s_a_analizat: 'reziduuri de pesticide (multireziduu)',
  rest_nedetectate: true,
  public_token: 'tok',
  public_activ: true,
  public_optiuni: null,
  parcele: ['p1'],
  substante: [
    { substanta: 'Ciprodinil', valoare_mg_kg: 0.02, lmr_mg_kg: 10, ordine: 2 },
    { substanta: 'Fludioxonil', valoare_mg_kg: 0.5, lmr_mg_kg: 0.3, ordine: 1 },
    { substanta: 'Acetamiprid', valoare_mg_kg: null, lmr_mg_kg: 2, ordine: 3 },
  ],
  ...extra,
})

const nume = new Map([['p1', 'Maravilla']])

describe('fișa analizei pe desktop (promptul 39, §1)', () => {
  it('grila: prelevarea, laboratorul, parcela, rezultatul, buletinul, raportul și ce s-a analizat', () => {
    const grila = Object.fromEntries(grilaAnaliza(analiza(), nume, '2026-06-25').map((e) => [e.cheie, e]))
    expect(grila.prelevata.valoare).toBe('12 iun. · PV nr. 45 · de DSVSA')
    expect(grila.parcele).toMatchObject({ eticheta: 'Parcela', valoare: 'Maravilla' })
    expect(grila.rezultat).toMatchObject({ valoare: 'Conform', ton: 'succes' })
    expect(grila.buletin.valoare).toBe('nr. 1203 din 20 iun.')
    expect(grila.raport.valoare).toBe('activ')
    expect(grila.ce).toMatchObject({ lat: 2 })
  })

  it('la laborator: fără buletin și fără „ce s-a analizat”; neconform: fără raport', () => {
    const laLab = grilaAnaliza(analiza({ status: 'la_laborator', buletin_numar: null, buletin_data: null }), nume, '2026-06-25')
    expect(laLab.find((e) => e.cheie === 'rezultat')?.valoare).toBe('în așteptare')
    expect(laLab.find((e) => e.cheie === 'buletin')?.valoare).toBe('—')
    expect(laLab.some((e) => e.cheie === 'ce')).toBe(false)
    const neconform = grilaAnaliza(analiza({ status: 'neconform' }), nume, '2026-06-25')
    expect(neconform.find((e) => e.cheie === 'raport')?.valoare).toBe('nu, neconform')
    expect(neconform.find((e) => e.cheie === 'rezultat')?.ton).toBe('pericol')
  })

  it('substanțele în ordinea buletinului, cu peste / sub limită și nedetectat', () => {
    const randuri = randuriSubstante(analiza().substante)
    expect(randuri.map((r) => [r.substanta, r.stare])).toEqual([
      ['Fludioxonil', 'peste'],
      ['Ciprodinil', 'sub'],
      ['Acetamiprid', 'nedetectat'],
    ])
    expect(randuri[2].gasit).toBe('nedetectat')
    expect(randuri[1].lmr).toBe('10 mg/kg')
  })

  it('etapele: prelevată, predată, rezultat; la laborator rezultatul e încă viitor', () => {
    expect(pasiAnaliza(analiza(), '2026-06-25').map((p) => p.viitor)).toEqual([false, false, false])
    const laLab = pasiAnaliza(analiza({ status: 'la_laborator', buletin_data: null }), '2026-06-25')
    expect(laLab[2]).toMatchObject({ viitor: true, ce: 'Rezultat · în așteptare', cand: '—' })
  })
})
