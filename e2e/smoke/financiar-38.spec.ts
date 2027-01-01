import { expect, test, type Page } from '@playwright/test'

import { ascultaErori, iesiDinCont, pornesteDemoNou } from './demo'

/**
 * Promptul 38-financiar, §4: raportul anual se deschide în demo la 360 și 1440 px, perioada se schimbă, iar
 * „Descarcă PDF” deschide fereastra de tipărire (interceptată: `window.open` întoarce o fereastră falsă care ține
 * HTML-ul). Nu scrie nimic în demo. Capturile doar la cerere: `CAPTURI_FINANCIAR=<dosar>` (din promptul 40).
 */

test.describe.configure({ mode: 'serial' })

const DIR = process.env.CAPTURI_FINANCIAR || null
const captura = async (page: Page, nume: string, fullPage = false) => {
  if (DIR) await page.screenshot({ path: `${DIR}/${nume}.png`, fullPage })
}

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

  // Acasă își termină cererile înainte de prima plecare: una întreruptă (sesiunea Supabase) ar apărea ca eroare.
  await page.waitForLoadState('networkidle').catch(() => undefined)

  // Telefon: intrarea din Rapoarte.
  await page.goto('/rapoarte', { waitUntil: 'load' })
  await page.getByRole('button', { name: /Raport anual/ }).click()
  await page.waitForURL(/\/rapoarte\/anual/)
  await expect(page.getByRole('heading', { name: 'Raport anual' })).toBeVisible()
  await expect(page.getByRole('region', { name: /Din 100 lei/ })).toBeVisible({ timeout: 30_000 })
  await captura(page, 'telefon-360-raport-anual', true)

  // Anul dinainte schimbă adresa; „Anul următor” revine.
  const an = new Date().getFullYear()
  await page.getByRole('button', { name: 'Anul dinainte' }).click()
  await page.waitForURL(new RegExp(`an=${an - 1}`))
  await page.getByRole('button', { name: 'Anul următor' }).click()
  await page.waitForURL(new RegExp(`an=${an}`))

  await page.getByRole('button', { name: /Descarcă PDF/ }).click()
  const telefonPdf = await pdf(page)
  expect(telefonPdf.tipariri).toBe(1)
  // Pagina a 5-a: „Pe parcele” (promptul 44).
  expect((telefonPdf.html.match(/class="pagina"/g) ?? []).length).toBe(5)

  // Desktop.
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/rapoarte/anual?an=${an}`, { waitUntil: 'load' })
  await expect(page.getByRole('table', { name: 'Cheltuielile pe categorii' })).toBeVisible({ timeout: 30_000 })
  await captura(page, 'desktop-1440-raport-anual')

  await page.getByRole('tab', { name: 'Sezonul' }).click()
  await page.waitForURL(/de=\d{4}-03-01&pana=\d{4}-11-30/)
  await expect(page.getByLabel('De la')).toBeVisible()
  // În ianuarie și februarie, sezonul 1 martie – 30 noiembrie al anului n-a început: pagina spune că nu e nimic,
  // fără PDF (promptul 55). Paginile se verifică atunci pe un sezon care are date.
  const azi = new Date().toISOString().slice(0, 10)
  if (azi < `${an}-03-01`) {
    await expect(page.getByText(/nu e nimic notat încă/)).toBeVisible()
    await expect(page.getByRole('button', { name: /Descarcă PDF/ })).toBeDisabled()
    await page.goto(`/rapoarte/anual?de=${an - 1}-03-01&pana=${azi}`, { waitUntil: 'load' })
    await expect(page.getByRole('table', { name: 'Cheltuielile pe categorii' })).toBeVisible({ timeout: 30_000 })
  }
  await captura(page, 'desktop-1440-raport-sezon')

  // `addInitScript` repornește contorul la fiecare navigare: aici e prima tipărire de după `goto`.
  await page.getByRole('button', { name: /Descarcă PDF/ }).click()
  const desktopPdf = await pdf(page)
  expect(desktopPdf.tipariri).toBe(1)
  expect(desktopPdf.html).toContain('Raport financiar')
  expect((desktopPdf.html.match(/class="pagina"/g) ?? []).length).toBe(5)

  // Celelalte ecrane atinse de prompt, ca dovadă vizuală.
  for (const [ruta, nume] of [
    ['/rapoarte', 'rapoarte'],
    ['/cheltuieli', 'cheltuieli'],
    ['/vanzari?fara-pret=1', 'vanzari-fara-pret'],
  ] as const) {
    await page.goto(ruta, { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    await captura(page, `desktop-1440-${nume}`)
  }
  await page.setViewportSize({ width: 360, height: 780 })
  for (const [ruta, nume] of [
    ['/cheltuieli', 'cheltuieli'],
    ['/dashboard', 'acasa'],
  ] as const) {
    await page.goto(ruta, { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    await captura(page, `telefon-360-${nume}`, true)
  }

  expect(erori, erori.join('\n')).toEqual([])
  await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
})
