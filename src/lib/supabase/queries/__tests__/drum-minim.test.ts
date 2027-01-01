import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FarmMemberModuleAccess } from '@/lib/farm-members/access'
import { getDrepturiSesiune, primeDrepturiSesiune, resetDrepturiSesiune } from '@/lib/farm-members/drepturi-sesiune'

/**
 * Promptul 46: drumul se alege după drepturi, nu după „lista a venit goală”. Baza falsă răspunde cu ce i se spune pe
 * fiecare tabel și ține minte ce s-a cerut.
 */
const baza = vi.hoisted(() => ({
  tabele: {} as Record<string, unknown[]>,
  functii: {} as Record<string, unknown[] | { code: string; message: string }>,
  cereri: [] as string[],
}))

vi.mock('@/lib/schema-features', () => ({
  loadSchemaFeaturesSafe: async () => ({ lucrariPlanificate: true, tratamenteLot: true, clientiLocatie: true, comenziPrioritara: false }),
}))
vi.mock('@/lib/tenant/get-tenant', () => ({ getTenantId: async () => 'ferma' }))
vi.mock('@/lib/supabase/client', () => ({ getSupabase: () => client }))

const client = {
  auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }) },
  rpc: async (nume: string) => {
    baza.cereri.push(`rpc:${nume}`)
    const raspuns = baza.functii[nume]
    if (!raspuns) return { data: null, error: { code: 'PGRST202', message: 'nu există' } }
    return Array.isArray(raspuns) ? { data: raspuns, error: null } : { data: null, error: raspuns }
  },
  from: (tabel: string) => {
    const filtre: Array<[string, unknown]> = []
    const randuri = () => (baza.tabele[tabel] ?? []).filter((r) => filtre.every(([c, v]) => (r as Record<string, unknown>)[c] === v))
    const lant: Record<string, unknown> = {}
    for (const metoda of ['select', 'order', 'or', 'limit', 'range']) lant[metoda] = () => lant
    lant.eq = (coloana: string, valoare: unknown) => {
      if (coloana !== 'tenant_id') filtre.push([coloana, valoare])
      return lant
    }
    const gata = <T,>(data: T) => {
      baza.cereri.push(`tabel:${tabel}`)
      return { data, error: null }
    }
    lant.maybeSingle = async () => gata(randuri()[0] ?? null)
    lant.then = (ok: (v: unknown) => unknown) => Promise.resolve(gata(randuri())).then(ok)
    return lant
  },
} as never

import { getActivitatiAgricole } from '@/lib/supabase/queries/activitati-agricole'
import { getClienți } from '@/lib/supabase/queries/clienti'
import { getComenzi } from '@/lib/supabase/queries/comenzi'
import { getCulegatori } from '@/lib/supabase/queries/culegatori'
import { getParcelaById, getParcele } from '@/lib/supabase/queries/parcele'
import { getVolumeParcele } from '@/lib/supabase/queries/tratamente'

const proprietar = () => primeDrepturiSesiune('u1', null, [])
const operator = (...access: FarmMemberModuleAccess[]) => primeDrepturiSesiune('u1', 'operator', access)

const P1 = { id: 'p1', nume_parcela: 'Maravilla', volum_solutie_l: 200 }
const P2 = { id: 'p2', nume_parcela: 'Delniwa', volum_solutie_l: null }

beforeEach(() => {
  resetDrepturiSesiune()
  baza.tabele = {}
  baza.functii = { parcele_pentru_module: [P1, P2] }
  baza.cereri = []
})

describe('citire filtrată goală (parcela cerută nu există)', () => {
  it('proprietarul: rămâne goală, fără funcția minimă', async () => {
    proprietar()
    baza.tabele.parcele = [P1]
    await expect(getParcelaById('lipsa')).resolves.toBeNull()
    expect(baza.cereri).toEqual(['tabel:parcele'])
  })

  it('operatorul cu dreptul pe modul: rămâne goală, fără funcția minimă', async () => {
    operator({ module: 'parcele', level: 'read' })
    baza.tabele.parcele = [P1]
    await expect(getParcelaById('lipsa')).resolves.toBeNull()
    expect(baza.cereri).toEqual(['tabel:parcele'])
  })

  it('operatorul fără drept: doar funcția minimă, cu același filtru pe rezultat', async () => {
    operator({ module: 'recoltari', level: 'write' })
    await expect(getParcelaById('lipsa')).resolves.toBeNull()
    await expect(getParcelaById('p2')).resolves.toMatchObject({ id: 'p2', nume_parcela: 'Delniwa', observatii: null, rol: 'comercial' })
    expect(baza.cereri).toEqual(['rpc:parcele_pentru_module', 'rpc:parcele_pentru_module'])
  })
})

describe('cultura solarului pe drumul minim (promptul 54)', () => {
  const SOLAR = { id: 's1', nume_parcela: 'Solar 1', tip_unitate: 'solar', cultura: null, tip_fruct: null }

  it('operatorul fără Parcele o primește prin funcția culturilor', async () => {
    operator({ module: 'recoltari', level: 'write' })
    baza.functii = {
      parcele_pentru_module: [SOLAR],
      culturi_solar_pentru_module: [{ solar_id: 's1', tip_planta: 'rosii', soi: 'Siriana', nr_plante: null, activa: true }],
    }
    const [parcela] = await getParcele()
    expect(parcela).toMatchObject({ id: 's1', cultura: 'Roșii' })
    expect(baza.cereri).toEqual(['rpc:parcele_pentru_module', 'rpc:culturi_solar_pentru_module'])
  })

  it('fără migrare solarul rămâne fără cultură, fără eroare', async () => {
    operator({ module: 'recoltari', level: 'write' })
    baza.functii = { parcele_pentru_module: [SOLAR] }
    const [parcela] = await getParcele()
    expect(parcela?.cultura ?? null).toBeNull()
  })
})

describe('lista întreagă', () => {
  it('goală la proprietar și la operatorul cu drept: nu cere și funcția', async () => {
    proprietar()
    await expect(getParcele()).resolves.toEqual([])
    operator({ module: 'parcele', level: 'write' }, { module: 'recoltari', level: 'write' })
    await expect(getParcele()).resolves.toEqual([])
    expect(baza.cereri).toEqual(['tabel:parcele', 'tabel:parcele'])
  })

  it('operatorul fără drept o primește din funcție și nu atinge tabelul', async () => {
    operator({ module: 'recoltari', level: 'write' })
    baza.functii.culegatori_pentru_module = [{ id: 'c1', nume_prenume: 'Ana', status_activ: true, tarif_lei_kg: 4 }]
    expect((await getParcele()).map((p) => p.id)).toEqual(['p1', 'p2'])
    await expect(getCulegatori()).resolves.toMatchObject([{ id: 'c1', nume_prenume: 'Ana', tarif_lei_kg: 4, telefon: null }])
    await expect(getVolumeParcele()).resolves.toEqual({ p1: 200 })
    expect(baza.cereri.some((c) => c.startsWith('tabel:'))).toBe(false)
  })

  it('înainte de migrare funcția lipsește: citește tabelul, ca până acum', async () => {
    operator({ module: 'comenzi', level: 'write' })
    baza.tabele.clienti = [{ id: 'c1', nume_client: 'Ion', tip: null }]
    await expect(getClienți()).resolves.toMatchObject([{ id: 'c1', nume_client: 'Ion' }])
    expect(baza.cereri).toEqual(['rpc:clienti_pentru_comenzi', 'tabel:clienti'])
  })

  it('o altă eroare a funcției nu se ascunde în tabel', async () => {
    operator({ module: 'comenzi', level: 'write' })
    baza.functii.clienti_pentru_comenzi = { code: '57014', message: 'timeout' }
    await expect(getClienți()).rejects.toMatchObject({ code: '57014' })
    expect(baza.cereri).toEqual(['rpc:clienti_pentru_comenzi'])
  })

  it('tratamentele vechi: filtrul „planificata” se aplică și pe lista minimă', async () => {
    operator({ module: 'recoltari', level: 'write' })
    const rand = { id_activitate: 'AA1', data_aplicare: '2026-06-01', parcela_id: 'p1', tip_activitate: 'Stropire', timp_pauza_zile: 7, created_at: '2026-06-01' }
    baza.functii.tratamente_vechi = [{ ...rand, id: 'a', status: 'facuta' }, { ...rand, id: 'b', status: 'planificata' }, { ...rand, id: 'c', status: null }]
    expect((await getActivitatiAgricole()).map((a) => a.id)).toEqual(['a', 'c'])
  })
})

describe('numele clientului pe comandă', () => {
  const comanda = { id: 'k1', client_id: 'c1', clienti: null, status: 'confirmata', data_livrare: '2026-12-14' }

  it('operatorul fără Clienți îl primește din lista minimă', async () => {
    operator({ module: 'comenzi', level: 'read' })
    baza.tabele.comenzi = [comanda]
    baza.functii.clienti_pentru_comenzi = [{ id: 'c1', nume_client: 'Ion Pop' }]
    expect((await getComenzi())[0].client_nume).toBe('Ion Pop')
  })

  it('proprietarul nu face nicio cerere în plus', async () => {
    proprietar()
    baza.tabele.comenzi = [{ ...comanda, clienti: { nume_client: 'Ion' } }, comanda]
    expect((await getComenzi()).map((c) => c.client_nume)).toEqual(['Ion', null])
    expect(baza.cereri.filter((c) => c.includes('clienti'))).toEqual([])
  })
})

describe('drepturile sesiunii', () => {
  it('fără ele de la server, se citesc o dată din farm_members, cu regulile proxy-ului', async () => {
    baza.tabele.farm_members = [{ user_id: 'u1', is_active: true, role: 'operator', modules_access: [{ module: 'activitati', level: 'write' }] }]
    const [drepturi] = await Promise.all([getDrepturiSesiune(client), getDrepturiSesiune(client)])
    expect(drepturi).toEqual({ operator: true, access: [{ module: 'activitati', level: 'write' }, { module: 'tratamente', level: 'read' }] })
    expect(baza.cereri).toEqual(['tabel:farm_members'])
  })

  it('operatorul vechi, fără drepturi salvate, are Comenzi și Livrări', async () => {
    baza.tabele.farm_members = [{ user_id: 'u1', is_active: true, role: 'operator', modules_access: null }]
    expect((await getDrepturiSesiune(client)).access.map((a) => a.module)).toEqual(['comenzi', 'livrari'])
  })

  it('cine nu e operator e tratat ca proprietar', async () => {
    await expect(getDrepturiSesiune(client)).resolves.toEqual({ operator: false, access: [] })
  })
})
