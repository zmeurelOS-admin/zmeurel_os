import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MasurariVercel } from '@/components/analytics/MasurariVercel'

import { __uitaIntrareaPentruTeste } from '@/lib/masurare/intrare'
import {
  CHEIE_NU_NUMARA,
  CHEIE_SURSA,
  __reseteazaMasurareaPentruTeste,
  esteRefuzata,
  noteazaEveniment,
  nuMaNumara,
  opresteMasurarea,
} from '@/lib/masurare/trimite'

const fetchSpy = vi.fn(async () => new Response(null, { status: 204 }))

type Filtru = (eveniment: { url: string }) => { url: string } | null
const vercel = vi.hoisted(() => ({ filtre: [] as unknown[] }))
const prinde = ({ beforeSend }: { beforeSend: unknown }) => {
  vercel.filtre.push(beforeSend)
  return null
}
vi.mock('@vercel/analytics/next', () => ({ Analytics: (props: { beforeSend: unknown }) => prinde(props) }))
vi.mock('@vercel/speed-insights/next', () => ({ SpeedInsights: (props: { beforeSend: unknown }) => prinde(props) }))

function deschide(cale: string) {
  window.history.pushState({}, '', cale)
}

/** O pagină nouă: memoria dispare, stocarea browserului rămâne. */
function reincarca(cale: string) {
  __uitaIntrareaPentruTeste()
  __reseteazaMasurareaPentruTeste()
  deschide(cale)
}

const corpuri = () => fetchSpy.mock.calls.map((call) => JSON.parse(String((call as unknown as [string, RequestInit])[1].body)))

beforeEach(() => {
  window.localStorage.clear()
  fetchSpy.mockClear()
  vi.stubGlobal('fetch', fetchSpy)
  reincarca('/?utm_source=facebook&utm_campaign=test-unu&fbclid=PROBA-clic')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('măsurarea (promptul 50)', () => {
  it('prima pagină publică trimite din prima o singură „vizita”', () => {
    noteazaEveniment('vizita')
    noteazaEveniment('vizita')
    expect(corpuri()).toMatchObject([
      { eveniment: 'vizita', date: { pagina: '/', utm_source: 'facebook', utm_campaign: 'test-unu' } },
    ])
    expect(corpuri()[0].vizitator).toMatch(/^[0-9a-f-]{36}$/)
    expect(JSON.stringify(corpuri())).not.toContain('PROBA-clic')
    expect(window.localStorage.getItem(CHEIE_SURSA)).not.toBeNull()
  })

  it('după „Nu mă număra” nu mai pleacă nimic, nici la reîncărcare, și prima vizită e ștearsă', () => {
    noteazaEveniment('vizita')
    fetchSpy.mockClear()
    nuMaNumara()
    expect(window.localStorage.getItem(CHEIE_SURSA)).toBeNull()
    noteazaEveniment('demo_deschis')
    reincarca('/?utm_campaign=test-doi')
    noteazaEveniment('vizita')
    noteazaEveniment('inregistrare_inceputa')
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(Object.keys(window.localStorage)).toEqual([CHEIE_NU_NUMARA])
  })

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

  it('nu numără raportul public, invitația, livratorul, pagina afacerii și contul real', () => {
    for (const cale of ['/a/token', '/invite/token', '/livrator/token', '/comanda']) {
      reincarca(cale)
      noteazaEveniment('vizita')
    }
    reincarca('/')
    opresteMasurarea()
    noteazaEveniment('vizita')
    expect(fetchSpy).not.toHaveBeenCalled()
  })
})

describe('statistica Vercel', () => {
  it('după „Nu mă număra” nu mai trimite nimic', () => {
    vercel.filtre.length = 0
    renderToStaticMarkup(createElement(MasurariVercel))
    const filtre = vercel.filtre as Filtru[]
    const eveniment = { url: 'https://caietulfermei.ro/' }
    expect(filtre).toHaveLength(2)
    expect(filtre.map((filtru) => filtru(eveniment))).toEqual([eveniment, eveniment])
    nuMaNumara()
    expect(filtre.map((filtru) => filtru(eveniment))).toEqual([null, null])
  })
})

describe('stocarea blocată', () => {
  it('nu aruncă; id-ul și „Nu mă număra” țin cât e pagina deschisă', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    try {
      noteazaEveniment('vizita')
      noteazaEveniment('demo_deschis')
      const [prima, aDoua] = corpuri()
      expect(aDoua.vizitator).toBe(prima.vizitator)
      expect(() => nuMaNumara()).not.toThrow()
      expect(esteRefuzata()).toBe(true)
      noteazaEveniment('demo_pornit')
      expect(fetchSpy).toHaveBeenCalledTimes(2)
    } finally {
      set.mockRestore()
      get.mockRestore()
    }
  })
})
