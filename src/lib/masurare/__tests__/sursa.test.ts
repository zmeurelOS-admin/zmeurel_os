import { describe, expect, it } from 'vitest'

import { adaugaUtm, parseazaSursa, referrerDeBaza, utmDin } from '@/lib/masurare/sursa'

const ORIGINE = 'https://caietulfermei.ro'

describe('sursa vizitei (promptul 50)', () => {
  it('ia doar utm_*, curățat și tăiat; fbclid rămâne afară', () => {
    expect(utmDin('?utm_source=%20facebook%20&utm_campaign=ian&fbclid=abc&next=/x')).toEqual({
      utm_source: 'facebook',
      utm_campaign: 'ian',
    })
    expect(utmDin(`?utm_content=${'a'.repeat(300)}`).utm_content).toHaveLength(100)
    expect(utmDin('?utm_source=')).toEqual({})
  })

  it('pune campania doar pe adresele aplicației, fără să o suprascrie', () => {
    const utm = { utm_source: 'facebook', utm_campaign: 'ian' }
    expect(adaugaUtm('/start', utm, ORIGINE)).toBe('/start?utm_source=facebook&utm_campaign=ian')
    expect(adaugaUtm('/login?mode=register#x', utm, ORIGINE)).toBe('/login?mode=register&utm_source=facebook&utm_campaign=ian#x')
    expect(adaugaUtm(`${ORIGINE}/auth/callback?next=%2Fdashboard`, utm, ORIGINE)).toBe(
      `${ORIGINE}/auth/callback?next=%2Fdashboard&utm_source=facebook&utm_campaign=ian`,
    )
    expect(adaugaUtm('https://wa.me/40700000000', utm, ORIGINE)).toBe('https://wa.me/40700000000')
    expect(adaugaUtm('//alt.ro/x', utm, ORIGINE)).toBe('//alt.ro/x')
    expect(adaugaUtm('/start?utm_source=alta', utm, ORIGINE)).toBe('/start?utm_source=alta')
    expect(adaugaUtm('/start', {}, ORIGINE)).toBe('/start')
  })

  it('de unde a venit: doar adresa de bază, niciodată a noastră', () => {
    expect(referrerDeBaza('https://m.facebook.com/l.php?u=secret', 'caietulfermei.ro')).toBe('https://m.facebook.com')
    expect(referrerDeBaza('https://caietulfermei.ro/start', 'caietulfermei.ro')).toBe('')
    expect(referrerDeBaza('android-app://com.facebook.katana', 'caietulfermei.ro')).toBe('')
    expect(referrerDeBaza('', 'caietulfermei.ro')).toBe('')
  })

  it('prima vizită ține 90 de zile', () => {
    const acum = Date.parse('2027-04-01T00:00:00Z')
    const text = (data: string) => JSON.stringify({ vizitator_id: 'x', prima_vizita: data })
    expect(parseazaSursa(text('2027-01-02T00:00:00Z'), acum)).not.toBeNull()
    expect(parseazaSursa(text('2026-12-31T00:00:00Z'), acum)).toBeNull()
    expect(parseazaSursa('stricat', acum)).toBeNull()
    expect(parseazaSursa(null, acum)).toBeNull()
  })
})
