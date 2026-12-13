import { existsSync, readFileSync } from 'node:fs'

import { test, type BrowserContext, type Page } from '@playwright/test'

import { iesiDinCont, pornesteDemoNou } from './demo'

/**
 * Capturile raportului 47 la 360 și 1440 × 900: meniul, Mai mult, Setări și (cu `CAPTURI_47_ADMIN=<fișier html>`)
 * tabelul din Admin, randat din componentă cu date inventate (demo-ul nu are superadmin). Nu scrie nimic în demo.
 * Doar la cerere: `CAPTURI_47=<dosar> npx playwright test -c playwright.smoke.config.ts capturi-47`.
 */

const DIR = process.env.CAPTURI_47
const ADMIN = process.env.CAPTURI_47_ADMIN
test.skip(!DIR, 'doar la cerere (CAPTURI_47=<dosar>)')

const MARIMI = [
  { nume: '360', width: 360, height: 740 },
  { nume: '1440', width: 1440, height: 900 },
]

let context: BrowserContext

async function captura(page: Page, fisier: string) {
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.waitForTimeout(1_000)
  await page.screenshot({ path: `${DIR}/${fisier}.jpg`, type: 'jpeg', quality: 72, scale: 'css' })
}

test('capturi fără Asociație', async ({ browser, baseURL }) => {
  context = await browser.newContext({ viewport: { width: 360, height: 740 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', serviceWorkers: 'block' })
  const page = await context.newPage()
  await pornesteDemoNou(page)
  for (const { nume, width, height } of MARIMI) {
    await page.setViewportSize({ width, height })
    // Meniul: bara laterală pe desktop, bara de jos pe telefon (ambele se văd pe Acasă).
    for (const [eticheta, cale] of [['meniu', '/dashboard'], ['mai-mult', '/mai-mult'], ['setari', '/settings']] as const) {
      await page.goto(cale, { waitUntil: 'load' })
      await captura(page, `${eticheta}-${nume}`)
    }
    if (ADMIN && existsSync(ADMIN)) {
      await page.goto('/pagina-care-nu-exista', { waitUntil: 'load' })
      await page.evaluate((html) => {
        const cadru = document.createElement('div')
        cadru.style.cssText = 'position:fixed;inset:0;overflow:auto;padding:12px;z-index:100;background:var(--page-bg, #fff)'
        cadru.innerHTML = html
        document.body.appendChild(cadru)
      }, readFileSync(ADMIN, 'utf8'))
      await captura(page, `admin-${nume}`)
    }
  }
  await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
  await context.close()
})
