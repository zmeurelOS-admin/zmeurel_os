import { describe, expect, it } from 'vitest'

import { hotaraste } from '../publicare-reguli.mjs'

const A = 'aaaaaaaa1'
const B = 'bbbbbbbb2'
const pub = (sha: string, stare: string, contine = true) => ({ sha, stare, contine })
const h = (publicari: ReturnType<typeof pub>[], altele: { headMain?: string; expirat?: boolean } = {}) =>
  hotaraste({ sha: A, headMain: A, expirat: false, publicari, ...altele })

describe('când rulează proba de pe site', () => {
  it('publicarea commitului a reușit', () => {
    expect(h([pub(A, 'success')])).toEqual({ actiune: 'ruleaza', nota: '' })
  })

  it('încă se publică: așteaptă (publicarea dinainte, reușită, nu-l conține)', () => {
    expect(h([pub(A, 'pending'), pub('vechi', 'success', false)]).actiune).toBe('asteapta')
    expect(h([pub('vechi', 'success', false)]).actiune).toBe('asteapta')
  })

  it('între timp a apărut una mai nouă care conține commitul: rulează pe ea', () => {
    const rezultat = h([pub(B, 'success'), pub(A, 'failure')], { headMain: B })
    expect(rezultat.actiune).toBe('ruleaza')
    expect(rezultat.nota).toContain(B.slice(0, 8))
  })

  it('publicarea vârfului din main eșuează: pică', () => {
    expect(h([pub(A, 'failure')]).actiune).toBe('esec')
    expect(h([pub(B, 'failure'), pub(A, 'pending')], { headMain: B }).actiune).toBe('esec')
  })

  it('sărită sau anulată fiindcă a venit alta: la expirare nu pică', () => {
    const publicari = [pub(B, 'pending'), pub('vechi', 'success', false)]
    expect(h(publicari, { headMain: B }).actiune).toBe('asteapta')
    expect(h(publicari, { headMain: B, expirat: true }).actiune).toBe('sarita')
  })

  it('la expirare, fără nimic mai nou: pică', () => {
    expect(h([pub('vechi', 'success', false)], { expirat: true }).actiune).toBe('esec')
  })
})
