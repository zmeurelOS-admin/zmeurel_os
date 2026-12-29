// @vitest-environment node
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { hosturiExtrasezon } from '@/app/comanda/magazin'

/**
 * Worker-ul domeniilor retrase (promptul 51, §3): ce face și pe ce hosturi ia locul lui `/sw.js`.
 */

const radacina = path.resolve(__dirname, '../../../..')
const cere = createRequire(path.join(radacina, 'package.json'))

interface Rescriere {
  source: string
  destination: string
  has: Array<{ type: 'host'; value: string }>
}

const { matchHas } = cere('next/dist/shared/lib/router/utils/prepare-destination') as {
  matchHas: (request: unknown, query: object, has: Rescriere['has']) => unknown
}

const { rescrieriWorkerRetras } = cere('./src/lib/pwa/rescrieri-sw.js') as { rescrieriWorkerRetras: () => Rescriere[] }

/** Ce fișier primește cine cere `/sw.js` pe `host`, după regulile folosite de `next.config.js`. */
function workerul(host: string): string {
  const regula = rescrieriWorkerRetras().find((item) => item.source === '/sw.js' && matchHas({ headers: { host } }, {}, item.has))
  return regula?.destination ?? '/sw.js'
}

afterEach(() => vi.unstubAllEnvs())

describe('pe ce hosturi e worker-ul retras', () => {
  it.each(['zmeurel.ro', 'www.zmeurel.ro', 'comanda.zmeurel.ro', 'ZMEUREL.RO:443'])('%s: /sw-retras.js', (host) => {
    vi.stubEnv('SHOP_DOMAIN', '')
    expect(workerul(host)).toBe('/sw-retras.js')
  })

  it.each([
    'caietulfermei.ro',
    'www.caietulfermei.ro',
    'localhost:3000',
    '127.0.0.1:3000',
    'app.zmeurel.ro',
    'zmeurel-git-redesign.vercel.app',
    'altzmeurel.ro',
    'zmeurelxro',
  ])('%s: /sw.js rămâne cel obișnuit', (host) => {
    vi.stubEnv('SHOP_DOMAIN', '')
    expect(workerul(host)).toBe('/sw.js')
  })

  it('aceleași hosturi ca în aplicație, și cu SHOP_DOMAIN pus', () => {
    for (const domeniu of ['', 'magazin.exemplu.ro']) {
      vi.stubEnv('SHOP_DOMAIN', domeniu)
      const dinConfig = rescrieriWorkerRetras().map((item) => item.has[0].value.replaceAll('\\.', '.'))
      expect(dinConfig.sort()).toEqual(hosturiExtrasezon().sort())
    }
    expect(workerul('magazin.exemplu.ro')).toBe('/sw-retras.js')
  })
})

it('`next.config.js` pune regulile în `beforeFiles`', () => {
  const config = readFileSync(path.join(radacina, 'next.config.js'), 'utf8')
  expect(config).toContain("require('./src/lib/pwa/rescrieri-sw')")
  expect(config).toContain('beforeFiles: rescrieriWorkerRetras()')
})

describe('ce face worker-ul retras', () => {
  function porneste(chei: string[]) {
    const ascultatori = new Map<string, (event: { waitUntil: (p: Promise<unknown>) => void }) => void>()
    const ordine: string[] = []
    const self = {
      addEventListener: (nume: string, fn: (event: { waitUntil: (p: Promise<unknown>) => void }) => void) => ascultatori.set(nume, fn),
      skipWaiting: () => ordine.push('skipWaiting'),
      clients: { claim: async () => ordine.push('claim') },
      registration: { unregister: () => ordine.push('unregister') },
    }
    const caches = {
      keys: async () => chei,
      delete: async (cheie: string) => ordine.push(`sterge ${cheie}`),
    }
    const importScripts = vi.fn()
    const sursa = readFileSync(path.join(radacina, 'public/sw-retras.js'), 'utf8')
    new Function('self', 'caches', 'importScripts', sursa)(self, caches, importScripts)
    return { ascultatori, ordine, importScripts }
  }

  it('păstrează notificările și nu răspunde la nicio cerere', () => {
    const { ascultatori, importScripts } = porneste([])
    expect(importScripts).toHaveBeenCalledWith('/push-handlers.js')
    expect([...ascultatori.keys()].sort()).toEqual(['activate', 'install'])
  })

  it('trece imediat în locul celui vechi, golește toată memoria, apoi preia paginile; nu se scoate', async () => {
    const { ascultatori, ordine } = porneste(['pages-cache', 'api-cache', 'workbox-precache-v2'])
    ascultatori.get('install')!({ waitUntil: () => {} })
    let gata: Promise<unknown> = Promise.resolve()
    ascultatori.get('activate')!({ waitUntil: (p) => (gata = p) })
    await gata
    expect(ordine).toEqual(['skipWaiting', 'sterge pages-cache', 'sterge api-cache', 'sterge workbox-precache-v2', 'claim'])
  })
})
