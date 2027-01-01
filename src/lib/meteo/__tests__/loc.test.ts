import { describe, expect, it } from 'vitest'

import { locValid } from '@/lib/meteo/loc'

describe('locValid', () => {
  it.each([[null, null], [undefined, 26], ['', ''], [47, null], [0, 0], ['0', '0'], [91, 10]])('(%s, %s) nu e un loc', (lat, lon) => {
    expect(locValid(lat, lon)).toBeNull()
  })

  it('un loc bun, din număr sau din text', () => {
    expect(locValid('47.6', 26.2)).toEqual({ lat: 47.6, lon: 26.2 })
  })
})
