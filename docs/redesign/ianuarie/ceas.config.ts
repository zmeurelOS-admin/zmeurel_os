import path from 'node:path'

import { chromium, defineConfig, test, type Browser } from '@playwright/test'

import baza from '../../../playwright.smoke.config'

/**
 * Setul smoke cu ceasul mutat (promptul 55). Nu schimbă niciun test: pornește serverul cu `ceas.cjs` și pune același
 * ceas în fiecare pagină. Rulare (după `npm run build`), câte o zi odată:
 *   CEAS_ZI=2027-07-15 NODE_OPTIONS="--require ./docs/redesign/ianuarie/ceas.cjs" \
 *     npx playwright test -c docs/redesign/ianuarie/ceas.config.ts pasi-principali
 */
const zi = process.env.CEAS_ZI
if (!zi) throw new Error('Lipsește CEAS_ZI=AAAA-LL-ZZ')
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { scriptBrowser } = require(path.join(__dirname, 'ceas.cjs')) as { scriptBrowser: string }

const port = Number(process.env.CEAS_PORT ?? 3055)
const adresa = `http://localhost:${port}`

const marcat = chromium as unknown as { __ceas?: boolean }
if (!marcat.__ceas) {
  marcat.__ceas = true
  const porneste = chromium.launch.bind(chromium)
  chromium.launch = async (optiuni) => {
    const browser: Browser = await porneste(optiuni)
    const contextNou = browser.newContext.bind(browser)
    browser.newContext = async (o) => {
      const context = await contextNou(o)
      await context.addInitScript(scriptBrowser)
      return context
    }
    return browser
  }
}

/** `CEAS_FARA_SERIE=1`: după un eșec rulează și restul fișierului (fiecare eșec pornește un demo nou). */
if (process.env.CEAS_FARA_SERIE === '1') test.describe.configure = () => undefined

export default defineConfig({
  ...baza,
  testDir: path.join(__dirname, '../../../e2e/smoke'),
  outputDir: process.env.CEAS_OUT ?? path.join(__dirname, '../../../test-results-ceas'),
  use: { ...baza.use, baseURL: adresa, trace: 'off' },
  webServer: {
    command: `npx next start -p ${port}`,
    cwd: path.join(__dirname, '../../..'),
    url: adresa,
    env: { ...(process.env as Record<string, string>), AI_FERMA_SIMULATA: '1' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
