/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'

/**
 * Magazinul `comanda.zmeurel.ro` e retras (promptul 51, §2): rutele publice pe care le folosea doar el nu mai există,
 * deci răspund 404. `/api/shop/order` (magazinul fermier) și rutele comenzilor din aplicație rămân.
 */

const rute = Object.keys(import.meta.glob('/src/app/api/shop/**/route.ts'))
  .map((fisier) => fisier.replace('/src/app', '').replace('/route.ts', ''))
  .sort()

describe('rutele magazinului după retragere', () => {
  it('rămân doar comanda magazinului fermier și rutele comenzilor din aplicație', () => {
    expect(rute).toEqual([
      '/api/shop/b2c/notify/[id]',
      '/api/shop/b2c/orders/[id]',
      '/api/shop/b2c/orders/reorder',
      '/api/shop/order',
    ])
  })

  it.each([
    '/api/shop/b2c/order',
    '/api/shop/b2c/check-recent-order',
    '/api/shop/b2c/customer',
    '/api/shop/b2c/customer/last-order',
    '/api/shop/b2c/customer/source',
    '/api/shop/b2c/interest',
    '/api/shop/b2c/notify',
    '/api/shop/campaign/[slug]',
  ])('%s nu mai există', (ruta) => {
    expect(rute).not.toContain(ruta)
  })

  it('/api/shop/order are în continuare POST', async () => {
    const modul = await import('@/app/api/shop/order/route')
    expect(typeof modul.POST).toBe('function')
  })
})
