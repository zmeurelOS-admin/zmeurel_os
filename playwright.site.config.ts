import { defineConfig } from '@playwright/test'

/**
 * Proba de pe site, după publicare (promptul 56, §2): `.github/workflows/proba-site.yml` o rulează pe
 * caietulfermei.ro cu `PROBA_URL`. Fără variabilă rulează local, pe `next start` (după `npm run build`).
 * Nu scrie nimic în afară de demo-ul pe care îl creează.
 */
const url = process.env.PROBA_URL || 'http://localhost:3000'

export default defineConfig({
  testDir: './e2e/site',
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  timeout: 600_000,
  expect: { timeout: 30_000 },
  reporter: [['list']],
  // Fără trace și fără capturi automate: testul își face singur capturile, doar pentru ecranele care pică.
  use: { baseURL: url, trace: 'off', screenshot: 'off', video: 'off', headless: true, locale: 'ro-RO', timezoneId: 'Europe/Bucharest' },
  webServer: process.env.PROBA_URL
    ? undefined
    : { command: 'npx next start -p 3000', url, reuseExistingServer: true, timeout: 120_000 },
})
