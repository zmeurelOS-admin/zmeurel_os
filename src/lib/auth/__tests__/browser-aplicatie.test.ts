import { describe, expect, it } from 'vitest'

import { esteBrowserDinAplicatie } from '@/lib/auth/browser-aplicatie'

const DIN_APLICATIE = {
  'Facebook pe Android':
    'Mozilla/5.0 (Linux; Android 14; SM-A546B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/495.0.0.0.0;]',
  'Facebook pe iPhone':
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/495.0;]',
  Messenger:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/480.0]',
  Instagram:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 359.0.0.0',
}

const OBISNUITE = {
  'Chrome pe Android':
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  'Safari pe iPhone':
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  'Chrome pe calculator':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Firefox: 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
}

describe('browserul din Facebook și Instagram (promptul 50)', () => {
  it.each(Object.entries(DIN_APLICATIE))('%s: da', (_nume, userAgent) => {
    expect(esteBrowserDinAplicatie(userAgent)).toBe(true)
  })

  it.each(Object.entries(OBISNUITE))('%s: nu', (_nume, userAgent) => {
    expect(esteBrowserDinAplicatie(userAgent)).toBe(false)
  })

  it('fără user agent: nu', () => {
    expect(esteBrowserDinAplicatie(undefined)).toBe(false)
    expect(esteBrowserDinAplicatie('')).toBe(false)
  })
})
