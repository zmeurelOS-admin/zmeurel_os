import { describe, expect, it } from 'vitest'

import type { AnalizaRow } from '@/lib/analize/model'
import { ETICHETA_STARE_ANALIZA, randuriTabelAnalize } from '@/lib/analize/tabel'

const analiza = (id: string, extra: Partial<AnalizaRow> = {}): AnalizaRow => ({
  id,
  tenant_id: 't',
  client_sync_id: null,
  created_at: '2026-06-01T08:00:00Z',
  updated_at: '2026-06-01T08:00:00Z',
  data_prelevare: '2026-06-01',
  pv_numar: null,
  pv_poza_path: null,
  prelevat_de: null,
  laborator: 'Lab Suceava',
  data_predare: null,
  nota: null,
  status: 'conform',
  buletin_numar: '12',
  buletin_data: '2026-06-05',
  buletin_path: null,
  ce_s_a_analizat: null,
  rest_nedetectate: null,
  public_token: 'tok',
  public_activ: true,
  public_optiuni: null,
  parcele: ['p1', 'p2', 'p3', 'p4'],
  substante: [],
  ...extra,
})

describe('randuriTabelAnalize (promptul 36, §A2)', () => {
  const nume = new Map([
    ['p1', 'A'],
    ['p2', 'B'],
    ['p3', 'C'],
    ['p4', 'D'],
  ])

  it('toate numele parcelelor, laboratorul, starea și buletinul', () => {
    const [rand] = randuriTabelAnalize([analiza('a1')], nume)
    expect(rand).toEqual({ id: 'a1', dataPrelevare: '2026-06-01', parcele: 'A, B, C, D', laborator: 'Lab Suceava', stare: 'conform', buletin: 'nr. 12 · 2026-06-05' })
    expect(ETICHETA_STARE_ANALIZA[rand!.stare]).toBe('Conform')
  })

  it('la laborator: fără buletin, sus în listă', () => {
    const randuri = randuriTabelAnalize([analiza('a1'), analiza('a2', { status: 'la_laborator', data_prelevare: '2026-06-10', laborator: '  ' })], nume)
    expect(randuri[0]).toMatchObject({ id: 'a2', buletin: null, laborator: null, stare: 'la_laborator' })
  })
})
