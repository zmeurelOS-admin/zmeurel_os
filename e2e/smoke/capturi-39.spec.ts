import { writeFileSync } from 'node:fs'

import { test, type BrowserContext, type Page } from '@playwright/test'

import { iesiDinCont, pornesteDemoNou } from './demo'

/**
 * Capturile raportului 39: cele cinci fișe și carcasa la 1440 × 900 (înainte / după) și aceleași ecrane la 360 px, ca
 * dovadă că telefonul nu s-a schimbat. Scrie și măsurătorile carcasei (bannerul demo, rândurile barei laterale) în
 * `carcasa.json`. Nu scrie nimic în demo. Doar la cerere:
 * `CAPTURI_39=<dosar> npx playwright test -c playwright.smoke.config.ts capturi-39`.
 */

const DIR = process.env.CAPTURI_39
test.skip(!DIR, 'doar la cerere (CAPTURI_39=<dosar>)')
test.describe.configure({ mode: 'serial' })

const FISE = [
  { nume: 'aplicare', cale: '/tratamente' },
  { nume: 'capcane', cale: '/tratamente?tab=capcane' },
  { nume: 'magazie', cale: '/tratamente/magazie' },
  { nume: 'analiza', cale: '/tratamente?tab=analize' },
  { nume: 'parcela', cale: '/parcele' },
] as const

let context: BrowserContext

async function captura(page: Page, fisier: string) {
  await page.waitForLoadState('networkidle').catch(() => undefined)
  await page.waitForTimeout(1_000)
  await page.screenshot({ path: `${DIR}/${fisier}.jpg`, type: 'jpeg', quality: 72, scale: 'css' })
}

test.beforeAll(async ({ browser }) => {
  context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ro-RO', timezoneId: 'Europe/Bucharest', serviceWorkers: 'block' })
  const page = await context.newPage()
  await pornesteDemoNou(page)
  await page.close()
})

test.afterAll(async ({ baseURL }) => {
  const page = context ? await context.newPage() : null
  if (page) await iesiDinCont(page, baseURL ?? 'http://localhost:3000').catch(() => undefined)
  await context?.close()
})

test('desktop 1440 × 900: fișele și carcasa', async () => {
  test.setTimeout(10 * 60_000)
  const page = await context.newPage()
  page.on('dialog', (dialog) => void dialog.accept().catch(() => undefined))
  const masuri: Record<string, unknown> = {}
  for (const { nume, cale } of FISE) {
    await page.goto(cale, { waitUntil: 'load' })
    await captura(page, `1440-${nume}`)
    // Panoul fișei = cel mai lat element din pagină care derulează singur (înainte și după, fără `data-fisa`).
    masuri[nume] = await page.evaluate(() => {
      const panouri = [...document.querySelectorAll('main *')].filter(
        (el): el is HTMLElement => el instanceof HTMLElement && ['auto', 'scroll'].includes(getComputedStyle(el).overflowY) && el.clientHeight > 200,
      )
      const panou = panouri.sort((a, b) => b.clientWidth - a.clientWidth)[0]
      return panou ? { scrollHeight: panou.scrollHeight, clientHeight: panou.clientHeight, deruleaza: panou.scrollHeight > panou.clientHeight + 1 } : null
    })
  }
  await page.goto('/dashboard', { waitUntil: 'load' })
  await captura(page, '1440-carcasa')
  masuri.carcasa = await page.evaluate(() => {
    const inaltime = (el: Element | null | undefined) => (el ? Math.round(el.getBoundingClientRect().height) : null)
    const banner = document.querySelector('[data-banner="demo"]') ?? document.querySelector('form[action="/api/auth/leave-demo"]')?.closest('div')
    const aside = document.querySelector('aside[aria-label="Navigare desktop"]')
    const linkuri = aside ? [...aside.querySelectorAll('nav a')].map((a) => inaltime(a) ?? 0) : []
    const zonaSubsol = aside?.querySelector('[data-subsol-bara]') ?? aside?.lastElementChild ?? null
    const subsol = zonaSubsol ? [...zonaSubsol.querySelectorAll('a, button')].map((el) => ({ text: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30), h: inaltime(el) })) : []
    const scrie = aside ? [...aside.querySelectorAll('nav a')].find((a) => /Scrie-mi/.test(a.textContent ?? '')) : null
    const textBanner = banner ? getComputedStyle(banner.querySelector('p, span') ?? banner).fontSize : null
    return { banner: inaltime(banner), textBanner, randBaraMax: Math.max(0, ...linkuri), scrieMi: inaltime(scrie ?? null) ?? null, subsol }
  })
  writeFileSync(`${DIR}/carcasa.json`, JSON.stringify(masuri, null, 2))
  await page.close()
})

test('telefon 360: aceleași ecrane și fișele deschise', async ({ browser }) => {
  test.setTimeout(10 * 60_000)
  const stare = await context.storageState()
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 800 },
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
    serviceWorkers: 'block',
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    storageState: stare,
  })
  const page = await ctx.newPage()
  page.on('dialog', (dialog) => void dialog.accept().catch(() => undefined))
  await page.goto('/dashboard', { waitUntil: 'load' })
  await captura(page, '360-carcasa')
  for (const { nume, cale } of FISE) {
    await page.goto(cale, { waitUntil: 'load' })
    await captura(page, `360-${nume}-lista`)
    // Primul rând al listei (pe telefon rândurile sunt butoane sau linkuri în `li`).
    const primul = page.locator('main li').locator('a, button').first()
    if (await primul.isVisible().catch(() => false)) {
      await primul.click({ timeout: 5_000 }).catch(() => undefined)
      await captura(page, `360-${nume}-fisa`)
    }
  }
  await ctx.close()
})
