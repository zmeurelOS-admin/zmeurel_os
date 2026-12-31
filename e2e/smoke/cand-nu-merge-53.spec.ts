/**
 * Promptul 53, §5: când ceva nu merge. Într-un demo nou, pe telefon: internetul cade, serverul scrie dar răspunsul se
 * pierde, omul apasă de două ori, sesiunea expiră, „înapoi” cu ceva nesalvat. De fiecare dată: mesaj în română, ce s-a
 * scris rămâne, iar „Salvează” din nou nu face al doilea rând (se numără în bază, după cheia formularului).
 * „Am uitat parola” rulează doar cu răspunsuri simulate: nu pleacă niciun email și nu se schimbă nicio parolă.
 */
import { expect, test, type Browser, type BrowserContext, type Locator, type Page, type Request } from '@playwright/test'

import { iesiDinCont, pornesteDemoNou } from './demo'

test.describe.configure({ mode: 'serial' })

const FARA_NET = /conexiune la internet|Nu ai internet/

let context: BrowserContext
let page: Page

test.beforeAll(async ({ browser }: { browser: Browser }) => {
  context = await browser.newContext({ viewport: { width: 360, height: 780 } })
  page = await context.newPage()
  await pornesteDemoNou(page)
})

test.afterAll(async ({ baseURL }) => {
  await context?.setOffline(false)
  if (page) await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
  await context?.close()
})

const taste = async (foaie: Locator, cifre: string) => {
  for (const cifra of cifre) await foaie.getByRole('button', { name: cifra, exact: true }).click()
}

/** Prima scriere ajunge la server, dar răspunsul nu se mai întoarce. */
async function pierdeRaspunsul(cale: string): Promise<{ cerere: () => Request }> {
  let prima: Request | null = null
  await page.route(`**/rest/v1/${cale}*`, async (route) => {
    if (route.request().method() !== 'POST' || prima) return route.fallback()
    prima = route.request()
    await route.fetch()
    await route.abort('connectionreset')
  })
  return { cerere: () => prima! }
}

/** Câte rânduri are tabelul cu valoarea asta, cu sesiunea demo-ului. */
async function numara(cerere: Request, tabel: string, coloana: string, valoare: string): Promise<number> {
  const antete = await cerere.allHeaders()
  const raspuns = await page.request.get(`${new URL(cerere.url()).origin}/rest/v1/${tabel}?select=id&${coloana}=eq.${valoare}`, {
    headers: { apikey: antete.apikey, authorization: antete.authorization },
  })
  expect(raspuns.ok()).toBe(true)
  return ((await raspuns.json()) as unknown[]).length
}

/** Fără internet → mesaj; răspuns pierdut → mesaj; a treia apăsare → reușită. Întoarce scrierea care a ajuns la server. */
async function treiIncercari(foaie: Locator, salveaza: Locator, cale: string, ramane: () => Promise<void>): Promise<Request> {
  await context.setOffline(true)
  await salveaza.click()
  await expect(foaie.getByText(FARA_NET).first()).toBeVisible()
  await ramane()
  await context.setOffline(false)

  const pierdut = await pierdeRaspunsul(cale)
  await expect(salveaza).toBeEnabled()
  await salveaza.click()
  await expect.poll(() => Boolean(pierdut.cerere())).toBe(true)
  await expect(salveaza).toBeEnabled()
  await expect(foaie.getByText(FARA_NET).first()).toBeVisible()
  await ramane()

  await salveaza.click()
  return pierdut.cerere()
}

test('recoltarea', async () => {
  await page.goto('/recoltari', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Adaugă kg' }).first().click()
  const foaie = page.getByRole('dialog', { name: 'Adaugă kilograme' })
  await foaie.getByRole('radio').first().click()
  await foaie.getByRole('button', { name: /^Parcela: .* — schimbă$/ }).click()
  await foaie.getByRole('radio').filter({ hasNotText: /Pauză/ }).first().click()
  await taste(foaie, '7')
  const cerere = await treiIncercari(foaie, foaie.getByRole('button', { name: 'Salvează', exact: true }), 'rpc/create_recoltare_idempotent', () =>
    expect(foaie.getByText(/Calitatea 1: 7 kg/).first()).toBeAttached(),
  )
  await expect(foaie.getByRole('heading', { name: 'Salvat' })).toBeVisible()
  expect(await numara(cerere, 'recoltari', 'client_sync_id', cerere.postDataJSON().p_client_sync_id)).toBe(1)
})

test('comanda', async () => {
  await page.goto('/comenzi', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Comandă nouă' }).click()
  const foaie = page.getByRole('dialog', { name: 'Comandă nouă' })
  await foaie.getByRole('button', { name: /^Alege clientul / }).first().click()
  await foaie.getByRole('radio', { name: '5 kg' }).click()
  await foaie.getByRole('radio', { name: 'Mâine', exact: true }).click()
  const cerere = await treiIncercari(foaie, foaie.getByRole('button', { name: /^Salvează comanda/ }), 'comenzi', () =>
    expect(foaie.getByRole('radio', { name: '5 kg' })).toHaveAttribute('aria-checked', 'true'),
  )
  await expect(foaie.getByRole('heading', { name: 'Comandă salvată' })).toBeVisible()
  const corp = cerere.postDataJSON()
  expect(await numara(cerere, 'comenzi', 'client_sync_id', (Array.isArray(corp) ? corp[0] : corp).client_sync_id)).toBe(1)
})

test('cheltuiala', async () => {
  await page.goto('/cheltuieli', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Adaugă cheltuială' }).click()
  const foaie = page.getByRole('dialog', { name: 'Cheltuială nouă' })
  await foaie.getByRole('radio', { name: 'Ambalaje' }).click()
  await taste(foaie, '42')
  const cerere = await treiIncercari(foaie, foaie.getByRole('button', { name: /^Salvează/ }).last(), 'cheltuieli_diverse', () =>
    expect(foaie.getByText(/Suma: 42 lei/).first()).toBeAttached(),
  )
  await expect(foaie.getByRole('heading', { name: 'Salvat' })).toBeVisible()
  const corp = cerere.postDataJSON()
  expect(await numara(cerere, 'cheltuieli_diverse', 'client_sync_id', (Array.isArray(corp) ? corp[0] : corp).client_sync_id)).toBe(1)
})

test('tratamentul', async () => {
  await page.goto('/tratamente', { waitUntil: 'load' })
  await page.getByRole('button', { name: /Stropire.*Kelpak/ }).first().click()
  await page.getByRole('button', { name: 'Repetă tratamentul' }).click()
  const foaie = page.getByRole('dialog', { name: 'Stropire' })
  const solutie = foaie.getByRole('textbox', { name: 'Soluție, l' })
  if ((await solutie.inputValue()) === '') await solutie.fill('60')
  await foaie.getByRole('button', { name: 'Continuă' }).click()
  const cerere = await treiIncercari(foaie, foaie.getByRole('button', { name: 'Salvează tratamentul' }), 'aplicari_tratament', () =>
    expect(foaie.getByText(/Kelpak/).first()).toBeVisible(),
  )
  await expect(foaie.getByRole('heading', { name: 'Salvat' })).toBeVisible()
  const corp = cerere.postDataJSON() as Array<{ lot_id: string }>
  expect(await numara(cerere, 'aplicari_tratament', 'lot_id', corp[0].lot_id)).toBe(corp.length)
})

test('parcela nouă', async () => {
  await page.goto('/parcele?nou=1', { waitUntil: 'load' })
  const foaie = page.getByRole('dialog', { name: 'Parcelă nouă' })
  await foaie.getByLabel('Nume', { exact: true }).fill('Parcela de probă 53')
  await foaie.getByText('Afine', { exact: true }).click()
  await foaie.getByLabel(/Suprafață/).fill('900')
  const cerere = await treiIncercari(foaie, foaie.getByRole('button', { name: 'Salvează', exact: true }), 'parcele', () =>
    expect(foaie.getByLabel('Nume', { exact: true })).toHaveValue('Parcela de probă 53'),
  )
  await expect(foaie.getByText('Parcelă salvată')).toBeVisible()
  expect(await numara(cerere, 'parcele', 'id', cerere.postDataJSON().id)).toBe(1)
})

test('două apăsări una după alta trimit o singură dată; „înapoi” cu ceva nesalvat întreabă', async () => {
  await page.goto('/cheltuieli', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Adaugă cheltuială' }).click()
  const foaie = page.getByRole('dialog', { name: 'Cheltuială nouă' })
  await foaie.getByRole('radio', { name: 'Ambalaje' }).click()
  await taste(foaie, '13')
  await page.keyboard.press('Escape')
  await expect(foaie.getByRole('button', { name: 'Renunță' })).toBeVisible()
  await foaie.getByRole('button', { name: 'Continuă' }).click()

  let trimise = 0
  page.on('request', (cerere) => {
    if (cerere.method() === 'POST' && /\/rest\/v1\/cheltuieli_diverse/.test(cerere.url())) trimise += 1
  })
  await foaie
    .getByRole('button', { name: /^Salvează/ })
    .last()
    .evaluate((buton: HTMLButtonElement) => {
      buton.click()
      buton.click()
    })
  await expect(foaie.getByRole('heading', { name: 'Salvat' })).toBeVisible()
  expect(trimise).toBe(1)
})

test('sesiunea expiră cu formularul deschis: se spune ce e de făcut, iar ce s-a scris rămâne', async () => {
  await page.goto('/cheltuieli', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Adaugă cheltuială' }).click()
  const foaie = page.getByRole('dialog', { name: 'Cheltuială nouă' })
  await foaie.getByRole('radio', { name: 'Ambalaje' }).click()
  await taste(foaie, '21')
  await page.route('**/rest/v1/cheltuieli_diverse*', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 401, json: { code: 'PGRST303', message: 'JWT expired', details: null, hint: null } })
      : route.fallback(),
  )
  await foaie.getByRole('button', { name: /^Salvează/ }).last().click()
  await expect(foaie.getByText(/Ai fost scos din cont/)).toBeVisible()
  await expect(foaie.getByText(/Suma: 21 lei/).first()).toBeAttached()
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

test('parola nouă, cu linkul bun: prea scurtă, aceeași, apoi schimbată (simulat)', async () => {
  await page.goto('/update-password', { waitUntil: 'load' })
  const [parola, dinNou] = [page.locator('#new-password'), page.locator('#confirm-password')]
  const salveaza = page.getByRole('button', { name: 'Salvează parola' })
  await parola.fill('scurta')
  await dinNou.fill('scurta')
  await salveaza.click()
  await expect(page.getByText('Parola are cel puțin 8 caractere.')).toBeVisible()

  let raspuns: { status: number; json: object } = {
    status: 422,
    json: { code: 422, error_code: 'same_password', msg: 'New password should be different from the old password.' },
  }
  await page.route('**/auth/v1/user*', (route) => (route.request().method() === 'PUT' ? route.fulfill(raspuns) : route.fallback()))
  await parola.fill('o-parola-de-proba')
  await dinNou.fill('o-parola-de-proba')
  await salveaza.click()
  await expect(page.getByText('E parola pe care o ai deja. Scrie alta.')).toBeVisible()

  raspuns = { status: 200, json: { id: '00000000-0000-4000-8000-000000000053', aud: 'authenticated', role: 'authenticated', email: 'x@example.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } }
  await salveaza.click()
  await expect(page).toHaveURL(/\/dashboard/)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

test.describe('„Am uitat parola”, fără cont', () => {
  test('emailul greșit, prea multe încercări, fără internet, trimis', async ({ page: p }) => {
    let raspuns: { status: number; json: object } | null = {
      status: 429,
      json: { code: 429, error_code: 'over_email_send_rate_limit', msg: 'For security purposes, you can only request this after 42 seconds.' },
    }
    let trimise = 0
    await p.route('**/auth/v1/recover*', (route) => {
      trimise += 1
      return raspuns ? route.fulfill(raspuns) : route.abort('internetdisconnected')
    })
    await p.goto('/reset-password-request', { waitUntil: 'load' })
    const trimite = p.getByRole('button', { name: 'Trimite linkul' })
    await p.locator('#reset-email').fill('ion.popescu')
    await trimite.click()
    await expect(p.getByText('Emailul nu e scris corect.')).toBeVisible()
    expect(trimise).toBe(0)

    await p.locator('#reset-email').fill('proba@example.test')
    await trimite.click()
    await expect(p.getByText(/Prea multe încercări/)).toBeVisible()
    raspuns = null
    await trimite.click()
    await expect(p.getByText(FARA_NET)).toBeVisible()
    raspuns = { status: 200, json: {} }
    await trimite.click()
    await expect(p.getByText('Verifică emailul.')).toBeVisible()
    await expect(p.locator('#reset-email')).toHaveValue('proba@example.test')
  })

  for (const [nume, adresa] of [
    ['expirat', '/update-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'],
    ['folosit deja sau deschis în alt browser', '/update-password'],
    ['vechi', '/reset-password'],
  ]) {
    test(`linkul ${nume}: se spune din prima, cu drum spre altul`, async ({ page: p }) => {
      await p.goto(adresa, { waitUntil: 'load' })
      await expect(p.getByText('Linkul a expirat sau a fost deja folosit')).toBeVisible()
      await expect(p.locator('#new-password')).toHaveCount(0)
      await p.getByRole('link', { name: 'Cere alt link' }).click()
      await expect(p).toHaveURL(/\/reset-password-request/)
    })
  }

  test('intrarea fără internet nu spune că parola e greșită', async ({ page: p }) => {
    let raspuns: { status: number; json: object } | null = null
    await p.route('**/auth/v1/token*', (route) => (raspuns ? route.fulfill(raspuns) : route.abort('internetdisconnected')))
    await p.goto('/login', { waitUntil: 'load' })
    await p.locator('#login-email').fill('proba@example.test')
    await p.locator('#login-password').fill('parola-de-proba')
    await p.locator('#login-password').press('Enter')
    await expect(p.getByText(FARA_NET)).toBeVisible()
    raspuns = { status: 400, json: { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' } }
    await p.locator('#login-password').press('Enter')
    await expect(p.getByText('Email sau parolă greșite.')).toBeVisible()
  })
})
