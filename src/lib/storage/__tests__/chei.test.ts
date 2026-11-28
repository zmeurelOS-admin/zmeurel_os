import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { cheieVeche, citesteCheie, scrieCheie, stergeCheie } from '@/lib/storage/chei'

// Cheile vechi (`zmeurel…`) sunt scrise aici intenționat: testul verifică preluarea lor (promptul 36, §B3).
describe('cheile din browser (promptul 36, §B3)', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('cheieVeche: aceeași cheie cu prefixul vechi, pentru _, : și -', () => {
    expect(cheieVeche('caiet_last_context')).toBe('zmeurel_last_context')
    expect(cheieVeche('caiet:primii-pasi-ascuns:u1')).toBe('zmeurel:primii-pasi-ascuns:u1')
    expect(cheieVeche('caiet-association-cart-v1')).toBe('zmeurel-association-cart-v1')
    expect(cheieVeche('demo_banner_dismissed')).toBeNull()
    expect(cheieVeche('caietul_x')).toBeNull()
  })

  it('preia cheia veche o singură dată: copiază sub numele nou și o șterge pe cea veche', () => {
    localStorage.setItem('zmeurel_last_context', 'association')
    expect(citesteCheie('caiet_last_context')).toBe('association')
    expect(localStorage.getItem('caiet_last_context')).toBe('association')
    expect(localStorage.getItem('zmeurel_last_context')).toBeNull()

    // A doua citire nu mai atinge cheia veche (nici dacă reapare).
    const getItem = vi.spyOn(Storage.prototype, 'getItem')
    expect(citesteCheie('caiet_last_context')).toBe('association')
    expect(getItem.mock.calls.map(([cheie]) => cheie)).toEqual(['caiet_last_context'])
  })

  it('cheia nouă câștigă; cheia veche rămasă se șterge la următoarea scriere', () => {
    localStorage.setItem('caiet_instalare', 'nou')
    localStorage.setItem('zmeurel_instalare', 'vechi')
    expect(citesteCheie('caiet_instalare')).toBe('nou')
    expect(scrieCheie('caiet_instalare', 'altul')).toBe(true)
    expect(localStorage.getItem('caiet_instalare')).toBe('altul')
    expect(localStorage.getItem('zmeurel_instalare')).toBeNull()
  })

  it('cheile cu sufix și sessionStorage', () => {
    localStorage.setItem('zmeurel:primii-pasi-ascuns:u1', '1')
    expect(citesteCheie('caiet:primii-pasi-ascuns:u1')).toBe('1')
    expect(citesteCheie('caiet:primii-pasi-ascuns:u2')).toBeNull()

    sessionStorage.setItem('zmeurel_session_id', 'sid-1')
    expect(citesteCheie('caiet_session_id', 'session')).toBe('sid-1')
    expect(sessionStorage.getItem('caiet_session_id')).toBe('sid-1')
    expect(sessionStorage.getItem('zmeurel_session_id')).toBeNull()
    expect(localStorage.getItem('caiet_session_id')).toBeNull()
  })

  it('stergeCheie le scoate pe amândouă', () => {
    localStorage.setItem('caiet:plan:intrebari-amanate', '{}')
    localStorage.setItem('zmeurel:plan:intrebari-amanate', '{}')
    stergeCheie('caiet:plan:intrebari-amanate')
    expect(localStorage.getItem('caiet:plan:intrebari-amanate')).toBeNull()
    expect(localStorage.getItem('zmeurel:plan:intrebari-amanate')).toBeNull()
  })

  it('stocarea plină: preluarea nu aruncă, întoarce valoarea veche și o lasă pe loc', () => {
    localStorage.setItem('zmeurel_instalare', '{"aSalvat":true}')
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    expect(() => citesteCheie('caiet_instalare')).not.toThrow()
    expect(citesteCheie('caiet_instalare')).toBe('{"aSalvat":true}')
    expect(localStorage.getItem('zmeurel_instalare')).toBe('{"aSalvat":true}')
    expect(scrieCheie('caiet_instalare', 'x')).toBe(false)
  })

  it('stocarea blocată (getItem / removeItem aruncă): nimic nu aruncă', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    expect(citesteCheie('caiet_last_context')).toBeNull()
    expect(() => stergeCheie('caiet_last_context')).not.toThrow()
    expect(() => scrieCheie('caiet_last_context', 'farm')).not.toThrow()
  })

  it('accesul la window.localStorage aruncă (Safari privat, setări): întoarce null, nu aruncă', () => {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage')
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Blocked', 'SecurityError')
      },
    })
    try {
      expect(citesteCheie('caiet_last_context')).toBeNull()
      expect(scrieCheie('caiet_last_context', 'farm')).toBe(false)
      expect(() => stergeCheie('caiet_last_context')).not.toThrow()
    } finally {
      if (descriptor) Object.defineProperty(window, 'localStorage', descriptor)
    }
  })
})
