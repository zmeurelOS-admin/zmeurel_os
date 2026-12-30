import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { captureReactError } from '@/lib/monitoring/report-error'
import { MAXIM_PE_SESIUNE, __reseteazaEroriPentruTeste, trimiteEroare } from '@/lib/monitoring/trimite-eroare'

const fetchSpy = vi.fn(async () => new Response(null, { status: 204 }))
const corpuri = () => fetchSpy.mock.calls.map((call) => JSON.parse(String((call as unknown as [string, RequestInit])[1].body)))

beforeEach(() => {
  __reseteazaEroriPentruTeste()
  fetchSpy.mockClear()
  vi.stubGlobal('fetch', fetchSpy)
  window.history.pushState({}, '', '/comenzi')
})

afterEach(() => vi.unstubAllGlobals())

describe('trimiterea erorilor (promptul 50)', () => {
  it('trimite mesajul curățat, fără detaliile obiectului', () => {
    trimiteEroare({ code: '23505', message: 'duplicate "Ion"', details: 'Ion Popescu' }, 'promisiune')
    expect(corpuri()).toMatchObject([{ sursa: 'promisiune', mesaj: '23505: duplicate "…"', pagina: '/comenzi' }])
    expect(JSON.stringify(corpuri())).not.toContain('Popescu')
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0)
  })

  it('o dată pe sesiune și pagină, cel mult 10', () => {
    const eroare = new Error('boom')
    trimiteEroare(eroare, 'ecran')
    trimiteEroare(eroare, 'fereastra')
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    window.history.pushState({}, '', '/stocuri')
    trimiteEroare(eroare, 'ecran')
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    for (let i = 0; i < 20; i += 1) trimiteEroare(new Error(`alta ${i}`), 'ecran')
    expect(fetchSpy).toHaveBeenCalledTimes(MAXIM_PE_SESIUNE)
    expect(new Set(corpuri().map((corp) => corp.sesiune)).size).toBe(1)
  })

  it('nu aruncă și nu trimite zgomot; ecranele de eroare trec pe aici', () => {
    trimiteEroare('ResizeObserver loop completed with undelivered notifications.', 'fereastra')
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockImplementationOnce(() => {
      throw new Error('fără rețea')
    })
    expect(() => trimiteEroare(new Error('x'), 'ecran')).not.toThrow()
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    captureReactError(new Error('din ecran'), { component: 'Test' })
    consola.mockRestore()
    expect(corpuri().at(-1)).toMatchObject({ sursa: 'ecran', mesaj: 'din ecran' })
  })
})
