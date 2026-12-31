import { beforeEach, describe, expect, it, vi } from 'vitest'

import { primeDrepturiSesiune } from '@/lib/farm-members/drepturi-sesiune'

/**
 * Promptul 53, §1: Supabase taie orice răspuns la 1.000 de rânduri, fără eroare. Baza falsă face la fel; totalurile
 * trebuie să iasă din toate rândurile.
 */
const baza = vi.hoisted(() => ({ randuri: {} as Record<string, Array<Record<string, unknown>>>, limita: 1000, cereri: 0, ordini: [] as string[][] }))

vi.mock('@/lib/schema-features', () => ({
  loadSchemaFeaturesSafe: async () => ({ vanzariPlataPartiala: true, clientiLocatie: true, comenziPrioritara: false, lucrariPlanificate: true, tratamenteLot: true }),
}))
vi.mock('@/lib/tenant/get-tenant', () => ({ getTenantId: async () => 'ferma' }))
vi.mock('@/lib/supabase/client', () => ({ getSupabase: () => client }))

function interogare(randuri: Array<Record<string, unknown>>) {
  let de = 0
  let pana = Number.MAX_SAFE_INTEGER
  const ordine: string[] = []
  const lant: Record<string, unknown> = {}
  for (const metoda of ['select', 'eq', 'or', 'not', 'gte', 'lte', 'in']) lant[metoda] = () => lant
  lant.order = (coloana: string) => {
    ordine.push(coloana)
    return lant
  }
  lant.range = (a: number, b: number) => {
    de = a
    pana = b
    return lant
  }
  lant.then = (ok: (v: unknown) => unknown, nu?: (e: unknown) => unknown) => {
    baza.cereri += 1
    baza.ordini.push(ordine)
    return Promise.resolve({ data: randuri.slice(de, Math.min(pana + 1, de + baza.limita)), error: null }).then(ok, nu)
  }
  return lant
}

const client = {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }) },
  from: (tabel: string) => interogare(baza.randuri[tabel] ?? []),
  rpc: (nume: string) => interogare(baza.randuri[nume] ?? []),
} as never

import { getAplicariTratament } from '@/lib/supabase/queries/tratamente'
import { getCheltuieli } from '@/lib/supabase/queries/cheltuieli'
import { getClienți } from '@/lib/supabase/queries/clienti'
import { getComenzi } from '@/lib/supabase/queries/comenzi'
import { getRecoltari } from '@/lib/supabase/queries/recoltari'
import { getVanzari } from '@/lib/supabase/queries/vanzari'
import { citesteTot, pePagini, rpcPePagini } from '@/lib/supabase/toate-randurile'

const lista = (n: number, rand: (i: number) => Record<string, unknown> = () => ({})) =>
  Array.from({ length: n }, (_, i) => ({ id: `r${String(i).padStart(6, '0')}`, ...rand(i) }))
const suma = (valori: number[]) => valori.reduce((total, valoare) => total + valoare, 0)

beforeEach(() => {
  baza.randuri = {}
  baza.limita = 1000
  baza.cereri = 0
  baza.ordini = []
  primeDrepturiSesiune('u1', null, [])
})

describe('pePagini', () => {
  const citeste = (total: number, limita = 1000) =>
    pePagini(async (de, pana) => ({ data: lista(total).slice(de, Math.min(pana + 1, de + limita)), error: null }))

  it.each([0, 1, 499, 500, 999, 1000, 1001, 2000, 2500])('aduce toate cele %i rânduri, fiecare o dată', async (total) => {
    const { data } = await citeste(total)
    expect(data).toHaveLength(total)
    expect(new Set(data!.map((rand) => rand.id)).size).toBe(total)
  })

  it('nu taie nici dacă serverul întoarce mai puțin decât s-a cerut', async () => {
    expect((await citeste(2500, 700)).data).toHaveLength(2500)
  })

  it('un rând scris între două pagini nu dublează pe nimeni', async () => {
    let randuri = lista(1500)
    const { data } = await pePagini(async (de, pana) => {
      const pagina = randuri.slice(de, pana + 1)
      randuri = [{ id: 'nou' }, ...randuri]
      return { data: pagina, error: null }
    })
    expect(new Set(data!.map((rand) => rand.id)).size).toBe(data!.length)
    expect(data).toHaveLength(1500)
  })

  it('eroarea de pe a doua pagină întoarce eroarea, nu jumătate de listă', async () => {
    const eroare = { message: 'rețea' }
    const pagina = async (de: number, pana: number) => (de === 0 ? { data: lista(1500).slice(de, pana + 1), error: null } : { data: null, error: eroare })
    expect(await pePagini(pagina)).toEqual({ data: null, error: eroare })
    await expect(citesteTot(pagina)).rejects.toBe(eroare)
  })
})

describe.each([1001, 2500])('totalurile cu %i rânduri', (total) => {
  it('recoltările, vânzările, comenzile, cheltuielile, clienții și tratamentele vin toate', async () => {
    baza.randuri = {
      recoltari: lista(total, () => ({ data: '2026-07-01', kg_cal1: 2, kg_cal2: 1 })),
      vanzari: lista(total, () => ({ data: '2026-07-01', cantitate_kg: 1, pret_lei_kg: 20, status_plata: 'platit' })),
      comenzi: lista(total, () => ({ status: 'noua', cantitate_kg: 3, pret_per_kg: 20, total: 60, data_livrare: '2026-07-02' })),
      cheltuieli_diverse: lista(total, () => ({ data: '2026-07-01', suma_lei: 10, categorie: 'Altele' })),
      clienti: lista(total, (i) => ({ nume_client: `Client ${i}` })),
      aplicari_tratament: lista(total, () => ({ status: 'aplicata', produse: [] })),
    }
    expect(suma((await getRecoltari()).map((r) => Number(r.kg_cal1)))).toBe(total * 2)
    expect(suma((await getVanzari()).map((v) => Number(v.cantitate_kg) * Number(v.pret_lei_kg)))).toBe(total * 20)
    expect(suma((await getComenzi()).map((c) => Number(c.total)))).toBe(total * 60)
    expect(suma((await getCheltuieli()).map((c) => c.suma_lei))).toBe(total * 10)
    expect(await getClienți()).toHaveLength(total)
    expect(await getAplicariTratament()).toHaveLength(total)
    // Ordine stabilă: fiecare citire se termină cu o coloană unică.
    expect(baza.ordini.every((ordine) => ordine.at(-1) === 'id')).toBe(true)
  })

  it('operatorul: lista minimă vine și ea întreagă', async () => {
    primeDrepturiSesiune('u1', 'operator', [{ module: 'comenzi', level: 'write' }])
    baza.randuri = { clienti_pentru_comenzi: lista(total, (i) => ({ nume_client: `Client ${i}` })) }
    expect(await getClienți()).toHaveLength(total)
  })
})

describe('rpcPePagini', () => {
  it('o listă scurtă cere o singură dată', async () => {
    baza.randuri = { f: lista(20) }
    const { data } = await rpcPePagini(() => (client as unknown as { rpc: (n: string) => PromiseLike<{ data: unknown; error: null }> }).rpc('f'), [['id', true]])
    expect(data).toHaveLength(20)
    expect(baza.cereri).toBe(1)
  })
})
