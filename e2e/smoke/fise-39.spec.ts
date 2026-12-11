import { existsSync, readFileSync, writeFileSync } from 'node:fs'

import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { iesiDinCont, pornesteDemoNou } from './demo'

/**
 * Promptul 39, §1 — fișele de desktop pe forma tabelară: într-un demo nou, la 1440 × 900, fiecare dintre cele cinci
 * fișe (aplicarea de tratament, grupul de capcane, produsul din Magazie, analiza, parcela) se deschide în dreapta
 * listei, are grila detaliilor și cel puțin un tabel mic, iar panoul ei nu derulează (o fișă obișnuită încape).
 * Nu scrie nimic în demo. `FISE_STARE=<fișier .json în afara repo-ului>` păstrează sesiunea între rulări (la lucru).
 */

const STARE_SALVATA = process.env.FISE_STARE || null

const FISE = [
  { fisa: 'aplicare', cale: '/tratamente' },
  { fisa: 'capcane', cale: '/tratamente?tab=capcane' },
  { fisa: 'magazie', cale: '/tratamente/magazie' },
  { fisa: 'analiza', cale: '/tratamente?tab=analize' },
  { fisa: 'parcela', cale: '/parcele' },
] as const

test.describe.configure({ mode: 'serial' })

let context: BrowserContext
let page: Page

test.beforeAll(async ({ browser }) => {
  const stare = STARE_SALVATA && existsSync(STARE_SALVATA) ? JSON.parse(readFileSync(STARE_SALVATA, 'utf8')) : undefined
  context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    serviceWorkers: 'block',
    storageState: stare,
  })
  page = await context.newPage()
  page.on('dialog', (dialog) => void dialog.accept().catch(() => undefined))
  if (!stare) {
    await pornesteDemoNou(page)
    if (STARE_SALVATA) writeFileSync(STARE_SALVATA, JSON.stringify(await context.storageState()))
  }
})

test.afterAll(async ({ baseURL }) => {
  if (page && !STARE_SALVATA) await iesiDinCont(page, baseURL ?? 'http://localhost:3000').catch(() => undefined)
  await context?.close()
})

for (const { fisa, cale } of FISE) {
  test(`fișa „${fisa}” încape la 1440 × 900, cu grila și tabelul`, async () => {
    await page.goto(cale, { waitUntil: 'load' })
    const radacina = page.locator(`[data-fisa="${fisa}"]`)
    await expect(radacina).toBeVisible({ timeout: 30_000 })
    // Datele care vin după (jurnalul, mișcările, graficul) se așază înainte de măsurare.
    await page.waitForLoadState('networkidle').catch(() => undefined)
    await page.waitForTimeout(800)

    await expect(radacina.locator('dl').first()).toBeVisible()
    expect(await radacina.locator('table').count()).toBeGreaterThan(0)

    const masura = await radacina.evaluate((nod) => {
      let panou: HTMLElement | null = nod.parentElement
      while (panou && !['auto', 'scroll'].includes(getComputedStyle(panou).overflowY)) panou = panou.parentElement
      return panou ? { scroll: panou.scrollHeight, client: panou.clientHeight } : null
    })
    expect(masura, 'panoul fișei derulează singur').not.toBeNull()
    expect(masura!.scroll, `fișa „${fisa}” derulează: ${masura!.scroll} > ${masura!.client}`).toBeLessThanOrEqual(masura!.client + 1)
  })
}
