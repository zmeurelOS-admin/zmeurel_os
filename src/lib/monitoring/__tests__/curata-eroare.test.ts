import { describe, expect, it } from 'vitest'

import { amprenta, curataMesaj, curataPagina, curataStack, esteZgomot, numeBrowser } from '@/lib/monitoring/curata-eroare'

describe('curățarea erorilor (promptul 50)', () => {
  it('scoate emailul, telefonul, numele din ghilimele și valorile din cheile bazei', () => {
    const mesaj = curataMesaj(
      'duplicate key: Key (telefon, nume)=(0740 123 456, Ion Popescu) client "Ion Popescu" „Maria Ionescu” ion@example.test 0740123456',
    )
    expect(mesaj).not.toMatch(/Ion|Popescu|Maria|example|0740/)
    expect(mesaj).toContain('Key (telefon, nume)=(…)')
    expect(curataMesaj("Unknown client 'Vasile Pop' here")).toBe('Unknown client "…" here')
  })

  it('păstrează numele de proprietăți din erorile motorului JS', () => {
    expect(curataMesaj("TypeError: Cannot read properties of undefined (reading 'map')")).toContain("(reading 'map')")
    expect(curataMesaj("can't access property 'kg', x is undefined")).toContain("property 'kg'")
  })

  it('scoate parametrii din adrese (și argumentele React), tokenurile și id-urile', () => {
    expect(curataMesaj('Minified React error #31; visit https://react.dev/errors/31?args[]=Ion%20Popescu for details')).toBe(
      'Minified React error #31; visit https://react.dev/errors/31 for details',
    )
    const stack = curataStack(
      'Error: x\n    at f (https://caietulfermei.ro/a/TOKENsecret123:1:2)\n    at g (/parcele/11111111-2222-4333-8444-555555555555?q=Ion:3:4)',
    )
    expect(stack).not.toMatch(/TOKENsecret|1111|Ion/)
    expect(curataPagina('/parcele/11111111-2222-4333-8444-555555555555?x=1')).toBe('/parcele/[id]')
    expect(curataPagina('/invite/abc')).toBe('/invite/[token]')
    expect(curataPagina('/magazin/9f8e7d6c5b4a39281706')).toBe('/magazin/[id]')
    expect(curataPagina('/tratamente/capcane')).toBe('/tratamente/capcane')
  })

  it('taie la lungimile din bază', () => {
    expect(curataMesaj('x '.repeat(600)).length).toBeLessThanOrEqual(300)
    expect(curataStack('    at y\n'.repeat(600)).length).toBeLessThanOrEqual(2000)
  })

  it('aceeași eroare are aceeași amprentă', () => {
    expect(amprenta('a', 'Error: a\n    at f (x:1:2)')).toBe(amprenta('a', 'Error: a\n    at f (x:1:2)\n    at g (y)'))
    expect(amprenta('a', '')).not.toBe(amprenta('b', ''))
  })

  it('ignoră zgomotul', () => {
    expect(esteZgomot('ResizeObserver loop limit exceeded', '')).toBe(true)
    expect(esteZgomot('Script error.', '')).toBe(true)
    expect(esteZgomot('AbortError: The operation was aborted', '')).toBe(true)
    expect(esteZgomot('boom', 'at x (chrome-extension://abc/c.js:1:1)')).toBe(true)
    expect(esteZgomot('Java object is gone', '')).toBe(true)
    expect(esteZgomot('', '')).toBe(true)
    expect(esteZgomot('Cannot read properties of undefined', 'at x (/_next/a.js:1:1)')).toBe(false)
  })

  it('numește scurt browserul, cu Facebook', () => {
    expect(numeBrowser('Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490]')).toBe(
      'Android · Chrome 131 · Facebook',
    )
    expect(numeBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Version/18.0 Mobile/15E148 Safari/604.1')).toBe('iOS · Safari 18')
  })
})
