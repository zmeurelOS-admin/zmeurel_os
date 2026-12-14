import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FarmMemberModuleAccess } from '@/lib/farm-members/access'
import { primeDrepturiSesiune, resetDrepturiSesiune } from '@/lib/farm-members/drepturi-sesiune'

/**
 * Promptul 49: mesajul WhatsApp al fermei. Baza de aici răspunde ca cea reală: tabelul doar proprietarului, funcția
 * `mesaj_whatsapp_pentru_clienti()` cu textul doar la Clienți (SQL-ul: `docs/redesign/indexuri/proba-49-local.mjs`).
 */
const baza = vi.hoisted(() => ({
  migrata: true,
  mesaj: null as string | null,
  operator: null as null | { areClienti: boolean },
  eroare: null as null | { code: string; message: string },
  cereri: [] as string[],
}))

vi.mock('@/lib/tenant/get-tenant', () => ({ getTenantId: async () => 'ferma' }))
vi.mock('@/lib/supabase/client', () => ({ getSupabase: () => client }))

const FARA_COLOANA = { code: '42703', message: 'column tenant_settings.whatsapp_b2b_message does not exist' }
const client = {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }) },
  rpc: async (nume: string) => {
    baza.cereri.push(`rpc:${nume}`)
    if (baza.eroare) return { data: null, error: baza.eroare }
    if (!baza.migrata) return { data: null, error: { code: 'PGRST202', message: 'nu există' } }
    return { data: !baza.operator || baza.operator.areClienti ? baza.mesaj : null, error: null }
  },
  from: (tabel: string) => ({
    select: (coloane: string) => ({
      eq: () => ({
        maybeSingle: async () => {
          baza.cereri.push(`citește:${tabel}.${coloane}`)
          if (baza.eroare) return { data: null, error: baza.eroare }
          if (!baza.migrata) return { data: null, error: FARA_COLOANA }
          return { data: baza.operator || baza.mesaj === null ? null : { whatsapp_b2b_message: baza.mesaj }, error: null }
        },
      }),
    }),
    upsert: (valori: Record<string, unknown>, optiuni: unknown) => ({
      select: async () => {
        baza.cereri.push(`scrie:${tabel}`)
        expect(optiuni).toEqual({ onConflict: 'tenant_id' })
        if (!baza.migrata) return { data: null, error: FARA_COLOANA }
        if (baza.operator) return { data: null, error: { code: '42501', message: 'row-level security' } }
        expect(Object.keys(valori)).toEqual(['tenant_id', 'whatsapp_b2b_message'])
        baza.mesaj = valori.whatsapp_b2b_message as string
        return { data: [{ tenant_id: valori.tenant_id }], error: null }
      },
    }),
  }),
} as never

import { DEFAULT_WA_MESSAGE, getWhatsappMessage, saveWhatsappMessage } from '@/lib/clienti/import'

const proprietar = () => primeDrepturiSesiune('u1', null, [])
const operator = (...access: FarmMemberModuleAccess[]) => {
  baza.operator = { areClienti: access.some((a) => a.module === 'clienti') }
  primeDrepturiSesiune('u1', 'operator', access)
}

beforeEach(() => {
  resetDrepturiSesiune()
  Object.assign(baza, { migrata: true, mesaj: null, operator: null, eroare: null, cereri: [] })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('proprietarul', () => {
  beforeEach(proprietar)

  it('salvează mesajul și îl recitește din tabel', async () => {
    expect(await getWhatsappMessage()).toBe(DEFAULT_WA_MESSAGE)
    expect(await saveWhatsappMessage('  Avem afine azi!  ')).toBe('Avem afine azi!')
    expect(await getWhatsappMessage()).toBe('Avem afine azi!')
    expect(baza.cereri).toEqual([
      'citește:tenant_settings.whatsapp_b2b_message',
      'scrie:tenant_settings',
      'citește:tenant_settings.whatsapp_b2b_message',
    ])
  })

  it('un mesaj gol salvează mesajul de bază', async () => {
    expect(await saveWhatsappMessage('   ')).toBe(DEFAULT_WA_MESSAGE)
    expect(await getWhatsappMessage()).toBe(DEFAULT_WA_MESSAGE)
  })

  it('fără migrare: mesajul de bază la citire, eroare pe înțeles la salvare', async () => {
    baza.migrata = false
    expect(await getWhatsappMessage()).toBe(DEFAULT_WA_MESSAGE)
    await expect(saveWhatsappMessage('Avem afine azi!')).rejects.toThrow('Nu s-a putut salva. Încearcă din nou.')
  })

  it('o eroare de rețea nu trece drept „fără mesaj”', async () => {
    baza.eroare = { code: '57014', message: 'timp depășit' }
    await expect(getWhatsappMessage()).rejects.toMatchObject({ message: 'timp depășit' })
  })
})

describe('operatorul', () => {
  beforeEach(() => {
    baza.mesaj = 'Avem afine azi!'
  })

  it.each(['read', 'write'] as const)('cu Clienți (%s): primește textul fermei, prin funcție', async (level) => {
    operator({ module: 'clienti', level })
    expect(await getWhatsappMessage()).toBe('Avem afine azi!')
    expect(baza.cereri).toEqual(['rpc:mesaj_whatsapp_pentru_clienti'])
  })

  it('fără Clienți: funcția dă null, rămâne mesajul de bază, fără altă întrebare în tabel', async () => {
    operator({ module: 'comenzi', level: 'write' })
    expect(await getWhatsappMessage()).toBe(DEFAULT_WA_MESSAGE)
    expect(baza.cereri).toEqual(['rpc:mesaj_whatsapp_pentru_clienti'])
  })

  it('fără migrare: mesajul de bază', async () => {
    baza.migrata = false
    operator({ module: 'clienti', level: 'write' })
    expect(await getWhatsappMessage()).toBe(DEFAULT_WA_MESSAGE)
    expect(baza.cereri).toEqual(['rpc:mesaj_whatsapp_pentru_clienti', 'citește:tenant_settings.whatsapp_b2b_message'])
  })
})
