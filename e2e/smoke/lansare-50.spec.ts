/**
 * Promptul 50 („Pregătirea lansării beta”), pe serverul local cu build de producție (`npm run build`, apoi
 * `npx playwright test -c playwright.smoke.config.ts lansare-50`).
 *
 * Fără variabile, testele doar citesc pagini publice (și pornesc un demo nou, ca setul smoke).
 * `LANSARE_CONT_NOU=1`: face și un cont de test nou (`lansare50-…@example.test`) prin interfață, cu ferma lui. Baza e
 * cea de producție: contul rămâne (nu se șterge nimic), de aceea testul rulează doar la cerere.
 */
import { randomUUID } from 'node:crypto'

import { expect, test, type Page } from '@playwright/test'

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

    // Întrebarea de feedback apare abia din a 3-a zi și cere migrarea: aici răspunsurile bazei sunt simulate, ca să se
    // vadă cardul; răspunsul nu se scrie nicăieri.
    let raspunsFeedback: Record<string, unknown> | null = null
    await page.route('**/rest/v1/rpc/intreaba_feedback', (route) => route.fulfill({ json: true }))
    await page.route('**/rest/v1/feedback_utilizatori*', async (route) => {
      raspunsFeedback = route.request().postDataJSON()
      await route.fulfill({ status: 201, body: '' })
    })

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

    const card = page.getByTestId('intrebare-feedback')
    for (const [latime, inaltime] of [
      [360, 780],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width: latime, height: inaltime })
      await expect(card).toBeVisible()
      await card.getByRole('button', { name: 'Da' }).click()
      await card.scrollIntoViewIfNeeded()
      expect(await card.evaluate((nod) => nod.scrollWidth - nod.clientWidth)).toBeLessThanOrEqual(0)
      await page.screenshot({ path: `docs/redesign/lansare/capturi/acasa-feedback-${latime}.png` })
    }
    await card.getByRole('button', { name: 'Nu acum' }).click()
    await expect(card).toHaveCount(0)
    expect(raspunsFeedback).toMatchObject({ stare: 'nu_acum' })
    await iesiDinCont(page, baseURL!)
  })
})

/** Răspunde în locul rutei de măsurare: testul vede ce ar pleca, fără să scrie nimic. */
async function prindeMasurarea(page: Page): Promise<Array<{ eveniment: string; date: Record<string, string> }>> {
  const trimise: Array<{ eveniment: string; date: Record<string, string> }> = []
  await page.route('**/api/masurare', async (route) => {
    trimise.push(route.request().postDataJSON())
    await route.fulfill({ status: 204 })
  })
  return trimise
}

const stocat = (page: Page) => page.evaluate(() => Object.keys(window.localStorage).filter((cheie) => cheie.startsWith('caiet_')))

const CAMPANIE = 'utm_source=facebook&utm_campaign=test-lansare&fbclid=abc'

test.describe('§3 Sursa vizitei și acordul', () => {
  test('fără alegere și după „Refuz”: nimic scris, nimic trimis; campania merge prin adresă', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    const trimise = await prindeMasurarea(page)
    await page.goto(`/?${CAMPANIE}`, { waitUntil: 'load' })
    const banda = page.getByTestId('banner-acord')
    await expect(banda).toBeVisible()
    expect(await stocat(page)).toEqual([])
    await banda.getByRole('button', { name: 'Refuz' }).click()
    await expect(banda).toHaveCount(0)
    expect(await stocat(page)).toEqual(['caiet_acord'])

    await page.getByRole('link', { name: 'Fă-ți cont gratuit' }).first().click()
    await expect(page).toHaveURL(/\/login\?mode=register&utm_source=facebook&utm_campaign=test-lansare$/)
    await page.getByRole('link', { name: 'Intră', exact: true }).click()
    await expect(page).toHaveURL(/\/login\?utm_source=facebook&utm_campaign=test-lansare$/)
    expect(await stocat(page)).toEqual(['caiet_acord'])
    expect(trimise).toEqual([])
  })

  test('după „Accept”: vizita și începutul înregistrării pleacă, cu prima campanie; fără pixel, nimic spre Meta', async ({ page }) => {
    const trimise = await prindeMasurarea(page)
    const spreMeta: string[] = []
    page.on('request', (cerere) => {
      if (/facebook\.(com|net)/.test(new URL(cerere.url()).hostname)) spreMeta.push(cerere.url())
    })
    // Nu se face niciun cont: ruta răspunde cu refuz.
    await page.route('**/api/auth/beta-signup', (route) => route.fulfill({ status: 429, json: { ok: false, error: 'Probă.' } }))
    await page.goto(`/?${CAMPANIE}`, { waitUntil: 'load' })
    await page.getByTestId('banner-acord').getByRole('button', { name: 'Accept' }).click()
    await expect.poll(() => trimise.map((item) => item.eveniment)).toEqual(['vizita'])
    await page.getByRole('link', { name: 'Fă-ți cont gratuit' }).first().click()
    await page.locator('#register-email').fill('proba@example.test')
    expect(trimise.map((item) => item.eveniment)).toEqual(['vizita'])
    await page.locator('#register-password').fill('parola-de-proba')
    await page.getByTestId('login-register-submit').click()
    await expect.poll(() => trimise.map((item) => item.eveniment)).toContain('inregistrare_inceputa')
    expect(spreMeta).toEqual([])
    await expect(page.getByTestId('acord-marketing')).toHaveCount(0)
    expect(trimise[0].date.utm_campaign).toBe('test-lansare')
    expect(JSON.stringify(trimise)).not.toContain('fbclid')
    expect(await stocat(page)).toEqual(expect.arrayContaining(['caiet_acord', 'caiet_sursa']))
  })

  test('campania ajunge din reclamă, prin demo, până la formularul de cont', async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto(`/?${CAMPANIE}`, { waitUntil: 'load' })
    await page.getByTestId('banner-acord').getByRole('button', { name: 'Refuz' }).click()
    await page.getByRole('link', { name: 'Încearcă fără cont' }).first().click()
    await page.getByRole('button', { name: 'Pornește demo-ul' }).click()
    await page.waitForURL(/\/dashboard\?utm_source=facebook&utm_campaign=test-lansare/, { timeout: 90_000 })
    await page.getByRole('button', { name: /Îți place\? Fă-ți contul tău/ }).click()
    await expect(page).toHaveURL(/\/login\?mode=register&utm_source=facebook&utm_campaign=test-lansare$/)
  })
})

test.describe('§1 Termeni și Confidențialitate', () => {
  test('360 px: textele sunt întregi, spun că operatorul lipsește și nu ies din ecran', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    for (const cale of ['/termeni', '/confidentialitate']) {
      await page.goto(cale, { waitUntil: 'load' })
      await expect(page.getByText('Datele operatorului se completează înainte de ieșirea din beta')).toBeVisible()
      await expect(page.getByText('în construcție')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    }
    await expect(page.getByTestId('acord-masurare')).toBeVisible()
  })

  test('mențiunea de la contul nou e la email și lângă Google', async ({ page }) => {
    await page.goto('/login?mode=register', { waitUntil: 'load' })
    await expect(page.getByTestId('mentiune-termeni')).toHaveCount(1)
    await page.goto('/login', { waitUntil: 'load' })
    await expect(page.getByTestId('mentiune-termeni')).toHaveCount(1)
    await page.goto('/start', { waitUntil: 'load' })
    await expect(page.getByTestId('mentiune-termeni')).toHaveCount(1)
  })
})

test.describe('§5 Erorile din browser', () => {
  test('o eroare provocată pleacă o singură dată, curățată de date personale', async ({ page }) => {
    const trimise: Array<{ sursa: string; mesaj: string; pagina: string }> = []
    await page.route('**/api/erori-client', async (route) => {
      trimise.push(route.request().postDataJSON())
      await route.fulfill({ status: 204 })
    })
    await page.goto('/login', { waitUntil: 'load' })
    // Ascultătorii se pun la hidratare; banda de acord apare din același moment.
    await expect(page.getByTestId('banner-acord')).toBeVisible()
    const provoaca = () =>
      page.evaluate(() => {
        setTimeout(() => {
          throw new Error('proba lansare "Ion Popescu" ion@example.test')
        })
        void Promise.reject(new Error('promisiune picată 0740123456'))
      })
    await provoaca()
    await expect.poll(() => trimise.length).toBe(2)
    await provoaca()
    await page.waitForTimeout(500)
    expect(trimise).toHaveLength(2)
    expect(trimise.map((item) => item.sursa).sort()).toEqual(['fereastra', 'promisiune'])
    expect(JSON.stringify(trimise)).not.toMatch(/Popescu|ion@|0740123456/)
  })
})

test.describe('§4 /admin/lansare', () => {
  test('un cont care nu e superadmin e trimis în Acasă', async ({ page }) => {
    test.setTimeout(180_000)
    await pornesteDemoNou(page)
    await page.goto('/admin/lansare')
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 })
  })
})
