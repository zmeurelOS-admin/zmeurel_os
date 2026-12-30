import { loadEnvConfig } from '@next/env'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'

import type { FarmMemberModuleAccess } from '../../src/lib/farm-members/access'

import { ascultaErori, aziRo, iesiDinCont, pornesteDemoNou } from './demo'
import { POZA, operatorNou, sesiuneFerma, type Ferma, type Sesiune } from './rls-ajutoare'
import { OPERATOR_SIMULAT, simuleazaDupaMigrari, type JurnalOperator } from './simulare-operator'

/**
 * Operatorul cu o parte din module (promptul 46): „Scrie” pe Recoltări, Comenzi și Tratamente, „Nu” la rest. Își face
 * treaba (o recoltare, o comandă pentru un client existent, un tratament din plan), fără să poată deschide Clienții,
 * Actele fermei sau bonurile. Promptul 48: comanda lui are prețul fermei și produsul culturii, iar operatorii cu un
 * singur modul (Recoltări, Tratamente) văd pauza, respectiv culesul estimat. Totul în demo-ul creat aici.
 *
 * Merge și înainte, și după migrările 46 și 48: înainte, ecranele citesc tabelele ca până acum, iar testul cu ce nu se
 * mai poate citi se sare, cu motivul scris. Cu `OPERATOR_SIMULAT=1`, ecranele se probează în starea de după migrări,
 * simulată în browser (`simulare-operator.ts`).
 */
test.describe.configure({ mode: 'serial' })

/** Prețul fermei în demo: altul decât prețul de rezervă din cod (35), ca să se vadă că ajunge la operator. */
const PRET_FERMA = 47
const OPERATOR_A: FarmMemberModuleAccess[] = [
  { module: 'recoltari', level: 'write' },
  { module: 'comenzi', level: 'write' },
  { module: 'tratamente', level: 'write' },
]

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
  const { error } = await ferma.client
    .from('tenant_settings')
    .upsert({ tenant_id: ferma.tenantId, pret_standard_perioada: 'varf', pret_standard_varf_lei_kg: PRET_FERMA }, { onConflict: 'tenant_id' })
  expect(error, error?.message).toBeNull()
  operator = await operatorNou(browser, baseURL ?? 'http://localhost:3000', ferma, OPERATOR_A)
  if (OPERATOR_SIMULAT) jurnal = await simuleazaDupaMigrari(operator.ctx, ferma, OPERATOR_A)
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
  // Un client fără preț negociat, ca prețul comenzii să fie al fermei.
  const { data: fara } = await ferma.client.from('clienti').select('id,nume_client').eq('tenant_id', ferma.tenantId).is('pret_negociat_lei_kg', null).limit(1).single()
  const { id: clientId, nume_client: nume } = fara as { id: string; nume_client: string }
  await expect(foaie.getByRole('button', { name: /^Alege clientul / }).first()).toBeVisible()
  await expect(foaie.getByRole('button', { name: 'Client nou' })).toHaveCount(0)
  await foaie.getByRole('textbox', { name: 'Caută după nume sau telefon' }).fill(nume)
  await foaie.getByRole('button', { name: `Alege clientul ${nume}`, exact: true }).click()
  await foaie.getByRole('radio', { name: '5 kg' }).click()
  await foaie.getByRole('radio', { name: 'Azi', exact: true }).click()
  await foaie.getByRole('button', { name: 'Salvează comanda' }).click()
  await expect(foaie.getByRole('heading', { name: 'Comandă salvată' })).toBeVisible()
  await foaie.getByRole('button', { name: 'Gata' }).click()
  const { data: salvata } = await ferma.client
    .from('comenzi')
    .select('pret_per_kg,produs_id')
    .eq('tenant_id', ferma.tenantId)
    .eq('client_id', clientId)
    .order('created_at', { ascending: false })
    .limit(1)
    .single()
  expect(Number(salvata?.pret_per_kg), 'prețul fermei').toBe(PRET_FERMA)
  expect(salvata?.produs_id, 'produsul culturii').toBeTruthy()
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
    expect([...new Set(jurnal.functii)].sort()).toEqual([
      'clienti_pentru_comenzi',
      'culegatori_pentru_module',
      'parcele_pentru_module',
      'produse_pentru_comenzi',
      'setari_pentru_module',
      'tratamente_vechi',
    ])
  }
})

/** Un operator cu un singur modul, în pagina lui, cu simularea lui când e cerută. */
async function cuOperatorul(
  browser: Browser,
  url: string,
  drepturi: FarmMemberModuleAccess[],
  pasi: (p: Page) => Promise<void>,
): Promise<JurnalOperator | null> {
  const altul = await operatorNou(browser, url, ferma, drepturi)
  const jurnalLui = OPERATOR_SIMULAT ? await simuleazaDupaMigrari(altul.ctx, ferma, drepturi) : null
  const p = await altul.ctx.newPage()
  const eroriLui = ascultaErori(p)
  try {
    await pasi(p)
    expect(eroriLui, `Erori de consolă:\n${eroriLui.join('\n')}`).toEqual([])
    expect([...new Set(jurnalLui?.tabeleInchise ?? [])]).toEqual([])
  } finally {
    await iesiDinCont(p, url)
    await altul.ctx.close()
  }
  return jurnalLui
}

test('5. operatorul doar cu Recoltări vede pauza de tratament și salvează o recoltare', async ({ browser, baseURL }) => {
  test.setTimeout(240_000)
  const jurnalLui = await cuOperatorul(browser, baseURL ?? 'http://localhost:3000', [{ module: 'recoltari', level: 'write' }], async (p) => {
    await p.goto('/recoltari', { waitUntil: 'load' })
    await p.getByRole('button', { name: 'Adaugă kg' }).first().click()
    const foaie = p.getByRole('dialog', { name: 'Adaugă kilograme' })
    await foaie.getByRole('radio').first().click()
    await foaie.getByRole('button', { name: /^Parcela: .* — schimbă$/ }).click()
    // Demo-ul are o stropire de ieri, cu pauză de 3 zile.
    await expect(foaie.getByRole('radio').filter({ hasText: /Pauză/ }).first()).toBeVisible()
    await foaie.getByRole('radio').filter({ hasNotText: /Pauză/ }).first().click()
    await apasaTaste(p, 'Tastatură numerică', '4')
    await foaie.getByRole('button', { name: 'Salvează', exact: true }).click()
    await expect(foaie.getByRole('heading', { name: 'Salvat' })).toBeVisible()
    await foaie.getByRole('button', { name: 'Gata' }).click()
  })
  if (jurnalLui) expect(jurnalLui.functii).toContain('aplicari_pentru_module')
})

test('6. operatorul doar cu Tratamente vede culesul estimat din recolta de anul trecut', async ({ browser, baseURL }) => {
  test.setTimeout(240_000)
  // O parcelă fără dată pusă de mână, cu o recoltare de acum un an, peste cel mult două zile: culesul vine doar din ea.
  const azi = aziRo()
  const anTrecut = new Date(`${azi}T12:00:00Z`)
  // Pe 30–31 decembrie „peste două zile” ar trece în anul următor, iar recoltarea „de acum un an” ar cădea în anul
  // curent, unde aplicația nu o caută. Se oprește la 31 decembrie; culesul „azi” dă și el avertizarea.
  const panaLaRevelion = Math.round((Date.parse(`${azi.slice(0, 4)}-12-31T12:00:00Z`) - anTrecut.getTime()) / 86_400_000)
  anTrecut.setUTCDate(anTrecut.getUTCDate() + Math.min(2, panaLaRevelion))
  anTrecut.setUTCFullYear(anTrecut.getUTCFullYear() - 1)
  const marcaj = `PROBA48-${Date.now()}`
  const parcela = await ferma.client
    .from('parcele')
    .insert({
      tenant_id: ferma.tenantId, id_parcela: marcaj, nume_parcela: 'Proba 48', tip_unitate: 'camp', cultura: 'Zmeură', tip_fruct: 'Zmeură',
      soi_plantat: 'Delniwa', suprafata_m2: 500, an_plantare: 2024, status: 'Activ', rol: 'comercial', status_operational: 'activ',
      apare_in_dashboard: true, contribuie_la_productie: true,
    })
    .select('id')
    .single()
  expect(parcela.error, parcela.error?.message).toBeNull()
  const parcelaId = (parcela.data as { id: string }).id
  const culegator = await ferma.client.from('culegatori').select('id').eq('tenant_id', ferma.tenantId).limit(1).single()
  const recoltare = await ferma.client.rpc('create_recoltare_idempotent', {
    p_client_sync_id: crypto.randomUUID(), p_data: anTrecut.toISOString().slice(0, 10), p_parcela_id: parcelaId,
    p_culegator_id: (culegator.data as { id: string }).id, p_kg_cal1: 3, p_kg_cal2: 0, p_observatii: marcaj, p_tenant_id: ferma.tenantId,
  })
  expect(recoltare.error, recoltare.error?.message).toBeNull()

  const jurnalLui = await cuOperatorul(browser, baseURL ?? 'http://localhost:3000', [{ module: 'tratamente', level: 'write' }], async (p) => {
    await p.goto(`/tratamente?parcela=${parcelaId}`, { waitUntil: 'load' })
    const formular = p.getByRole('dialog', { name: /Tratament|Stropire/ })
    await formular.getByRole('radio', { name: /Stropire/ }).click()
    await formular.getByRole('button', { name: /Alege produsul|Adaugă produs/ }).first().click()
    await formular.getByRole('textbox', { name: 'Caută produsul' }).fill('Switch')
    await formular.getByRole('radio', { name: /Switch/ }).or(formular.getByRole('button', { name: /Switch/ })).first().click()
    const solutie = formular.getByRole('textbox', { name: 'Soluție, l' })
    if ((await solutie.inputValue()) === '') await solutie.fill('60')
    await expect(formular.getByText('Pauza trece de începutul culesului').first()).toBeVisible()
    await formular.getByRole('button', { name: 'Continuă' }).click()
    await formular.getByRole('button', { name: 'Salvează tratamentul' }).click()
    await expect(formular.getByRole('heading', { name: 'Salvat' })).toBeVisible()
    await formular.getByRole('button', { name: 'Gata' }).click()
  })
  if (jurnalLui) expect(jurnalLui.functii).toEqual(expect.arrayContaining(['recoltari_pentru_module', 'parcele_pentru_module']))
})

test('7. nici direct din bază nu citește clienții, culegătorii, parcelele, bonurile și actele', async () => {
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
