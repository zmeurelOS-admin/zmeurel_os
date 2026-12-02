import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Promptul 38, grupul B: pe desktop, `ComandaButasiWizard` primește doar ramele de desktop (panoul de 480 px din
 * dreapta, capul cu titlul și butoanele de 32 px, butonul de jos de 36 px, alegerile de 32 px). Pașii și salvarea
 * rămân aceiași: testul trece prin toți pașii, la 1440 px, și verifică ce se salvează.
 */

const mocks = vi.hoisted(() => ({
  createVanzareButasi: vi.fn(),
  createClienti: vi.fn(),
}))

vi.mock('@/lib/supabase/queries/clienti', () => ({
  getClienți: vi.fn(async () => []),
  createClienți: mocks.createClienti,
}))
vi.mock('@/lib/supabase/queries/parcele', () => ({ getParcele: vi.fn(async () => []) }))
vi.mock('@/lib/supabase/queries/vanzari-butasi', () => ({
  SURSE_COMANDA_BUTASI: ['whatsapp', 'telefon', 'messenger', 'instagram', 'facebook', 'personal', 'altul'],
  SURSA_COMANDA_BUTASI_LABELS: {
    whatsapp: 'WhatsApp',
    telefon: 'Telefon',
    messenger: 'Messenger',
    instagram: 'Instagram',
    facebook: 'Facebook',
    personal: 'Personal',
    altul: 'Altul',
  },
  getVanzariButasi: vi.fn(async () => []),
  createVanzareButasi: mocks.createVanzareButasi,
  updateVanzareButasi: vi.fn(),
}))
vi.mock('@/lib/analytics/trackEvent', () => ({ trackEvent: vi.fn() }))
vi.mock('@/lib/monitoring/report-error', () => ({ captureReactError: vi.fn() }))
vi.mock('@/lib/utils/haptic', () => ({ hapticError: vi.fn(), hapticSuccess: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }))

import { ComandaButasiWizard } from '../ComandaButasiWizard'

function potrivesteDesktop(desktop: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: desktop && query.includes('min-width: 1024px'),
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }))
}

function deschide() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ComandaButasiWizard open onOpenChange={() => undefined} />
    </QueryClientProvider>,
  )
}

/** Butonul de jos al panoului (cel mare, principal). */
const butonJos = (nume: RegExp) => screen.getByRole('button', { name: nume })

describe('ComandaButasiWizard pe desktop: doar ramele, aceiași pași', () => {
  const original = window.matchMedia
  beforeEach(() => {
    // jsdom nu are `scrollTo` pe elemente (formularul derulează sus la fiecare pas).
    if (!Element.prototype.scrollTo) Element.prototype.scrollTo = () => undefined
    mocks.createClienti.mockReset().mockResolvedValue({ id: 'client-nou', nume_client: 'Ion Test' })
    mocks.createVanzareButasi.mockReset().mockResolvedValue({ id: 'comanda-1', status: 'noua', total_lei: 50 })
  })
  afterEach(() => {
    window.matchMedia = original
  })

  it('trece prin toți pașii la 1440 px și salvează aceeași comandă', async () => {
    potrivesteDesktop(true)
    const user = userEvent.setup()
    deschide()

    const fereastra = screen.getByRole('dialog', { name: 'Comandă nouă material săditor' })
    // Ramele de desktop: panoul din dreapta, capul cu titlul vizibil, butoanele de 32 px.
    expect(fereastra).toHaveClass('lg:w-[480px]')
    expect(within(fereastra).getByText('Comandă nouă material săditor', { selector: '[aria-hidden]' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Închide' })).toHaveClass('lg:size-d-control')
    expect(screen.getByText('Pasul 1 din 5')).toBeInTheDocument()

    // 1. Sursa: alegerile au 32 px pe desktop.
    const whatsapp = screen.getByRole('button', { name: 'WhatsApp' })
    expect(whatsapp).toHaveClass('lg:min-h-d-control', 'lg:flex-row')
    await user.click(whatsapp)

    // 2. Clientul.
    expect(screen.getByText('Pasul 2 din 5')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Numele clientului'), 'Ion Test')
    const continuaClient = butonJos(/Continuă cu „Ion Test”/)
    expect(continuaClient).toHaveClass('lg:h-d-principal', 'lg:w-auto')
    await user.click(continuaClient)

    // 3. Soiurile: fără soiuri pe parcele, se scrie primul.
    expect(screen.getByRole('heading', { name: 'Ce soiuri?' })).toHaveClass('lg:text-d-titlu')
    await user.type(screen.getByLabelText('Nume soi'), 'Delniwa')
    await user.click(screen.getByRole('button', { name: 'Adaugă' }))
    await user.click(butonJos(/Continuă · 1 soi/))

    // 4. Cantitatea și prețul soiului (10 bucăți propuse, prețul se scrie).
    expect(screen.getByRole('heading', { name: /Câte Delniwa/ })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Preț pe bucată, lei'), '5')
    await user.click(butonJos(/^Continuă$/))

    // 5. Avansul.
    await user.click(screen.getByRole('button', { name: /Nimic/ }))

    // 6. Livrarea.
    await user.click(screen.getByRole('button', { name: /Nu știu încă/ }))

    // 7. Verificarea și salvarea.
    await user.click(butonJos(/^Salvează · 50 lei$/))

    await waitFor(() => expect(mocks.createVanzareButasi).toHaveBeenCalledTimes(1))
    expect(mocks.createClienti).toHaveBeenCalledWith({ nume_client: 'Ion Test', telefon: null }, expect.anything())
    expect(mocks.createVanzareButasi).toHaveBeenCalledWith(
      expect.objectContaining({
        client_id: 'client-nou',
        client_nume_manual: null,
        sursa_comanda: 'whatsapp',
        status: 'noua',
        data_livrare_estimata: null,
        avans_suma: 0,
        avans_data: null,
        items: [{ soi: 'Delniwa', cantitate: 10, pret_unitar: 5 }],
      }),
    )
    expect(await screen.findByText('Comanda e salvată')).toBeInTheDocument()
  })

  it('pe telefon capul rămâne cel de azi (titlul doar pentru cititoarele de ecran)', () => {
    potrivesteDesktop(false)
    deschide()
    const fereastra = screen.getByRole('dialog', { name: 'Comandă nouă material săditor' })
    expect(within(fereastra).queryByText('Comandă nouă material săditor', { selector: '[aria-hidden]' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Înapoi' })).toHaveClass('invisible')
    expect(screen.getByText('Pasul 1 din 5')).toBeInTheDocument()
  })
})
