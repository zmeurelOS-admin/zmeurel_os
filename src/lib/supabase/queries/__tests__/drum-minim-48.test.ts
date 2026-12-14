import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FarmMemberModuleAccess } from '@/lib/farm-members/access'
import { primeDrepturiSesiune, resetDrepturiSesiune } from '@/lib/farm-members/drepturi-sesiune'
import fixtura from '@/test/fixtures/drum-minim-48.json'

/**
 * Promptul 48: recoltările, tratamentele aplicate, setările și produsele. Drumul se alege după drepturi; lista scurtă dă
 * aceleași cifre ca tabelul. Fixtura e ce întorc tabelul și funcțiile SQL (`docs/redesign/rls/proba-48-local.mjs`).
 */
const baza = vi.hoisted(() => ({
  tabele: {} as Record<string, unknown[]>,
  functii: {} as Record<string, unknown[] | { code: string; message: string }>,
  cereri: [] as string[],
}))

vi.mock('@/lib/schema-features', () => ({
  loadSchemaFeaturesSafe: async () => ({ tratamenteLot: true, pretStandard: true, acasaPerioada: true, pretObligatoriu: true }),
  isMissingColumnError: () => false,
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
    const randuri = () => baza.tabele[tabel] ?? []
    const lant: Record<string, unknown> = {}
    for (const metoda of ['select', 'eq', 'order', 'range', 'limit']) lant[metoda] = () => lant
    lant.insert = (rand: Record<string, unknown>) => {
      baza.cereri.push(`insert:${tabel}`)
      return { select: () => ({ single: async () => ({ data: { id: 'produs-nou', ...rand }, error: null }) }) }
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

import { estimeazaCules } from '@/lib/analize/cules'
import { mapFarmSettings, getFarmSettings, randDinSetariMinime } from '@/lib/farm-settings'
import { jurnalParcela } from '@/lib/parcele/jurnal-parcela'
import { kgPeParcela, sezonParcela } from '@/lib/parcele/sezon-parcela'
import { resolvePretStandard } from '@/lib/pret-standard'
import { getOptiuniFerma } from '@/lib/supabase/queries/analize'
import { getPraguriCapcane } from '@/lib/supabase/queries/capcane'
import { getRecoltariParcela } from '@/lib/supabase/queries/estimari'
import { asiguraProdusCultura } from '@/lib/supabase/queries/produse-cultura'
import { getRecoltari, recoltareDinMinim, type Recoltare } from '@/lib/supabase/queries/recoltari'
import { aplicareDinMinim, getAplicariTratament } from '@/lib/supabase/queries/tratamente'
import { construiesteJurnal } from '@/lib/tratamente/jurnal'
import type { AplicareRow } from '@/lib/tratamente/model'
import { pauzePeParcela, surseDinAplicari } from '@/lib/tratamente/pauza'

const proprietar = () => primeDrepturiSesiune('u1', null, [])
const operator = (...access: FarmMemberModuleAccess[]) => primeDrepturiSesiune('u1', 'operator', access)
const scrie = (module: FarmMemberModuleAccess['module']): FarmMemberModuleAccess => ({ module, level: 'write' })

beforeEach(() => {
  resetDrepturiSesiune()
  baza.tabele = {}
  baza.functii = {}
  baza.cereri = []
})

/** [citirea, funcția ei, tabelul, modulele care îl citesc întreg] */
const CITIRI = [
  ['getRecoltari', () => getRecoltari(), 'recoltari_pentru_module', 'recoltari', ['recoltari', 'culegatori']],
  ['getRecoltariParcela', () => getRecoltariParcela('p1'), 'recoltari_pentru_module', 'recoltari', ['recoltari', 'culegatori']],
  ['getAplicariTratament', () => getAplicariTratament(), 'aplicari_pentru_module', 'aplicari_tratament', ['tratamente']],
  ['getFarmSettings', () => getFarmSettings(), 'setari_pentru_module', 'tenant_settings', []],
  ['getPraguriCapcane', () => getPraguriCapcane(), 'setari_pentru_module', 'tenant_settings', []],
  ['getOptiuniFerma', () => getOptiuniFerma(), 'setari_pentru_module', 'tenant_settings', []],
] as const

describe.each(CITIRI)('%s', (_nume, citeste, functia, tabel, module) => {
  it('proprietarul: tabelul, fără funcție', async () => {
    proprietar()
    await citeste()
    expect(baza.cereri).toEqual([`tabel:${tabel}`])
  })

  it.each(module.length ? [...module] : [])('operatorul cu %s: tabelul', async (modul) => {
    operator({ module: modul, level: 'read' })
    await citeste()
    expect(baza.cereri).toEqual([`tabel:${tabel}`])
  })

  it('operatorul fără drept: doar funcția; lista goală rămâne goală', async () => {
    operator(scrie('livrari'))
    baza.functii = { [functia]: [] }
    baza.tabele = { [tabel]: [{ id: 'x', pret_standard_perioada: 'varf' }] }
    await citeste()
    expect(baza.cereri).toEqual([`rpc:${functia}`])
  })

  it('funcția lipsește (înainte de migrare): tabelul, ca azi', async () => {
    operator(scrie('livrari'))
    await citeste()
    expect(baza.cereri).toEqual([`rpc:${functia}`, `tabel:${tabel}`])
  })

  it('altă eroare a funcției se arată', async () => {
    operator(scrie('livrari'))
    baza.functii = { [functia]: { code: '57014', message: 'timp depășit' } }
    await expect(citeste()).rejects.toMatchObject({ message: 'timp depășit' })
    expect(baza.cereri).toEqual([`rpc:${functia}`])
  })
})

describe('produsul culturii', () => {
  const produs = { id: 'z', nume: 'Zmeură proaspătă', status: 'activ', created_at: '2026-01-01' }

  it('operatorul cu Comenzi îl găsește prin funcție, fără să atingă tabelul', async () => {
    operator(scrie('comenzi'))
    baza.functii = { produse_pentru_comenzi: [produs] }
    await expect(asiguraProdusCultura('Zmeură')).resolves.toBe('z')
    expect(baza.cereri).toEqual(['rpc:produse_pentru_comenzi'])
  })

  it('fără „Scrie” pe Produse nu încearcă să-l creeze', async () => {
    operator(scrie('comenzi'))
    baza.functii = { produse_pentru_comenzi: [] }
    await expect(asiguraProdusCultura('Zmeură')).resolves.toBeNull()
    expect(baza.cereri).toEqual(['rpc:produse_pentru_comenzi'])
  })

  it.each([['proprietarul', proprietar], ['operatorul cu „Scrie” pe Produse', () => operator(scrie('produse'))]])('%s îl creează', async (_cine, cine) => {
    cine()
    await expect(asiguraProdusCultura('Zmeură')).resolves.toBe('produs-nou')
    expect(baza.cereri).toEqual(['tabel:produse', 'insert:produse'])
  })
})

// ─── Aceleași cifre din lista scurtă ca din tabel (rândurile fixturii) ────────────────────────────

const [P1, P2] = ['00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000202']
const dinTabel = fixtura.aplicari.tabel as unknown as AplicareRow[]
const scurt = (lista: unknown[]) => (lista as Array<Parameters<typeof aplicareDinMinim>[0]>).map(aplicareDinMinim)
const ZILE = ['2026-08-20', '2026-09-01', '2026-09-03', '2026-09-07', '2026-09-12', '2026-09-17', '2026-10-30']

describe('tratamentele din lista scurtă', () => {
  it.each([
    ['Recoltări', fixtura.aplicari.recoltari],
    ['Parcele', fixtura.aplicari.parcele],
  ])('%s: aceeași pauză, în fiecare zi', (_cine, lista) => {
    let zileCuPauza = 0
    for (const zi of ZILE) {
      const dinLista = pauzePeParcela(surseDinAplicari(scurt(lista)), zi)
      expect(dinLista, zi).toEqual(pauzePeParcela(surseDinAplicari(dinTabel), zi))
      zileCuPauza += dinLista.size
    }
    expect(zileCuPauza).toBeGreaterThan(0)
  })

  it('pauza produsului din antet (aplicare veche, fără rânduri) vine și din lista scurtă', () => {
    expect(pauzePeParcela(surseDinAplicari(scurt(fixtura.aplicari.recoltari)), '2026-09-02').get(P2)).toMatchObject({ zilePauza: 7, produs: 'Global cu pauză' })
  })

  it('fișa parcelei: același jurnal și același sezon', () => {
    for (const parcelaId of [P1, P2]) {
      const intrari = (aplicari: AplicareRow[]) => jurnalParcela({ parcelaId, recoltari: [], aplicari, activitati: [], stadii: [], numeStadiu: () => '' })
      const sezon = (aplicari: AplicareRow[]) => sezonParcela({ parcela: { id: parcelaId }, recoltari: [], aplicari, activitati: [], start: '2026-01-01', azi: '2026-12-31' })
      expect(intrari(scurt(fixtura.aplicari.parcele))).toEqual(intrari(dinTabel))
      expect(sezon(scurt(fixtura.aplicari.parcele))).toEqual(sezon(dinTabel))
    }
  })

  it('planificatele (semnalul de pe card): aceleași', () => {
    const planificate = (aplicari: AplicareRow[]) =>
      construiesteJurnal({ aplicari, activitati: [] }).planificate.map((r) => ({ zi: r.zi, parcele: r.parcelaIds, produse: r.produse.map((p) => p.nume) }))
    expect(planificate(scurt(fixtura.aplicari.parcele))).toEqual(planificate(dinTabel))
    expect(planificate(dinTabel)).toHaveLength(1)
  })
})

describe('recoltările din lista scurtă', () => {
  const tabel = fixtura.recoltari.tabel as unknown as Recoltare[]
  const minime = (lista: unknown[]) => (lista as Array<Parameters<typeof recoltareDinMinim>[0]>).map(recoltareDinMinim)

  it('aceleași kilograme pe parcelă și același jurnal, cu numărul culegătorilor', () => {
    const lista = minime(fixtura.recoltari.parcele)
    expect(kgPeParcela(lista, '2026-01-01', '2026-12-31')).toEqual(kgPeParcela(tabel, '2026-01-01', '2026-12-31'))
    for (const parcelaId of [P1, P2]) {
      const intrari = (recoltari: Recoltare[]) => jurnalParcela({ parcelaId, recoltari, aplicari: [], activitati: [], stadii: [], numeStadiu: () => '' })
      expect(intrari(lista)).toEqual(intrari(tabel))
    }
    expect(JSON.stringify(lista)).not.toContain('00000000-0000-4000-8000-000000000301')
  })

  it('Tratamente: fără kilograme, dar același cules estimat', () => {
    const lista = minime(fixtura.recoltari.tratamente)
    expect(lista.every((r) => r.kg_cal1 === 0 && r.kg_cal2 === 0)).toBe(true)
    for (const parcelaId of [P1, P2]) {
      expect(estimeazaCules({ parcelaId, an: 2026, recoltari: lista })).toEqual(estimeazaCules({ parcelaId, an: 2026, recoltari: tabel }))
    }
    expect(estimeazaCules({ parcelaId: P1, an: 2026, recoltari: lista }).data).toBe('2026-07-12')
  })
})

describe('prețul comenzii operatorului = al proprietarului', () => {
  const are = { pretStandard: true, acasaPerioada: true, pretObligatoriu: true }

  it('toate perioadele, inclusiv fără perioadă și fără preț', () => {
    expect(new Set(fixtura.preturi.map((p) => String(p.rand.pret_standard_perioada)))).toEqual(new Set(['null', 'inceput', 'varf', 'mediu']))
    for (const { rand, minim } of fixtura.preturi) {
      const almeu = resolvePretStandard(mapFarmSettings(rand, are))
      const alui = resolvePretStandard(mapFarmSettings(randDinSetariMinime(minim as Parameters<typeof randDinSetariMinime>[0]), are))
      expect({ activ: alui.activ, perioada: alui.perioada }, JSON.stringify(rand)).toEqual({ activ: almeu.activ, perioada: almeu.perioada })
    }
  })

  it('fără rând de setări: implicitul, ca la proprietar', () => {
    expect(resolvePretStandard(mapFarmSettings(randDinSetariMinime(undefined), are))).toEqual(resolvePretStandard(mapFarmSettings(null, are)))
  })
})
