// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { cererePeRulare, codIesire, importuriNextDist, mesajLipsa, verificaUrme } from '../build-reguli.mjs'

function proiect(fisiere: Record<string, string>): string {
  const radacina = mkdtempSync(path.join(tmpdir(), 'urme-'))
  for (const [cale, continut] of Object.entries(fisiere)) {
    mkdirSync(path.dirname(path.join(radacina, cale)), { recursive: true })
    writeFileSync(path.join(radacina, cale), continut)
  }
  return radacina
}

const VENDORED = 'node_modules/next/dist/server/route-modules/pages/vendored/contexts/app-router-context.js'
const ORIGINAL = 'node_modules/next/dist/shared/lib/app-router-context.shared-runtime.js'
const urma = (...fisiere: string[]) => JSON.stringify({ version: 1, files: fisiere.map((f) => `../../../../${f}`) })

describe('nimic din next/dist în src/', () => {
  it('prinde import, require și import(), nu și testele sau comentariile', () => {
    const radacina = proiect({
      'src/a.tsx': "import { x } from 'next/dist/shared/lib/x'\n",
      'src/b.ts': 'const y = require("next/dist/y")\nawait import(`next/dist/z`)\n',
      'src/c.ts': '// Nu importa nimic din `next/dist`.\nimport Link from \'next/link\'\n',
      'src/__tests__/d.test.ts': "import 'next/dist/d'\n",
    })
    expect(importuriNextDist(radacina)).toEqual(['src/a.tsx:1', 'src/b.ts:1', 'src/b.ts:2'])
  })

  it('src/ din proiect e curat', () => {
    expect(importuriNextDist(process.cwd())).toEqual([])
  })
})

describe('urmele build-ului', () => {
  it('redirecționarea din Next e cea pe care o aplicăm', () => {
    const hook = readFileSync(path.join(process.cwd(), 'node_modules/next/dist/server/require-hook.js'), 'utf8')
    expect(hook).toContain("if (request.endsWith('.shared-runtime'))")
    expect(hook).toContain("`next/dist/server/route-modules/pages/vendored/contexts/${path.basename(request, '.shared-runtime')}`")
    expect(cererePeRulare('next/dist/shared/lib/app-router-context.shared-runtime')).toBe(
      'next/dist/server/route-modules/pages/vendored/contexts/app-router-context',
    )
  })

  const pagina = '.next/server/app/start/page.js'
  const cuPagina = (fisiereUrma: string) =>
    proiect({
      [pagina]: 'require("next/dist/shared/lib/app-router-context.shared-runtime");require("fs");require("optional-lipsa")',
      [`${pagina}.nft.json`]: fisiereUrma,
      [VENDORED]: 'module.exports = 1',
      [ORIGINAL]: 'module.exports = 2',
    })

  it('modulul spre care redirecționează Next, lipsă din urmă, oprește build-ul și pe Vercel', () => {
    const r = verificaUrme(cuPagina(urma(ORIGINAL)))
    expect([...r.lipsa.keys()]).toEqual([VENDORED])
    expect([...r.lipsa.get(VENDORED)!.pagini]).toEqual(['app/start/page.js'])
    expect([...r.nerezolvate]).toEqual(['optional-lipsa'])
    expect(codIesire(r, true)).toBe(1)
    expect(codIesire(r, false)).toBe(1)
  })

  it('cu modulul în urmă, trece', () => {
    const r = verificaUrme(cuPagina(urma(ORIGINAL, VENDORED)))
    expect(r.lipsa.size).toBe(0)
    expect(codIesire(r, false)).toBe(0)
  })

  it.each(['nu e json', JSON.stringify({ version: 2, files: [] })])('urmă necitibilă sau format nou (%s): pică în GitHub, pe Vercel doar avertizează', (continut) => {
    const r = verificaUrme(cuPagina(continut))
    expect(r.erori.length).toBeGreaterThan(0)
    expect(codIesire(r, false)).toBe(2)
    expect(codIesire(r, true)).toBe(0)
  })

  it('fără build sau fără urme e o eroare a verificării, nu „trece”', () => {
    expect(codIesire(verificaUrme(proiect({ 'x.txt': '' })), false)).toBe(2)
    expect(codIesire(verificaUrme(proiect({ '.next/server/app/a.js': '' })), false)).toBe(2)
  })

  it('mesajul spune modulul, primele 5 pagini și câte mai sunt', () => {
    const pagini = new Set(['g', 'f', 'e', 'd', 'c', 'b', 'a'])
    const text = mesajLipsa(new Map([[VENDORED, { cerere: 'x.shared-runtime', pagini }]]))
    expect(text).toContain(`Modul: ${VENDORED}`)
    expect(text).toContain('pagini: a, b, c, d, e și încă 2')
    expect(text).toContain('Ce e de făcut')
  })
})
