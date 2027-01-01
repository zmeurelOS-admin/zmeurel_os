/* @vitest-environment node */

import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  BUCKETURI_FERMA,
  esteCaleAFermei,
  listeazaFisiereFerma,
  numaraPeBucket,
  stergeFisiere,
} from '@/lib/tenant/fisiere-ferma'
import { stergeFisiereNefolosite, stergeToateFisiereleFermei } from '@/lib/tenant/fisiere-ferma-sterse'

const captureApiError = vi.hoisted(() => vi.fn())
vi.mock('@/lib/monitoring/report-error', () => ({ captureApiError }))

const T = '00000000-0000-4000-8000-000000000001'
const ALTA = '00000000-0000-4000-8000-000000000002'
const VECHI = '2027-01-01T08:00:00Z'
const INCEPUT = new Date('2027-01-01T10:00:00Z')

/** Storage și tabele simulate. Fișierele sunt `bucket:drum` → data creării. */
function fals(
  fisiere: Record<string, string>,
  optiuni: { randuri?: Record<string, Array<Record<string, unknown>>>; picaRemove?: string; picaTabel?: string; numeStraine?: boolean } = {},
) {
  const ramase = new Map(Object.entries(fisiere))
  const admin = {
    storage: {
      from: (bucket: string) => ({
        list: async (prefix: string, { limit, offset }: { limit: number; offset: number }) => {
          const copii = new Map<string, string | null>()
          for (const [cheie, creat] of ramase) {
            if (!cheie.startsWith(`${bucket}:${prefix}/`)) continue
            const [nume, ...rest] = cheie.slice(bucket.length + prefix.length + 2).split('/')
            copii.set(nume!, rest.length ? null : creat)
          }
          if (optiuni.numeStraine && bucket === 'bonuri') copii.set('..', VECHI)
          const data = [...copii].map(([name, creat]) => ({ name, id: creat === null ? null : `id-${name}`, created_at: creat }))
          return { data: data.slice(offset, offset + limit), error: null }
        },
        remove: async (paths: string[]) => {
          if (optiuni.picaRemove === bucket) return { data: null, error: new Error('remove a picat') }
          for (const path of paths) ramase.delete(`${bucket}:${path}`)
          return { data: [], error: null }
        },
      }),
    },
    from: (tabel: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        range: async () =>
          optiuni.picaTabel === tabel
            ? { data: null, error: { message: 'fără acces' } }
            : { data: optiuni.randuri?.[tabel] ?? [], error: null },
      }
      return query
    },
  }
  return { admin: admin as never, ramase }
}

const toate: Record<string, string> = {
  [`bonuri:${T}/magazie/a.jpg`]: VECHI,
  [`bonuri:${T}/cheltuieli/b.jpg`]: VECHI,
  [`legal-docs:${T}/demo-legal-docs/c.png`]: VECHI,
  [`analize:${T}/pv-d.jpg`]: VECHI,
  [`capcane:${T}/montare-e.jpg`]: VECHI,
  [`produse-photos:${T}/p1/1.jpg`]: VECHI,
  [`producer-logos:producers/${T}/logo.jpg`]: VECHI,
  [`producer-photos:producers/${T}/f.jpg`]: VECHI,
  [`bonuri:${ALTA}/magazie/x.jpg`]: VECHI,
  [`producer-logos:producers/${ALTA}/logo.jpg`]: VECHI,
  [`legal-docs:${T}x/y.png`]: VECHI,
}
const aleAltora = [`bonuri:${ALTA}/magazie/x.jpg`, `producer-logos:producers/${ALTA}/logo.jpg`, `legal-docs:${T}x/y.png`]

beforeEach(() => captureApiError.mockClear())

describe('esteCaleAFermei', () => {
  it('acceptă doar drumuri strict sub folderul fermei din bucket', () => {
    expect(esteCaleAFermei('bonuri', T, `${T}/a.jpg`)).toBe(true)
    expect(esteCaleAFermei('producer-logos', T, `producers/${T}/logo.jpg`)).toBe(true)
    for (const [bucket, tenant, path] of [
      ['bonuri', T, T],
      ['bonuri', T, `${T}/`],
      ['bonuri', T, `${T}x/a.jpg`],
      ['bonuri', T, `${T}/../${ALTA}/a.jpg`],
      ['bonuri', T, `${T}//a.jpg`],
      ['bonuri', T, `${T}/./a.jpg`],
      ['bonuri', '', '/a.jpg'],
      ['bonuri', T.slice(0, 20), `${T.slice(0, 20)}/a.jpg`],
      ['producer-logos', T, `${T}/logo.jpg`],
      ['producer-logos', T, `producers/${ALTA}/logo.jpg`],
    ] as const) {
      expect(esteCaleAFermei(bucket, tenant, path), `${bucket} ${path}`).toBe(false)
    }
  })
})

describe('listare și ștergere', () => {
  it('ia toate bucketurile și numai ferma cerută', async () => {
    const { admin, ramase } = fals(toate)
    const gasite = await listeazaFisiereFerma(admin, T)
    expect(Object.keys(numaraPeBucket(gasite)).sort()).toEqual(BUCKETURI_FERMA.map((b) => b.bucket).sort())
    expect(gasite).toHaveLength(8)
    const sterse = await stergeFisiere(admin, T, gasite)
    expect(sterse).toMatchObject({ bonuri: 2, 'legal-docs': 1, 'producer-logos': 1 })
    expect([...ramase.keys()].sort()).toEqual([...aleAltora].sort())
  })

  it('un id gol sau invalid nu listează nimic', async () => {
    const { admin } = fals(toate)
    expect(await listeazaFisiereFerma(admin, '')).toEqual([])
    expect(await listeazaFisiereFerma(admin, `${T}/..`)).toEqual([])
  })

  it('un drum străin oprește tot, la listare și la ștergere', async () => {
    await expect(listeazaFisiereFerma(fals(toate, { numeStraine: true }).admin, T)).rejects.toThrow(/în afara fermei/)
    const { admin, ramase } = fals(toate)
    await expect(
      stergeFisiere(admin, T, [
        { bucket: 'bonuri', path: `${T}/magazie/a.jpg`, creatLa: VECHI },
        { bucket: 'bonuri', path: `${ALTA}/magazie/x.jpg`, creatLa: VECHI },
      ]),
    ).rejects.toThrow(/în afara fermei/)
    expect(ramase.size).toBe(Object.keys(toate).length)
  })

  it('o eroare într-un bucket se propagă, iar restul se numără', async () => {
    const { admin } = fals(toate, { picaRemove: 'capcane' })
    const sterse = {}
    await expect(stergeFisiere(admin, T, await listeazaFisiereFerma(admin, T), sterse)).rejects.toThrow('remove a picat')
    expect(sterse).toMatchObject({ bonuri: 2, analize: 1 })
  })

  it('la „Șterge contul” un fișier neșters nu aruncă și se raportează o dată', async () => {
    const { admin } = fals(toate, { picaRemove: 'legal-docs' })
    await expect(stergeToateFisiereleFermei(admin, T, '/x')).resolves.toBeUndefined()
    expect(captureApiError).toHaveBeenCalledTimes(1)
  })
})

describe('„Golește ferma”', () => {
  it('șterge doar bonurile și capcanele la care nu mai trimite nimic, create înainte de cerere', async () => {
    const { admin, ramase } = fals(
      { ...toate, [`capcane:${T}/verificare-noua.jpg`]: '2027-01-01T10:00:01Z' },
      { randuri: { magazie_miscari: [{ bon_path: `${T}/magazie/a.jpg` }] } },
    )
    await stergeFisiereNefolosite(admin, T, INCEPUT, '/x')
    expect(ramase.has(`bonuri:${T}/magazie/a.jpg`)).toBe(true)
    expect(ramase.has(`bonuri:${T}/cheltuieli/b.jpg`)).toBe(false)
    expect(ramase.has(`capcane:${T}/montare-e.jpg`)).toBe(false)
    expect(ramase.has(`capcane:${T}/verificare-noua.jpg`)).toBe(true)
    expect(ramase.size).toBe(Object.keys(toate).length + 1 - 2)
  })

  it('dacă nu poate citi ce a rămas în bază, nu șterge nimic', async () => {
    const { admin, ramase } = fals(toate, { picaTabel: 'capcane_montate' })
    await stergeFisiereNefolosite(admin, T, INCEPUT, '/x')
    expect(ramase.size).toBe(Object.keys(toate).length)
    expect(captureApiError).toHaveBeenCalledTimes(1)
  })
})
