import { describe, expect, it } from 'vitest'

import { praguriPret, pretAcceptat, textSigur, verificaPret } from '@/lib/bani/pret-verificare'

describe('pragurile „Sigur?”', () => {
  it('sunt relative la prețul standard: sub 50%, peste 200%', () => {
    const praguri = praguriPret(30)
    expect(praguri).toMatchObject({ minim: 15, maxim: 60, minimFix: false, maximFix: false })
    expect(verificaPret(3, praguri)).toBe('sub')
    expect(verificaPret(5, praguri)).toBe('sub')
    expect(verificaPret(15, praguri)).toBe('ok')
    expect(verificaPret(30, praguri)).toBe('ok')
    expect(verificaPret(60, praguri)).toBe('ok')
    expect(verificaPret(60.01, praguri)).toBe('peste')
  })

  it('merg și la roșii (preț standard mic)', () => {
    const praguri = praguriPret(8)
    expect(verificaPret(9, praguri)).toBe('ok')
    expect(verificaPret(3.5, praguri)).toBe('sub')
  })

  it('folosesc pragurile fixe din Setări, fiecare doar pe partea lui', () => {
    const praguri = praguriPret(30, { minim: 20, maxim: null })
    expect(praguri).toMatchObject({ minim: 20, maxim: 60, minimFix: true, maximFix: false })
    expect(verificaPret(18, praguri)).toBe('sub')
    expect(praguriPret(30, { minim: 0, maxim: 45 })).toMatchObject({ minim: 15, maxim: 45, maximFix: true })
  })

  it('fără preț: „lipsa”; fără niciun prag: nu avertizează', () => {
    expect(verificaPret(0, praguriPret(30))).toBe('lipsa')
    expect(verificaPret(null, praguriPret(30))).toBe('lipsa')
    expect(verificaPret(-2, praguriPret(30))).toBe('lipsa')
    expect(verificaPret(3, praguriPret(0))).toBe('ok')
  })

  it('spune de ce întreabă', () => {
    expect(textSigur(3, praguriPret(30))).toEqual({
      titlu: 'Sigur? Prețul e foarte mic',
      detaliu: '3 lei/kg e mult sub prețul standard (30 lei/kg).',
    })
    expect(textSigur(95, praguriPret(30))?.detaliu).toBe('95 lei/kg e mult peste prețul standard (30 lei/kg).')
    expect(textSigur(18, praguriPret(30, { minim: 20, maxim: null }))?.detaliu).toBe('18 lei/kg e sub pragul de 20 lei/kg pus în Setări.')
    expect(textSigur(30, praguriPret(30))).toBeNull()
    expect(textSigur(0, praguriPret(30))).toBeNull()
  })

  it('acceptă un preț ciudat doar după confirmarea exact a acelui preț', () => {
    const praguri = praguriPret(30)
    expect(pretAcceptat(30, praguri, null)).toBe(true)
    expect(pretAcceptat(3, praguri, null)).toBe(false)
    expect(pretAcceptat(3, praguri, 3)).toBe(true)
    expect(pretAcceptat(4, praguri, 3)).toBe(false)
    expect(pretAcceptat(0, praguri, 0)).toBe(false)
  })
})
