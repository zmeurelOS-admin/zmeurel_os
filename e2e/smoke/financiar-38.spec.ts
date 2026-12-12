import { expect, test, type Page } from '@playwright/test'

import { ascultaErori, iesiDinCont, pornesteDemoNou } from './demo'

/**
 * Promptul 38-financiar, §4: raportul anual se deschide în demo la 360 și 1440 px, perioada se schimbă, iar
 * „Descarcă PDF” deschide fereastra de tipărire (interceptată: `window.open` întoarce o fereastră falsă care ține
 * HTML-ul). Capturile merg în `docs/redesign/capturi-38-financiar/`. Nu scrie nimic în demo.
 */

test.describe.configure({ mode: 'serial' })

const DIR = 'docs/redesign/capturi-38-financiar'

/** `window.open` → o fereastră falsă: HTML-ul scris ajunge în `window.__pdf38`, `print()` doar numără. */
async function intercepteazaTiparirea(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __pdf38: { html: string; tipariri: number } }
    w.__pdf38 = { html: '', tipariri: 0 }
    window.open = (() => ({
      document: {
        write: (html: string) => {
          w.__pdf38.html += html
        },
        close: () => undefined,
      },
      focus: () => undefined,
      print: () => {
        w.__pdf38.tipariri += 1
      },
    })) as unknown as typeof window.open
  })
}

const pdf = (page: Page) => page.evaluate(() => (window as unknown as { __pdf38: { html: string; tipariri: number } }).__pdf38)

test('raportul anual: telefon 360 și desktop 1440, perioada, PDF-ul', async ({ page, baseURL }) => {
  test.setTimeout(240_000)
  const erori = ascultaErori(page)
  await intercepteazaTiparirea(page)
  await page.setViewportSize({ width: 360, height: 780 })
  await pornesteDemoNou(page)

  // Telefon: intrarea din Rapoarte.
  await page.goto('/rapoarte', { waitUntil: 'load' })
  await page.getByRole('button', { name: /Raport anual/ }).click()
  await page.waitForURL(/\/rapoarte\/anual/)
  await expect(page.getByRole('heading', { name: 'Raport anual' })).toBeVisible()
  await expect(page.getByRole('region', { name: /Din 100 lei/ })).toBeVisible({ timeout: 30_000 })
  await page.screenshot({ path: `${DIR}/telefon-360-raport-anual.png`, fullPage: true })

  // Anul dinainte schimbă adresa; „Anul următor” revine.
  const an = new Date().getFullYear()
  await page.getByRole('button', { name: 'Anul dinainte' }).click()
  await page.waitForURL(new RegExp(`an=${an - 1}`))
  await page.getByRole('button', { name: 'Anul următor' }).click()
  await page.waitForURL(new RegExp(`an=${an}`))

  await page.getByRole('button', { name: /Descarcă PDF/ }).click()
  const telefonPdf = await pdf(page)
  expect(telefonPdf.tipariri).toBe(1)
  expect((telefonPdf.html.match(/class="pagina"/g) ?? []).length).toBe(4)

  // Desktop.
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/rapoarte/anual?an=${an}`, { waitUntil: 'load' })
  await expect(page.getByRole('table', { name: 'Cheltuielile pe categorii' })).toBeVisible({ timeout: 30_000 })
  await page.screenshot({ path: `${DIR}/desktop-1440-raport-anual.png` })

  await page.getByRole('tab', { name: 'Sezonul' }).click()
  await page.waitForURL(/de=\d{4}-03-01&pana=\d{4}-11-30/)
  await expect(page.getByLabel('De la')).toBeVisible()
  await page.screenshot({ path: `${DIR}/desktop-1440-raport-sezon.png` })

  // `addInitScript` repornește contorul la fiecare navigare: aici e prima tipărire de după `goto`.
  await page.getByRole('button', { name: /Descarcă PDF/ }).click()
  const desktopPdf = await pdf(page)
  expect(desktopPdf.tipariri).toBe(1)
  expect(desktopPdf.html).toContain('Raport financiar')
  expect((desktopPdf.html.match(/class="pagina"/g) ?? []).length).toBe(4)

  // Celelalte ecrane atinse de prompt, ca dovadă vizuală.
  for (const [ruta, nume] of [
    ['/rapoarte', 'rapoarte'],
    ['/cheltuieli', 'cheltuieli'],
    ['/vanzari?fara-pret=1', 'vanzari-fara-pret'],
  ] as const) {
    await page.goto(ruta, { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${DIR}/desktop-1440-${nume}.png` })
  }
  await page.setViewportSize({ width: 360, height: 780 })
  for (const [ruta, nume] of [
    ['/cheltuieli', 'cheltuieli'],
    ['/dashboard', 'acasa'],
  ] as const) {
    await page.goto(ruta, { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${DIR}/telefon-360-${nume}.png`, fullPage: true })
  }

  expect(erori, erori.join('\n')).toEqual([])
  await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
})
