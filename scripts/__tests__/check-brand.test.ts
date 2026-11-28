import { execFileSync } from 'node:child_process'

import { describe, expect, it } from 'vitest'

import { regulaFisier, verificaFisiere } from '../check-brand-reguli.mjs'

// Promptul 36, §B5: „zmeurel” e interzis peste tot (cod, teste, comentarii), în afara excepțiilor cu motiv.
describe('check:brand', () => {
  it('pică pe un „zmeurel” nou într-un fișier oarecare, inclusiv în comentarii și teste', () => {
    const { abateri } = verificaFisiere([
      { cale: 'src/lib/nou.ts', continut: "export const x = 1\nconst cheie = 'zmeurel_ceva'\n" },
      { cale: 'src/lib/__tests__/nou.test.ts', continut: '// Ferma Zmeurel\n' },
      { cale: 'e2e/nou.spec.ts', continut: "await page.goto('https://zmeurel.ro')\n" },
      { cale: 'scripts/nou.mjs', continut: '/* ZMEUREL */\n' },
      { cale: 'public/nou.js', continut: "self.x = 'zmeurel'\n" },
    ])
    expect(abateri.map((abatere) => abatere.loc)).toEqual([
      'src/lib/nou.ts:2',
      'src/lib/__tests__/nou.test.ts:1',
      'e2e/nou.spec.ts:1',
      'scripts/nou.mjs:1',
      'public/nou.js:1',
    ])
  })

  it('nu pică în excepții și în fișierele generate; excepțiile apar la --lista cu motivul', () => {
    const { abateri, ramase } = verificaFisiere([
      { cale: 'src/app/comanda/ShopClient.tsx', continut: "const domeniu = 'comanda.zmeurel.ro'\n" },
      { cale: 'src/lib/auth/domenii-ascunse.ts', continut: "const vechi = 'demo.zmeurel.local'\n" },
      { cale: 'public/sw.js', continut: 'zmeurel\n' },
      { cale: 'src/lib/curat.ts', continut: "export const APP = 'Caietul Fermei'\n" },
    ])
    expect(abateri).toEqual([])
    expect(ramase.map((item) => item.loc)).toEqual(['src/app/comanda/ShopClient.tsx:1', 'src/lib/auth/domenii-ascunse.ts:1'])
    expect(ramase.every((item) => item.motiv.length > 10)).toBe(true)
  })

  it('fiecare excepție are motiv; un fișier vecin cu o excepție nu e acoperit', () => {
    expect(regulaFisier('src/lib/auth/domenii-ascunse.ts')?.tip).toBe('exceptie')
    expect(regulaFisier('src/lib/auth/domenii-ascunse-2.ts')).toBeNull()
    expect(regulaFisier('src/lib/storage/chei.ts')?.motiv).toMatch(/chei/)
    expect(regulaFisier('src/lib/brand.ts')?.motiv).toMatch(/CONTACT_EMAIL/)
  })

  it('codul de acum trece', () => {
    expect(() => execFileSync('node', ['scripts/check-brand.mjs'], { encoding: 'utf8', stdio: 'pipe' })).not.toThrow()
  })
})
