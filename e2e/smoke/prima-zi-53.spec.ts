/**
 * Promptul 53, §3: prima zi a unui fermier nou, cap-coadă, pe telefon (360 × 780), pe serverul local cu build de
 * producție: reclamă → cont → ferma → prima parcelă (livadă cu meri, nimic despre zmeură) → culegător → recoltare →
 * client și comandă → livrată cu plată → cheltuială → Rapoarte → ieșit → intrat din nou.
 *
 * `LANSARE_CONT_NOU=1`: face un cont de probă nou (`lansare53-…@example.test`) în baza de producție. Contul rămâne (nu se
 * șterge nimic), de aceea testul rulează doar la cerere. Parola e la întâmplare și nu se scrie nicăieri.
 */
import { randomUUID } from 'node:crypto'

import { expect, test, type Locator, type Page } from '@playwright/test'

import { ascultaErori, iesiDinCont } from './demo'

/** Ce nu are ce căuta pe ecranul unei ferme cu meri. */
const URME = /zmeur|lăstar|butaș|maravilla|delniwa|undefined|\bNaN\b/i

test('prima zi: de la reclamă la Rapoarte, apoi din nou în cont', async ({ page, baseURL }) => {
  test.skip(process.env.LANSARE_CONT_NOU !== '1', 'Face un cont nou în baza de producție: doar cu LANSARE_CONT_NOU=1.')
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 360, height: 780 })
  // Cererile picate se numără după adresă, nu după textul din consolă. Una e așteptată: produsul culturii se încearcă
  // întâi activ, iar baza îl ține inactiv cât Actele fermei nu sunt complete.
  const erori = ascultaErori(page)
  const cereriPicate: string[] = []
  page.on('response', (raspuns) => {
    const url = new URL(raspuns.url())
    if (raspuns.status() < 400 || url.pathname.startsWith('/_vercel/')) return
    if (raspuns.request().method() === 'POST' && url.pathname.endsWith('/rest/v1/produse')) return
    cereriPicate.push(`${raspuns.status()} ${raspuns.request().method()} ${url.pathname}`)
  })
  const email = `lansare53-${Date.now()}@example.test`
  const parola = randomUUID()

  let atingeri = 0
  const ecrane = new Set<string>()
  const atinge = async (tinta: Locator) => {
    await tinta.click()
    atingeri += 1
  }
  const foaie = () => page.getByRole('dialog').last()
  /** Ecranul de acum: se numără, nu e lat și nu vorbește despre altă fermă. */
  const ecran = async (nume: string, pagina: Page = page) => {
    ecrane.add(nume)
    expect(await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), nume).toBeLessThanOrEqual(0)
    expect(await pagina.locator('body').innerText(), nume).not.toMatch(URME)
  }

  await test.step('contul și ferma', async () => {
    await page.goto('/?utm_source=proba&utm_campaign=test-53', { waitUntil: 'load' })
    ecrane.add('prima pagină')
    await atinge(page.getByRole('link', { name: 'Fă-ți cont gratuit' }).first())
    await page.locator('#register-email').fill(email)
    await page.locator('#register-password').fill(parola)
    await ecran('cont')
    await atinge(page.getByTestId('login-register-submit'))
    await page.waitForURL(/\/start\/ferma/, { timeout: 60_000 })
    await page.getByLabel('Cum se numește ferma?').fill('Ferma de probă 53')
    await page.getByLabel('Localitatea').fill('Test')
    await ecran('ferma')
    await atinge(page.getByRole('button', { name: 'Intră în fermă' }))
    await page.waitForURL(/\/dashboard/, { timeout: 60_000 })
    await expect(page.getByRole('heading', { name: /Primii pași/i })).toBeVisible()
    // Ferma nouă nu e întâmpinată cu un avertisment și cu un sezon pe zero.
    await expect(page.getByText(/Actele fermei: lips/)).toHaveCount(0)
    await expect(page.getByText(/^Sezonul \d{4}/)).toHaveCount(0)
    await ecran('acasă')
  })

  await test.step('ferma goală: rapoartele spun ce e de făcut, fără șiruri de zerouri', async () => {
    for (const ruta of ['/rapoarte', '/rapoarte/anual', '/rapoarte/parcele']) {
      await page.goto(ruta, { waitUntil: 'load' })
      await expect(page.getByRole('link', { name: 'Notează o recoltare' }), ruta).toBeVisible()
      await expect(page.getByText('Date incomplete')).toHaveCount(0)
    }
    await page.goto('/settings/pret-standard', { waitUntil: 'load' })
    await expect(page.getByText('Niciun preț încă')).toBeVisible()
    await page.goto('/dashboard', { waitUntil: 'load' })
  })

  await test.step('prima parcelă: livadă cu meri', async () => {
    await atinge(page.getByRole('button', { name: /Adaugă prima parcelă/ }))
    await foaie().getByLabel('Nume', { exact: true }).fill('Livada de sus')
    await atinge(foaie().getByText('Livadă', { exact: true }))
    await atinge(foaie().getByText('Mere', { exact: true }))
    await foaie().getByLabel(/Suprafață/).fill('5000')
    await ecran('parcelă nouă')
    await atinge(foaie().getByRole('button', { name: 'Salvează', exact: true }))
    await expect(foaie().getByText('Parcelă salvată')).toBeVisible()
    await ecran('parcelă salvată')
    await atinge(foaie().getByRole('button', { name: 'Gata' }))
  })

  await test.step('culegătorul și prima recoltare', async () => {
    await atinge(page.getByRole('link', { name: /Recoltări/ }).last())
    await ecran('recoltări')
    await atinge(page.getByRole('button', { name: /Adaugă kg/ }).first())
    await atinge(foaie().getByRole('button', { name: /Culegător nou/ }))
    await foaie().getByLabel('Nume și prenume').fill('Ion Probă')
    await foaie().getByLabel(/Tarif/).fill('1')
    await ecran('culegător nou')
    await atinge(foaie().getByRole('button', { name: 'Salvează culegătorul' }))
    await expect(foaie().getByText('Livada de sus')).toBeVisible()
    for (const cifra of ['2', '5']) await atinge(foaie().getByRole('button', { name: cifra, exact: true }))
    await ecran('kilograme')
    await atinge(foaie().getByRole('button', { name: /^Salvează/ }).last())
    await expect(foaie().getByText('Salvat', { exact: true })).toBeVisible()
    await atinge(foaie().getByRole('button', { name: 'Gata' }))
    console.log(`[prima zi] până la prima recoltare: ${atingeri} atingeri, ${ecrane.size} ecrane`)
  })

  await test.step('client, comandă, livrată cu plată', async () => {
    await atinge(page.getByRole('link', { name: /Comenzi/ }).last())
    await atinge(page.getByRole('button', { name: /Comandă nouă/ }).first())
    await atinge(foaie().getByRole('button', { name: /Client nou/ }).first())
    await foaie().getByLabel('Nume', { exact: true }).fill('Magazinul de probă')
    await atinge(foaie().getByRole('button', { name: 'Salvează și continuă' }))
    await atinge(foaie().getByText('10 kg', { exact: true }))
    await atinge(foaie().getByText('Azi', { exact: true }))
    // Prețul nu vine de nicăieri: se scrie.
    await expect(foaie().getByText('Scrie prețul')).toBeVisible()
    await expect(foaie().getByRole('button', { name: /Salvează comanda/ })).toBeDisabled()
    await ecran('comandă')
    await atinge(foaie().getByRole('button', { name: /Preț/ }).first())
    await foaie().getByLabel(/Preț/).fill('4,5')
    await atinge(foaie().getByRole('button', { name: 'Gata' }))
    await atinge(foaie().getByRole('button', { name: /Salvează comanda/ }))
    await expect(foaie().getByText('Comandă salvată')).toBeVisible()
    await atinge(foaie().getByRole('button', { name: 'Gata' }))
    await atinge(page.getByText('Magazinul de probă').first())
    await atinge(foaie().getByRole('button', { name: 'Am livrat-o deja' }))
    await atinge(page.getByText('Încasat', { exact: true }).last())
    await ecran('livrare')
    await atinge(page.getByRole('button', { name: 'Da, livrat' }))
    await expect(page.getByText('Nimic de livrat azi')).toBeVisible()
  })

  await test.step('cheltuiala', async () => {
    await page.goto('/cheltuieli?add=1', { waitUntil: 'load' })
    await atinge(foaie().getByText('Combustibil', { exact: true }))
    for (const cifra of ['3', '0']) await atinge(foaie().getByRole('button', { name: cifra, exact: true }))
    await ecran('cheltuială')
    await atinge(foaie().getByRole('button', { name: /^Salvează/ }).last())
    await expect(foaie().getByText('Salvat', { exact: true })).toBeVisible()
    await atinge(foaie().getByRole('button', { name: 'Gata' }))
  })

  const cifreleZilei = async () => {
    await page.goto('/rapoarte', { waitUntil: 'load' })
    const corp = page.getByRole('main')
    // 10 kg × 4,50 = 45 lei încasați; 30 lei combustibil + 25 kg × 1 leu = 55 lei; profit −10 lei.
    await expect(corp).toContainText(/− ?10\s*lei/)
    await expect(corp).toContainText(/45\s*lei\s*Încasat|Încasat\s*45\s*lei/)
    await expect(corp).toContainText(/55\s*lei\s*Cheltuieli|Cheltuieli\s*55\s*lei/)
    await expect(corp).toContainText('Livada de sus')
  }

  await test.step('Rapoarte', async () => {
    await cifreleZilei()
    await ecran('rapoarte')
    console.log(`[prima zi] toată ziua: ${atingeri} atingeri, ${ecrane.size} ecrane`)
  })

  await test.step('ieșit și intrat din nou: datele sunt acolo', async () => {
    await iesiDinCont(page, baseURL!)
    await page.goto('/login', { waitUntil: 'load' })
    await page.locator('#login-email').fill(email)
    await page.locator('#login-password').fill(parola)
    await page.locator('#login-password').press('Enter')
    await page.waitForURL(/\/dashboard/, { timeout: 60_000 })
    await cifreleZilei()
  })

  expect(cereriPicate).toEqual([])
  expect(erori.filter((text) => !text.startsWith('Failed to load resource'))).toEqual([])
})
