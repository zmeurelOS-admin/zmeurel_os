import { describe, expect, it } from 'vitest'

import { citesteDateAnual } from '../raport-anual'

type Raspuns = { data: unknown[] | null; error: { message?: string; code?: string } | null }

/** Client fals: `raspunde(tabel, coloane, de)` dă pagina cerută. Ține minte cererile. */
function clientFals(raspunde: (tabel: string, coloane: string, de: number) => Raspuns) {
  const cereri: Array<{ tabel: string; coloane: string; de: number }> = []
  const client = {
    from: (tabel: string) => ({
      select: (coloane: string) => {
        let de = 0
        const q = {
          order: () => q,
          range: (start: number) => {
            de = start
            return q
          },
          then: (rezolva: (r: Raspuns) => unknown, respinge?: (e: unknown) => unknown) => {
            cereri.push({ tabel, coloane, de })
            return Promise.resolve(raspunde(tabel, coloane, de)).then(rezolva, respinge)
          },
        }
        return q
      },
    }),
  }
  return { client, cereri }
}

const gol: Raspuns = { data: [], error: null }

describe('citesteDateAnual', () => {
  it('fără coloana plăților parțiale citește vânzările din nou, fără ea, cu plata parțială goală', async () => {
    const { client, cereri } = clientFals((tabel, coloane) => {
      if (tabel !== 'vanzari') return gol
      if (coloane.includes('suma_incasata_partial_lei')) {
        return { data: null, error: { code: '42703', message: 'column vanzari.suma_incasata_partial_lei does not exist' } }
      }
      return { data: [{ id: 'v1', data: '2026-06-01', cantitate_kg: 2, pret_lei_kg: 30, status_plata: 'platit' }], error: null }
    })
    const date = await citesteDateAnual(client)
    expect(date.vanzari).toEqual([
      { id: 'v1', data: '2026-06-01', cantitate_kg: 2, pret_lei_kg: 30, status_plata: 'platit', suma_incasata_partial_lei: null },
    ])
    expect(cereri.filter((c) => c.tabel === 'vanzari')).toHaveLength(2)
  })

  it('altă eroare la vânzări nu se ascunde', async () => {
    const { client } = clientFals((tabel) =>
      tabel === 'vanzari' ? { data: null, error: { code: '42501', message: 'permission denied' } } : gol,
    )
    await expect(citesteDateAnual(client)).rejects.toThrow('permission denied')
  })

  it('citește toate paginile, și peste 50.000 de rânduri', async () => {
    const total = 52_345
    const { client } = clientFals((tabel, _coloane, de) => {
      if (tabel !== 'recoltari') return gol
      const n = Math.max(0, Math.min(1000, total - de))
      return { data: Array.from({ length: n }, (_, i) => ({ id: `r${de + i}` })), error: null }
    })
    const date = await citesteDateAnual(client)
    expect(date.recoltari).toHaveLength(total)
  })
})
