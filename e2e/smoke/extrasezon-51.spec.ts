import { expect, test } from '@playwright/test'

/**
 * Promptul 51: pagina de extrasezon și adresele ei, pe build. Fără cont și fără scrieri în bază.
 * Domeniile se simulează prin antetul `Host`.
 */

const PAGINA = ['zmeurel.ro', 'www.zmeurel.ro', 'comanda.zmeurel.ro']
const ANUNT = 'https://wa.me/40752953048?text=Bun%C4%83%20ziua!%20Anun%C8%9Ba%C8%9Bi-m%C4%83%20c%C3%A2nd%20%C3%AEncepe%20zmeura.'

test('/comanda pe telefon: titlul, WhatsApp, fără cereri la magazin și fără derulare în lături', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 780 }, locale: 'ro-RO' })
  const page = await context.newPage()
  const cereriMagazin: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/shop')) cereriMagazin.push(request.url())
  })

  expect((await page.goto('/comanda', { waitUntil: 'networkidle' }))?.status()).toBe(200)
  await expect(page).toHaveTitle('Zmeurel revine în sezon')
  await expect(page.getByRole('heading', { level: 1, name: 'Revenim în sezon' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Anunță-mă când începe' })).toHaveAttribute('href', ANUNT)
  await expect(page.getByRole('link', { name: 'Sau sună la 0752 953 048' })).toHaveAttribute('href', 'tel:+40752953048')
  await expect(page.locator('form, input, textarea, select')).toHaveCount(0)
  await expect.poll(() => page.locator('img').first().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  expect(cereriMagazin).toEqual([])
  await context.close()
})

test('pe domeniile paginii `/` răspunde 200 cu pagina, fără redirecționare', async ({ request }) => {
  for (const host of PAGINA) {
    const raspuns = await request.get('/', { headers: { host }, maxRedirects: 0 })
    expect(raspuns.status(), host).toBe(200)
    expect(await raspuns.text(), host).toContain('Revenim în sezon')
  }
  const platforma = await request.get('/', { headers: { host: 'caietulfermei.ro' }, maxRedirects: 0 })
  expect(await platforma.text()).not.toContain('Revenim în sezon')
})

test('/sw.js e cel retras doar pe domeniile paginii', async ({ request }) => {
  for (const host of PAGINA) {
    const sursa = await (await request.get('/sw.js', { headers: { host } })).text()
    expect(sursa, host).toContain('Service worker-ul domeniilor retrase')
    expect(sursa, host).not.toContain('workbox')
  }
  for (const host of ['caietulfermei.ro', 'localhost:3000']) {
    const sursa = await (await request.get('/sw.js', { headers: { host } })).text()
    expect(sursa, host).toContain('workbox')
    expect(sursa, host).not.toContain('domeniilor retrase')
  }
})

test('rutele magazinului retras răspund 404; comanda magazinului fermier există', async ({ request, baseURL }) => {
  const headers = { origin: baseURL ?? 'http://localhost:3000' }
  for (const cale of ['/api/shop/b2c/customer', '/api/shop/b2c/customer/last-order', '/api/shop/campaign/zmeura-2026']) {
    expect((await request.get(cale, { headers })).status(), cale).toBe(404)
  }
  for (const cale of ['/api/shop/b2c/order', '/api/shop/b2c/check-recent-order', '/api/shop/b2c/interest', '/api/shop/b2c/notify']) {
    expect((await request.post(cale, { headers, data: {} })).status(), cale).toBe(404)
  }
  expect((await request.patch('/api/shop/b2c/customer/source', { headers, data: {} })).status()).toBe(404)
  // Există, dar nu primește GET: nimic nu se scrie.
  expect((await request.get('/api/shop/order')).status()).toBe(405)
})
