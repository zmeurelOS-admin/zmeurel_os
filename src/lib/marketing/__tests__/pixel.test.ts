import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { __uitaAcordulPentruTeste, scrieAcord } from '@/lib/masurare/acord'

const host = vi.hoisted(() => ({ valoare: '' }))
vi.mock('@/lib/brand', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/brand')>()),
  get APP_HOST() {
    return host.valoare
  },
}))

type Modul = typeof import('@/lib/marketing/pixel')

const scripturi = () => document.querySelectorAll('script[src*="facebook"]').length
const trimise = () => (window.fbq?.queue ?? []).map((args) => args.join(' '))

async function incarca(id: string): Promise<Modul> {
  vi.stubEnv('NEXT_PUBLIC_META_PIXEL_ID', id)
  vi.resetModules()
  return import('@/lib/marketing/pixel')
}

beforeAll(() => {
  host.valoare = window.location.host
})

beforeEach(() => {
  localStorage.clear()
  __uitaAcordulPentruTeste()
  delete window.fbq
  document.head.innerHTML = ''
  window.history.replaceState(null, '', '/')
  host.valoare = window.location.host
})

afterAll(() => {
  vi.unstubAllEnvs()
})

describe('pixelul Meta (promptul 50, §8)', () => {
  it('fără variabilă nu se încarcă nimic, nici cu „Accept”', async () => {
    const pixel = await incarca('')
    const acord = await import('@/lib/masurare/acord')
    acord.scrieAcord('marketing', 'da')
    expect(pixel.pixelConfigurat()).toBe(false)
    expect(pixel.trimitePixel('PageView')).toBe(false)
    expect(scripturi()).toBe(0)
  })

  it('cu variabilă, dar fără „Accept” pe rândul lui: tot nimic', async () => {
    const pixel = await incarca('123456789012345')
    expect(pixel.trimitePixel('PageView')).toBe(false)
    scrieAcord('masurare', 'da')
    expect(pixel.trimitePixel('Lead')).toBe(false)
    expect(scripturi()).toBe(0)
  })

  it('după „Accept”: un singur script, fără captare automată, doar numele evenimentului', async () => {
    const pixel = await incarca('123456789012345')
    const acord = await import('@/lib/masurare/acord')
    acord.scrieAcord('marketing', 'da')
    expect(pixel.trimitePixel('PageView')).toBe(true)
    expect(pixel.trimitePixel('Lead')).toBe(true)
    expect(scripturi()).toBe(1)
    expect(window.fbq?.disablePushState).toBe(true)
    expect(trimise()).toEqual([
      'set autoConfig false 123456789012345',
      'init 123456789012345',
      'consent grant',
      'track PageView',
      'consent grant',
      'track Lead',
    ])
    pixel.opresteaPixelul()
    expect(trimise().at(-1)).toBe('consent revoke')
  })

  it('pe alt domeniu sau pe o adresă cu coduri nu pornește', async () => {
    const pixel = await incarca('123456789012345')
    const acord = await import('@/lib/masurare/acord')
    acord.scrieAcord('marketing', 'da')
    host.valoare = 'caietulfermei.ro'
    expect(pixel.trimitePixel('PageView')).toBe(false)
    host.valoare = window.location.host
    window.history.replaceState(null, '', '/login?next=/invite/abc')
    expect(pixel.trimitePixel('PageView')).toBe(false)
    expect(scripturi()).toBe(0)
  })

  it('adresele primite și cele refuzate', async () => {
    const { adresaPotrivitaPentruMeta: ok } = await incarca('')
    const noi = 'https://caietulfermei.ro'
    expect(ok(`${noi}/?utm_source=facebook&fbclid=1`, 'https://l.facebook.com/l.php?u=x')).toBe(true)
    expect(ok(`${noi}/login?mode=register`, `${noi}/`)).toBe(true)
    expect(ok(`${noi}/login#access_token=abc`, '')).toBe(false)
    expect(ok(`${noi}/start/ferma`, `${noi}/invite/abc123`)).toBe(false)
    expect(ok(`${noi}/login`, `${noi}/update-password?code=1`)).toBe(false)
  })
})
