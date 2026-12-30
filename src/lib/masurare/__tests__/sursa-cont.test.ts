import { beforeEach, describe, expect, it, vi } from 'vitest'

import { __uitaAcordulPentruTeste, scrieAcord } from '@/lib/masurare/acord'
import { __uitaIntrareaPentruTeste } from '@/lib/masurare/intrare'
import { __uitaContulNotatPentruTeste, noteazaSursaCont } from '@/lib/masurare/sursa-cont'
import { __reseteazaMasurareaPentruTeste } from '@/lib/masurare/trimite'

const rpc = vi.fn(async () => ({ data: true, error: null as unknown }))
vi.mock('@/lib/supabase/client', () => ({ getSupabase: () => ({ rpc }) }))

const ACUM = Date.parse('2027-01-10T12:00:00Z')
const cont = { id: 'u1', email: 'ion@example.test', created_at: '2027-01-10T11:00:00Z' }
const trimis = () => (rpc.mock.calls[0] as unknown as [string, { p_sursa: Record<string, string> }])[1].p_sursa

beforeEach(() => {
  window.localStorage.clear()
  rpc.mockClear()
  __uitaAcordulPentruTeste()
  __uitaIntrareaPentruTeste()
  __reseteazaMasurareaPentruTeste()
  __uitaContulNotatPentruTeste()
  window.history.pushState({}, '', '/start/ferma?utm_source=facebook&utm_campaign=test-unu')
})

describe('sursa contului nou (promptul 50)', () => {
  it('fără acord: doar campania din adresă și versiunea termenilor, fără id de vizitator', async () => {
    await noteazaSursaCont(cont, ACUM)
    expect(rpc).toHaveBeenCalledWith('noteaza_sursa_inscriere', expect.anything())
    expect(trimis()).toEqual({ utm_source: 'facebook', utm_campaign: 'test-unu', termeni_versiune: expect.any(String) })
    expect(window.localStorage.length).toBe(0)
  })

  it('cu acord: prima vizită întreagă, cu id', async () => {
    scrieAcord('masurare', 'da')
    await noteazaSursaCont(cont, ACUM)
    expect(trimis()).toMatchObject({ utm_campaign: 'test-unu', vizitator_id: expect.any(String), prima_vizita: expect.any(String) })
  })

  it('o singură dată pe cont', async () => {
    await noteazaSursaCont(cont, ACUM)
    await noteazaSursaCont(cont, ACUM)
    expect(rpc).toHaveBeenCalledTimes(1)
  })

  it('nu pentru demo, operatorul din link sau un cont mai vechi de o zi', async () => {
    await noteazaSursaCont({ ...cont, email: 'x@demo.caietulfermei.local' }, ACUM)
    await noteazaSursaCont({ ...cont, email: 'op-1@operator.caietulfermei.local' }, ACUM)
    await noteazaSursaCont({ ...cont, created_at: '2027-01-08T11:00:00Z' }, ACUM)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('o eroare (fără migrare) nu aruncă și lasă o nouă încercare', async () => {
    rpc.mockResolvedValueOnce({ data: null as never, error: { code: 'PGRST202' } })
    await expect(noteazaSursaCont(cont, ACUM)).resolves.toBeUndefined()
    await noteazaSursaCont(cont, ACUM)
    expect(rpc).toHaveBeenCalledTimes(2)
  })
})
