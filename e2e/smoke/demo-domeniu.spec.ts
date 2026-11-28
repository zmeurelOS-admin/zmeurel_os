import { expect, test } from '@playwright/test'

import { emailSesiune, iesiDinCont, pornesteDemoNou } from './demo'

/**
 * Promptul 36, §B2: un demo nou din `/start` are contul pe `@demo.caietulfermei.local`, iar aplicația îl tratează ca demo
 * (bannerul demo apare). Nu scrie nimic în afara demo-ului.
 */
test('demo nou: emailul pe domeniul nou și bannerul demo', async ({ page, baseURL }) => {
  await pornesteDemoNou(page)
  const email = await emailSesiune(page)
  expect(email).toMatch(/^guest\+[0-9a-f]+@demo\.caietulfermei\.local$/)
  await expect(page.getByText(/Ești în modul demo/)).toBeVisible()
  await iesiDinCont(page, baseURL ?? 'http://localhost:3000')
})
