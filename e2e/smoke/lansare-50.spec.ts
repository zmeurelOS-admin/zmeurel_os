/**
 * Promptul 50 („Pregătirea lansării beta”), pe serverul local cu build de producție (`npm run build`, apoi
 * `npx playwright test -c playwright.smoke.config.ts lansare-50`).
 *
 * Fără variabile, testele doar citesc pagini publice (și pornesc un demo nou, ca setul smoke).
 * `LANSARE_CONT_NOU=1`: face și un cont de test nou (`lansare50-…@example.test`) prin interfață, cu ferma lui. Baza e
 * cea de producție: contul rămâne (nu se șterge nimic), de aceea testul rulează doar la cerere.
 */
import { randomUUID } from 'node:crypto'

import { expect, test } from '@playwright/test'

import { ascultaErori, iesiDinCont, pornesteDemoNou } from './demo'

const UA_FACEBOOK =
  'Mozilla/5.0 (Linux; Android 14; SM-A546B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/495.0.0.0.0;]'

test.describe('§2 Contul nou de pe prima pagină', () => {
  test('360 px: contul nou e principal, demo-ul secundar, „Ajutor” duce la WhatsApp', async ({ page }) => {
    const erori = ascultaErori(page)
    await page.setViewportSize({ width: 360, height: 780 })
    await page.goto('/', { waitUntil: 'load' })

    const antet = page.getByRole('banner', { name: 'Antet' })
    await expect(antet.getByRole('link', { name: 'Intră' })).toBeVisible()
    await expect(antet.getByRole('link', { name: 'Cont gratuit' })).toHaveAttribute('href', /\/login\?mode=register/)
    await expect(page.getByRole('link', { name: 'Fă-ți cont gratuit' })).toHaveCount(2) // hero și final
    await expect(page.getByRole('link', { name: 'Încearcă fără cont' })).toHaveCount(2)
    await expect(page.getByRole('link', { name: 'Am deja cont' })).toBeVisible()
    await expect(page.getByRole('contentinfo', { name: 'Subsol' }).getByRole('link', { name: 'Ajutor' })).toHaveAttribute(
      'href',
      /^https:\/\/wa\.me\//,
    )
    // Nimic lat: pagina nu derulează pe orizontală.
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    expect(erori).toEqual([])
  })

  test('/register păstrează parametrii din reclamă', async ({ page }) => {
    await page.goto('/register?utm_source=facebook&utm_campaign=test-lansare', { waitUntil: 'load' })
    await expect(page).toHaveURL(/\/login\?.*mode=register/)
    await expect(page).toHaveURL(/utm_source=facebook/)
    await expect(page).toHaveURL(/utm_campaign=test-lansare/)
  })

  test('emailul scris se vede întreg sub câmp și se corectează pe loc', async ({ page }) => {
    await page.goto('/login?mode=register', { waitUntil: 'load' })
    await page.locator('#register-email').fill('Ion.Popescu@gmial.com')
    await expect(page.getByTestId('email-scris')).toContainText('ion.popescu@gmial.com')
    await page.locator('#register-email').fill('ion.popescu@gmail.com')
    await expect(page.getByTestId('email-scris')).toContainText('ion.popescu@gmail.com')
  })

  test.describe('în browserul din Facebook', () => {
    test.use({ userAgent: UA_FACEBOOK })

    test('emailul e primul, fără butonul Google', async ({ page }) => {
      await page.goto('/login?mode=register', { waitUntil: 'load' })
      await expect(page.getByText('Ca să intri cu Google, deschide pagina în Chrome sau Safari.')).toBeVisible()
      await expect(page.getByRole('button', { name: /Google/ })).toHaveCount(0)
      const camp = await page.locator('#register-email').boundingBox()
      const nota = await page.getByText('Ca să intri cu Google').boundingBox()
      expect(camp!.y).toBeLessThan(nota!.y)

      await page.goto('/start', { waitUntil: 'load' })
      await expect(page.getByRole('link', { name: 'Îmi fac cont cu email' })).toBeVisible()
      await expect(page.getByRole('button', { name: /Google/ })).toHaveCount(0)
    })
  })

  test('din demo: rândul din Acasă deschide contul nou; „Intră” închide demo-ul', async ({ page }) => {
    test.setTimeout(180_000)
    await pornesteDemoNou(page)
    await page.getByRole('button', { name: /Îți place\? Fă-ți contul tău/ }).click()
    await expect(page).toHaveURL(/\/login\?mode=register/)
    await expect(page.locator('#register-email')).toBeVisible()
    // Proxy-ul nu mai trimite înapoi în demo.
    await page.reload({ waitUntil: 'load' })
    await expect(page).toHaveURL(/\/login\?mode=register/)
    await page.getByRole('link', { name: 'Intră', exact: true }).click()
    await expect(page).toHaveURL(/\/login$/, { timeout: 30_000 })
    await expect(page.locator('#login-email')).toBeVisible()
  })

  test('demo → cont de test nou → numele fermei → Acasă, pe ferma nouă', async ({ page, baseURL }) => {
    test.skip(process.env.LANSARE_CONT_NOU !== '1', 'Face un cont nou în baza de producție: doar cu LANSARE_CONT_NOU=1.')
    test.setTimeout(240_000)
    const email = `lansare50-${Date.now()}@example.test`
    const parola = randomUUID()

    await pornesteDemoNou(page)
    await page.getByRole('button', { name: /Îți place\? Fă-ți contul tău/ }).click()
    await page.locator('#register-email').fill(email)
    await page.locator('#register-password').fill(parola)
    await page.getByTestId('login-register-submit').click()

    await page.waitForURL(/\/start\/ferma/, { timeout: 60_000 })
    await expect(page.getByLabel('Cum se numește ferma?')).toBeVisible()
    // „Suceava” din valoarea implicită nu se propune ca răspuns.
    await expect(page.getByLabel('Localitatea')).toHaveValue('')
    await page.getByLabel('Cum se numește ferma?').fill('Ferma de test a lansării')
    await page.getByLabel('Localitatea').fill('Test')
    await page.getByRole('button', { name: 'Intră în fermă' }).click()

    await page.waitForURL(/\/dashboard/, { timeout: 60_000 })
    await expect(page.getByRole('button', { name: /Îți place\? Fă-ți contul tău/ })).toHaveCount(0)
    await expect(page.getByTestId('demo-banner-create-farm')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: /Primii pași/i })).toBeVisible()
    await iesiDinCont(page, baseURL!)
  })
})
