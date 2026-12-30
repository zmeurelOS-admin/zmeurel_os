import { describe, expect, it } from 'vitest'

import { adresaFaraSecrete } from '@/lib/analytics/adresa-fara-secrete'

const O = 'https://caietulfermei.ro'

describe('adresa trimisă la Vercel (promptul 50)', () => {
  it('ascunde tokenurile din căi', () => {
    expect(adresaFaraSecrete(`${O}/invite/abc123`)).toBe(`${O}/invite/[token]`)
    expect(adresaFaraSecrete(`${O}/livrator/abc123/livrari`)).toBe(`${O}/livrator/[token]/livrari`)
    expect(adresaFaraSecrete(`${O}/a/xyz`)).toBe(`${O}/a/[token]`)
    expect(adresaFaraSecrete(`${O}/ajutor`)).toBe(`${O}/ajutor`)
  })

  it('păstrează doar utm_* din query', () => {
    expect(adresaFaraSecrete(`${O}/update-password?code=secret&utm_source=fb#access_token=s`)).toBe(`${O}/update-password?utm_source=fb`)
  })
})
