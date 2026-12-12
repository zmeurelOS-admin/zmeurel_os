import { loadEnvConfig } from '@next/env'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'

import { ascultaErori, aziRo, iesiDinCont, pornesteDemoNou } from './demo'
import { POZA, operatorNou, sesiuneFerma, type Ferma, type Sesiune } from './rls-ajutoare'
import { OPERATOR_SIMULAT, simuleazaDupaMigrari, type JurnalOperator } from './simulare-operator'

/**
 * Operatorul cu o parte din module (promptul 46): „Scrie” pe Recoltări, Comenzi și Tratamente, „Nu” la rest. Își face
 * treaba (o recoltare, o comandă pentru un client existent, un tratament din plan), fără să poată deschide Clienții,
 * Actele fermei sau bonurile. Totul în demo-ul creat aici.
 *
 * Merge și înainte, și după migrările `20261213200000` … `20261213240000`: înainte, ecranele citesc tabelele ca până
 * acum, iar ultimul test (ce nu se mai poate citi) se sare, cu motivul scris. Cu `OPERATOR_SIMULAT=1`, ecranele se probează
 * în starea de după migrări, simulată în browser (`simulare-operator.ts`).
 */
test.describe.configure({ mode: 'serial' })

let contextProprietar: BrowserContext
let ferma: Ferma
let operator: Sesiune & { ctx: BrowserContext }
let page: Page
let erori: string[] = []
let jurnal: JurnalOperator | null = null

async function apasaTaste(p: Page, tastatura: string, cifre: string) {
  const grup = p.getByRole('group', { name: tastatura })
  for (const cifra of cifre) await grup.getByRole('button', { name: cifra, exact: true }).click()
}

test.beforeAll(async ({ browser, baseURL }) => {
  test.setTimeout(240_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  contextProprietar = await browser.newContext()
  await pornesteDemoNou(await contextProprietar.newPage())
  ferma = await sesiuneFerma(contextProprietar)
  operator = await operatorNou(browser, baseURL ?? 'http://localhost:3000', ferma, [
    { module: 'recoltari', level: 'write' },
    { module: 'comenzi', level: 'write' },
    { module: 'tratamente', level: 'write' },
  ])
  if (OPERATOR_SIMULAT) jurnal = await simuleazaDupaMigrari(operator.ctx, ferma)
  page = await operator.ctx.newPage()
  erori = ascultaErori(page)
})

test.afterAll(async ({ baseURL }) => {
  const url = baseURL ?? 'http://localhost:3000'
  if (page) await iesiDinCont(page, url)
  const pagina = contextProprietar?.pages()[0]
  if (pagina) await iesiDinCont(pagina, url)
  await operator?.ctx.close()
  await contextProprietar?.close()
})

test('1. face o recoltare: culegătorii, tariful și parcelele îi vin și fără modulele lor', async () => {
  await page.goto('/recoltari', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Adaugă kg' }).first().click()
  const foaie = page.getByRole('dialog', { name: 'Adaugă kilograme' })
  await foaie.getByRole('radio').first().click()
  await foaie.getByRole('button', { name: /^Parcela: .* — schimbă$/ }).click()
  await foaie.getByRole('radio').filter({ hasNotText: /Pauză/ }).first().click()
  await apasaTaste(page, 'Tastatură numerică', '7')
  await foaie.getByRole('button', { name: 'Salvează', exact: true }).click()
  await expect(foaie.getByRole('heading', { name: 'Salvat' })).toBeVisible()
  const rezumat = (await foaie.getByText(/ · 7 kg/).first().textContent()) ?? ''
  const nume = rezumat.split(' · ')[0].trim()
  expect(nume).not.toBe('')
  await foaie.getByRole('button', { name: 'Gata' }).click()
  await expect(page.getByRole('button', { name: `${nume}, 7 kg`, exact: false })).toBeVisible()
})

test('2. face o comandă pentru un client existent, fără „Client nou”', async () => {
  await page.goto('/comenzi', { waitUntil: 'load' })
  await page.getByRole('button', { name: 'Comandă nouă' }).click()
  const foaie = page.getByRole('dialog', { name: 'Comandă nouă' })
  const client = foaie.getByRole('button', { name: /^Alege clientul / }).first()
  const nume = ((await client.getAttribute('aria-label')) ?? '').replace(/^Alege clientul /, '').trim()
  expect(nume).not.toBe('')
  await expect(foaie.getByRole('button', { name: 'Client nou' })).toHaveCount(0)
  await client.click()
  await foaie.getByRole('radio', { name: '5 kg' }).click()
  await foaie.getByRole('radio', { name: 'Azi', exact: true }).click()
  await foaie.getByRole('button', { name: 'Salvează comanda' }).click()
  await expect(foaie.getByRole('heading', { name: 'Comandă salvată' })).toBeVisible()
  await foaie.getByRole('button', { name: 'Gata' }).click()
  // Numele clientului e pe comandă și după o reîncărcare (din lista minimă, nu din memorie).
  await page.reload({ waitUntil: 'load' })
  await expect(page.getByText(nume).first()).toBeVisible()
})

test('3. face un tratament din plan', async () => {
  await page.goto('/tratamente?tab=plan', { waitUntil: 'load' })
  await page.getByRole('button', { name: /Cupru \(exemplu\)/ }).first().click()
  const formular = page.getByRole('dialog', { name: 'Stropire · din plan' })
  await expect(formular.getByText(/Completat din „Zmeură \d{4} · /)).toBeVisible()
  const solutie = formular.getByRole('textbox', { name: 'Soluție, l' })
  if ((await solutie.inputValue()) === '') await solutie.fill('120')
  await formular.getByRole('button', { name: 'Salvează · făcut' }).click()
  await expect(formular.getByRole('heading', { name: 'Salvat' })).toBeVisible()
  await formular.getByRole('button', { name: 'Gata' }).click()
})

test('4. nu deschide Clienții, Culegătorii, Cheltuielile și Actele fermei; fără erori din aplicație', async () => {
  for (const ruta of ['/clienti', '/culegatori', '/cheltuieli', '/settings/ferma/acte']) {
    await page.goto(ruta, { waitUntil: 'load' })
    expect(new URL(page.url()).pathname, `Operatorul a deschis ${ruta}`).not.toBe(ruta)
  }
  expect(erori, `Erori de consolă la operator:\n${erori.join('\n')}`).toEqual([])
  if (jurnal) {
    // Drumul s-a ales după drepturi: niciun tabel închis întrebat, toate listele din funcțiile minime.
    expect([...new Set(jurnal.tabeleInchise)]).toEqual([])
    expect([...new Set(jurnal.functii)].sort()).toEqual(['clienti_pentru_comenzi', 'culegatori_pentru_module', 'parcele_pentru_module', 'tratamente_vechi'])
  }
})

test('5. nici direct din bază nu citește clienții, culegătorii, parcelele, bonurile și actele', async () => {
  const { data: clienti } = await operator.client.from('clienti').select('id').limit(1)
  test.skip((clienti ?? []).length > 0, 'Migrările 20261213200000 … 20261213240000 nu sunt aplicate: tabelele sunt încă deschise operatorului.')
  for (const tabel of ['clienti', 'culegatori', 'parcele', 'activitati_agricole']) {
    const { data, error } = await operator.client.from(tabel).select('id').limit(1)
    expect(error, tabel).toBeNull()
    expect(data, tabel).toEqual([])
  }
  for (const bucket of ['bonuri', 'legal-docs']) {
    const cale = `${ferma.tenantId}/${aziRo()}-${crypto.randomUUID()}.jpg`
    const depozit = ferma.client.storage.from(bucket)
    expect((await depozit.upload(cale, POZA, { contentType: 'image/jpeg' })).error, bucket).toBeNull()
    const citire = await operator.client.storage.from(bucket).download(cale)
    const semnat = await operator.client.storage.from(bucket).createSignedUrl(cale, 60)
    expect(citire.data, `${bucket}: operatorul a citit fișierul`).toBeNull()
    expect(semnat.data?.signedUrl ?? null, `${bucket}: operatorul are link spre fișier`).toBeNull()
    await depozit.remove([cale])
  }
})
