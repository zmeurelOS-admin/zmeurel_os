import { readFile } from 'node:fs/promises'

import { expect, test } from '@playwright/test'
import * as XLSX from 'xlsx'

import { ascultaErori, iesiDinCont, pornesteDemoNou } from './demo'

/** Promptul 53, §2: „Descarcă ferma în Excel” dintr-un demo nou; fișierul se deschide și are foile fermei. Doar citește. */
test('Contul tău: ferma se descarcă într-un singur Excel, iar o foaie necitită se spune', async ({ page, baseURL }) => {
  const erori = ascultaErori(page)
  await pornesteDemoNou(page)
  await page.goto('/settings/cont', { waitUntil: 'load' })

  const buton = page.getByRole('button', { name: 'Descarcă ferma în Excel' })
  const [descarcare] = await Promise.all([page.waitForEvent('download'), buton.click()])
  expect(descarcare.suggestedFilename()).toMatch(/^ferma-demo-\d{4}-\d{2}-\d{2}\.xlsx$/)
  const carte = XLSX.read(await readFile(await descarcare.path()), { type: 'buffer' })
  expect(carte.SheetNames[0]).toBe('Despre')
  for (const nume of ['Parcele', 'Recoltări', 'Culegători', 'Clienți', 'Comenzi', 'Vânzări', 'Încasări', 'Cheltuieli', 'Tratamente']) {
    expect(carte.SheetNames, nume).toContain(nume)
    expect(XLSX.utils.sheet_to_json(carte.Sheets[nume]).length, nume).toBeGreaterThan(0)
  }
  const recoltare = XLSX.utils.sheet_to_json<Record<string, unknown>>(carte.Sheets['Recoltări'])[0]
  expect(recoltare.Parcela).toBeTruthy()
  expect(recoltare['Culegător']).toBeTruthy()
  expect(typeof recoltare['Total kg']).toBe('number')
  const tot = carte.SheetNames.map((nume) => XLSX.utils.sheet_to_csv(carte.Sheets[nume])).join('\n')
  expect(tot).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-/)
  await expect(page.getByText('Fișierul s-a descărcat, dar nu e întreg')).toHaveCount(0)

  // Un tabel care nu se poate citi: fișierul vine, iar omul află ce lipsește.
  await page.route(/\/rest\/v1\/comenzi\?/, (ruta) => ruta.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"simulat"}' }))
  await Promise.all([page.waitForEvent('download'), buton.click()])
  await expect(page.getByText(/Lipsesc foile: Comenzi/)).toBeVisible()
  await page.unroute(/\/rest\/v1\/comenzi\?/)

  await page.getByRole('button', { name: /Alte formate/ }).click()
  await expect(page.getByRole('button', { name: 'Tot, ca fișier JSON' })).toBeVisible()
  expect(erori.filter((text) => !/simulat/.test(text))).toEqual([])
  await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
})
