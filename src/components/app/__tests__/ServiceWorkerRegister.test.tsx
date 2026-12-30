import { render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('sonner', () => ({ toast: vi.fn() }))

import { toast } from 'sonner'

import { ServiceWorkerRegister } from '@/components/app/ServiceWorkerRegister'

/**
 * Reîncărcarea la schimbarea worker-ului (promptul 51): cine vine cu worker-ul vechi e reîncărcat o singură dată,
 * când îl preia cel nou; la prima vizită nu se reîncarcă nimic.
 */

const reload = vi.fn()

function cuWorker(controller: object | null) {
  const container = Object.assign(new EventTarget(), {
    controller,
    register: vi.fn(async () => ({ waiting: null, installing: null, addEventListener: () => {} })),
  })
  Object.defineProperty(window.navigator, 'serviceWorker', { configurable: true, value: container })
  return container
}

/** Lasă `register()` să se termine, ca ascultătorul `controllerchange` să fie pus. */
async function afiseaza(container: ReturnType<typeof cuWorker>) {
  const ascultat = vi.spyOn(container, 'addEventListener')
  render(<ServiceWorkerRegister />)
  await waitFor(() => expect(ascultat).toHaveBeenCalledWith('controllerchange', expect.any(Function)))
}

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubGlobal('location', { protocol: 'https:', hostname: 'magazin.exemplu.ro', reload })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  Reflect.deleteProperty(window.navigator, 'serviceWorker')
})

describe('ServiceWorkerRegister', () => {
  it('cu worker vechi: o singură reîncărcare, oricâte preluări ar urma în aceeași pagină', async () => {
    const container = cuWorker({ scriptURL: '/sw.js' })
    await afiseaza(container)
    container.dispatchEvent(new Event('controllerchange'))
    container.dispatchEvent(new Event('controllerchange'))
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('la prima vizită: preluarea de către worker nu reîncarcă', async () => {
    const container = cuWorker(null)
    await afiseaza(container)
    container.dispatchEvent(new Event('controllerchange'))
    expect(reload).not.toHaveBeenCalled()
  })

  it('după reîncărcare: același worker, nicio preluare nouă, nicio reîncărcare', async () => {
    const container = cuWorker({ scriptURL: '/sw.js' })
    await afiseaza(container)
    expect(reload).not.toHaveBeenCalled()
  })

  it.each([
    ['la prima vizită nu apare', null, 0],
    ['cu o versiune deja instalată apare', { scriptURL: '/sw.js' }, 1],
  ])('„Versiune nouă disponibilă”: %s', async (_nume, controller, deCateOri) => {
    const container = cuWorker(controller)
    const instalat = Object.assign(new EventTarget(), { state: 'installed' })
    const inregistrare = Object.assign(new EventTarget(), { waiting: null as object | null, installing: instalat })
    container.register.mockResolvedValue(inregistrare as never)
    await afiseaza(container)
    inregistrare.dispatchEvent(new Event('updatefound'))
    inregistrare.waiting = instalat
    instalat.dispatchEvent(new Event('statechange'))
    expect(toast).toHaveBeenCalledTimes(deCateOri)
  })
})
