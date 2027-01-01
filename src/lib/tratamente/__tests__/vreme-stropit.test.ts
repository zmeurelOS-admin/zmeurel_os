import { describe, expect, it } from 'vitest'

import { rezumatVremeStropit } from '@/lib/tratamente/avertismente'

describe('rândul de vreme din pasul „Când”', () => {
  it('10 km/h rămân 10 km/h: vântul nu se mai înmulțește cu 3,6', () => {
    expect(rezumatVremeStropit({ spray: { canSpray: true }, current: { windSpeed: 10, temp: 18 } })).toEqual({
      bun: true,
      detaliu: 'vânt 10 km/h · 18 °C',
    })
  })

  it('fără sfat (fără loc sau valori lipsă): niciun rând', () => {
    expect(rezumatVremeStropit({ current: { windSpeed: 10, temp: 18 } })).toBeNull()
    expect(rezumatVremeStropit(null)).toBeNull()
  })
})
