import { afterEach, describe, expect, it, vi } from 'vitest'

import { inCoacere } from '@/lib/capcane/coacere'
import { estimeazaCules } from '@/lib/analize/cules'
import { seedDemoDataForTenant } from '@/lib/demo/demo-seed-service'

/** Demo-ul „Fructe de pădure” făcut în orice lună (promptul 55): bază falsă care ține minte ce s-ar fi scris. */
type Rand = Record<string, unknown>

function bazaFalsa() {
  const tabele = new Map<string, Rand[]>()
  let nr = 0
  const cere = (tabel: string) => {
    let raspuns: Rand[] = []
    let unul = false
    const pune = (valori: Rand | Rand[]) => {
      raspuns = (Array.isArray(valori) ? valori : [valori]).map((rand) => ({ id: `id-${++nr}`, ...rand }))
      tabele.set(tabel, [...(tabele.get(tabel) ?? []), ...raspuns])
      return lant
    }
    const lant: Record<string, unknown> = new Proxy(
      {},
      {
        get: (_, nume: string) => {
          if (nume === 'then') return (da: (v: unknown) => unknown) => da({ data: unul ? (raspuns[0] ?? null) : raspuns, error: null })
          if (nume === 'insert' || nume === 'upsert') return pune
          if (nume === 'single' || nume === 'maybeSingle') return () => ((unul = true), lant)
          return () => lant
        },
      },
    )
    return lant
  }
  const client = {
    from: cere,
    rpc: async () => ({ data: `COD-${++nr}`, error: null }),
    storage: { from: () => ({ upload: async () => ({ error: null }), remove: async () => ({ error: null }) }) },
  }
  return { client: client as never, randuri: (tabel: string) => tabele.get(tabel) ?? [] }
}

const zi = (valoare: unknown) => String(valoare ?? '').slice(0, 10)

const ZILE = [
  ...Array.from({ length: 12 }, (_, luna) => `2027-${String(luna + 1).padStart(2, '0')}-15`),
  '2027-01-01',
  '2027-12-20',
  '2027-12-31',
]

describe('demo-ul în orice lună (promptul 55)', () => {
  afterEach(() => vi.useRealTimers())

  it.each(ZILE)('%s', async (azi) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(`${azi}T12:00:00`))
    const baza = bazaFalsa()
    const rezultat = await seedDemoDataForTenant(baza.client, 'ferma', 'berries')
    expect(rezultat.errors).toEqual([])
    const an = azi.slice(0, 4)

    // Nimic făcut nu e în viitor.
    const facute: Array<[string, string]> = [
      ['recoltari', 'data'],
      ['vanzari', 'data'],
      ['cheltuieli_diverse', 'data'],
      ['investitii', 'data'],
      ['activitati_agricole', 'data_aplicare'],
      ['aplicari_tratament', 'data_aplicata'],
      ['stadii_fenologice_parcela', 'data_observata'],
      ['capcane_verificari', 'data_verificare'],
      ['magazie_miscari', 'data'],
    ]
    for (const [tabel, coloana] of facute) {
      const randuri = baza.randuri(tabel).filter((rand) => rand[coloana] != null)
      expect(randuri.length, tabel).toBeGreaterThan(0)
      for (const rand of randuri) expect(zi(rand[coloana]) <= azi, `${tabel} ${zi(rand[coloana])}`).toBe(true)
    }

    // Anul curent are recoltare, bani încasați și o cheltuială generală chiar azi.
    expect(baza.randuri('recoltari').some((r) => r.data === azi)).toBe(true)
    expect(baza.randuri('vanzari').some((v) => v.data === azi && v.status_plata === 'Platit')).toBe(true)
    expect(baza.randuri('cheltuieli_diverse').some((c) => c.data === azi && !c.parcela_id)).toBe(true)
    // Recoltarea de azi nu cade pe o parcelă cu pauză după tratament.
    const tratate = new Set(
      baza.randuri('aplicari_tratament_produse').filter((p) => Number(p.phi_zile_snapshot) > 0).map((p) => p.aplicare_id),
    )
    const cuPauza = new Set(baza.randuri('aplicari_tratament').filter((a) => a.status === 'aplicata' && tratate.has(a.id)).map((a) => a.parcela_id))
    for (const r of baza.randuri('recoltari').filter((r) => r.data === azi)) expect(cuPauza.has(r.parcela_id)).toBe(false)

    // Culesul și stadiile stau în anul configurării lor.
    for (const c of baza.randuri('configurari_parcela_sezon')) {
      if (c.data_inceput_cules) expect(zi(c.data_inceput_cules).slice(0, 4)).toBe(String(c.an))
    }
    for (const s of baza.randuri('stadii_fenologice_parcela')) expect(zi(s.data_observata).slice(0, 4)).toBe(String(s.an))
    for (const c of baza.randuri('configurari_parcela_sezon')) expect(String(c.an)).toBe(an)

    // Planul are ceva de făcut („După recoltare”, notat anul acesta), iar linia făcută e din anul acesta.
    expect(baza.randuri('planuri_tratament')[0]?.nume).toBe(`Zmeură ${an}`)
    expect(baza.randuri('stadii_fenologice_parcela').some((s) => s.stadiu === 'post_recoltare')).toBe(true)
    for (const a of baza.randuri('aplicari_tratament').filter((a) => a.plan_linie_id)) expect(zi(a.data_aplicata).slice(0, 4)).toBe(an)

    // Delniwa Sud e în coacere, ca pragul la capcane să se aplice.
    const sud = baza.randuri('parcele').find((p) => p.nume_parcela === 'Delniwa Sud')!
    const manual = baza.randuri('configurari_parcela_sezon').find((c) => c.parcela_id === sud.id && c.data_inceput_cules)
    const cules = estimeazaCules({ parcelaId: String(sud.id), an: Number(an), manual: zi(manual?.data_inceput_cules), recoltari: [], azi })
    expect(inCoacere({ stadii: [], dataCules: cules.data, zi: azi })).toBe(true)
  })
})
