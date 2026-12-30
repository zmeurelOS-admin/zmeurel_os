import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CHEIE_ACORD, CHEIE_SURSA, __uitaAcordulPentruTeste, citesteAcord, masurareaPermisa, scrieAcord } from '@/lib/masurare/acord'
import { __uitaIntrareaPentruTeste, cuSursa } from '@/lib/masurare/intrare'
import { CHEIE_NU_NUMARA, __reseteazaMasurareaPentruTeste, noteazaEveniment, opresteMasurarea } from '@/lib/masurare/trimite'

const fetchSpy = vi.fn(async () => new Response(null, { status: 204 }))

function deschide(cale: string) {
  window.history.pushState({}, '', cale)
}

/** O pagină nouă: memoria dispare, stocarea browserului rămâne. */
function reincarca(cale: string) {
  __uitaIntrareaPentruTeste()
  __reseteazaMasurareaPentruTeste()
  __uitaAcordulPentruTeste()
  deschide(cale)
}

const corpuri = () => fetchSpy.mock.calls.map((call) => JSON.parse(String((call as unknown as [string, RequestInit])[1].body)))

beforeEach(() => {
  window.localStorage.clear()
  fetchSpy.mockClear()
  vi.stubGlobal('fetch', fetchSpy)
  reincarca('/?utm_source=facebook&utm_campaign=test-unu&fbclid=abc')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('fără acord (comutatorul pornit)', () => {
  it('nu scrie nimic în browser și nu trimite nimic', () => {
    noteazaEveniment('vizita')
    expect(window.localStorage.length).toBe(0)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('după „Refuz”: doar alegerea rămâne; campania merge mai departe doar prin adresă', () => {
    noteazaEveniment('vizita')
    scrieAcord('masurare', 'nu')
    expect(Object.keys(window.localStorage)).toEqual([CHEIE_ACORD])
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(cuSursa('/start')).toBe('/start?utm_source=facebook&utm_campaign=test-unu')
  })

  it('„Accept” pe aceeași pagină trimite vizita care aștepta', () => {
    noteazaEveniment('vizita')
    scrieAcord('masurare', 'da')
    expect(corpuri()).toMatchObject([
      { eveniment: 'vizita', date: { pagina: '/', utm_source: 'facebook', utm_campaign: 'test-unu' } },
    ])
    expect(corpuri()[0].vizitator).toMatch(/^[0-9a-f-]{36}$/)
    expect(JSON.stringify(corpuri())).not.toContain('abc')
  })

  it('pe „false”, numără din prima și „Nu mă număra” oprește', () => {
    expect(masurareaPermisa({}, false)).toBe(true)
    expect(masurareaPermisa({ masurare: 'nu' }, false)).toBe(false)
    expect(masurareaPermisa({}, true)).toBe(false)
  })
})

describe('cu acord', () => {
  beforeEach(() => scrieAcord('masurare', 'da'))

  it('prima campanie rămâne, a doua nu o suprascrie; același vizitator', () => {
    noteazaEveniment('vizita')
    reincarca('/start?utm_source=google&utm_campaign=test-doi')
    noteazaEveniment('demo_deschis')
    const [prima, aDoua] = corpuri()
    expect(aDoua.vizitator).toBe(prima.vizitator)
    expect(aDoua.date).toMatchObject({ utm_source: 'facebook', utm_campaign: 'test-unu', pagina: '/start' })
  })

  it('după 90 de zile, altă primă vizită', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-05T10:00:00Z'))
    reincarca('/?utm_campaign=test-unu')
    noteazaEveniment('vizita')
    vi.setSystemTime(new Date('2027-04-10T10:00:00Z'))
    reincarca('/?utm_campaign=test-doi')
    noteazaEveniment('vizita')
    const [prima, aDoua] = corpuri()
    expect(aDoua.vizitator).not.toBe(prima.vizitator)
    expect(aDoua.date.utm_campaign).toBe('test-doi')
  })

  it('același eveniment pleacă o dată pe pagină', () => {
    noteazaEveniment('vizita')
    noteazaEveniment('vizita')
    expect(fetchSpy).toHaveBeenCalledTimes(1)
  })

  it('„Refuz” mai târziu șterge prima vizită', () => {
    noteazaEveniment('vizita')
    expect(window.localStorage.getItem(CHEIE_SURSA)).not.toBeNull()
    scrieAcord('masurare', 'nu')
    expect(window.localStorage.getItem(CHEIE_SURSA)).toBeNull()
  })

  it('nu numără raportul public, invitația, livratorul, browserul superadminului și contul real', () => {
    for (const cale of ['/a/token', '/invite/token', '/livrator/token', '/comanda']) {
      reincarca(cale)
      noteazaEveniment('vizita')
    }
    reincarca('/')
    window.localStorage.setItem(CHEIE_NU_NUMARA, '1')
    noteazaEveniment('vizita')
    window.localStorage.removeItem(CHEIE_NU_NUMARA)
    opresteMasurarea()
    noteazaEveniment('vizita')
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe('stocarea blocată', () => {
  it('nu aruncă; alegerea și id-ul țin cât e pagina deschisă', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    try {
      expect(() => scrieAcord('masurare', 'da')).not.toThrow()
      expect(citesteAcord().masurare).toBe('da')
      noteazaEveniment('vizita')
      noteazaEveniment('demo_deschis')
      const [prima, aDoua] = corpuri()
      expect(aDoua.vizitator).toBe(prima.vizitator)
    } finally {
      set.mockRestore()
      get.mockRestore()
    }
  })
})
