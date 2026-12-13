import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  migrat: { value: true },
  dinMagazie: { value: false },
  createCheltuiala: vi.fn(),
  updateCheltuiala: vi.fn(),
}))

vi.mock('@/lib/ui/useEsteDesktop', () => ({ useEsteDesktop: () => false }))
vi.mock('@/lib/analytics/trackEvent', () => ({ trackEvent: vi.fn() }))
vi.mock('@/lib/analytics/track', () => ({ track: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/supabase/client', () => ({ getSupabase: () => ({}) }))
vi.mock('@/lib/schema-features', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useSchemaFeatures: () => ({ registruIncasari: false, cheltuieliParcela: mocks.migrat.value }),
}))
vi.mock('@/components/app/DashboardAuthContext', () => ({ useDashboardAuth: () => ({ userId: 'u1', memberRole: null, memberAccess: [] }) }))
vi.mock('@/lib/supabase/queries/cheltuieli', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createCheltuiala: mocks.createCheltuiala,
  updateCheltuiala: mocks.updateCheltuiala,
  getFrequentCheltuieliSuppliers: vi.fn().mockResolvedValue([]),
}))
vi.mock('@/lib/supabase/queries/investitii', () => ({ createInvestitie: vi.fn(), updateInvestitie: vi.fn() }))
vi.mock('@/lib/supabase/queries/registru', () => ({ citesteNota: vi.fn() }))
vi.mock('@/lib/supabase/queries/magazie', () => ({ esteCheltuialaDinMagazie: async () => mocks.dinMagazie.value }))

import { CheltuialaStepForm } from '@/components/cheltuieli/CheltuialaStepForm'
import { getFinancialMutationError, MESAJ_PARCELA_ALTA_FERMA } from '@/lib/financial/save-errors'

const PARCELE = [
  { id: 'p1', nume_parcela: 'M1', rol: 'comercial' },
  { id: 'p2', nume_parcela: 'Grădina', rol: 'personal' },
]
const rand = (extra: object = {}) => ({
  id: 'c1',
  data: '2026-12-10',
  categorie: 'Electricitate',
  suma_lei: 100,
  furnizor: '',
  descriere: '',
  document_url: null,
  client_sync_id: 'k',
  parcela_id: null,
  ...extra,
})

const randeaza = (editing: object | null = null) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CheltuialaStepForm
        kind="cheltuiala"
        open
        onOpenChange={() => undefined}
        todayIso="2026-12-13"
        parcele={PARCELE}
        prefill={editing ? null : { suma: '100', data: '2026-12-13', categorie: 'Electricitate', descriere: '' }}
        editing={editing as never}
      />
    </QueryClientProvider>,
  )

beforeEach(() => {
  mocks.migrat.value = true
  mocks.dinMagazie.value = false
  mocks.createCheltuiala.mockReset().mockResolvedValue({ id: 'c1' })
  mocks.updateCheltuiala.mockReset().mockResolvedValue({ id: 'c1' })
})
afterEach(cleanup)

describe('parcela pe cheltuială (promptul 44, §2)', () => {
  it('se alege opțional, doar dintre parcelele de vânzare, și pleacă la salvare', async () => {
    const user = userEvent.setup()
    randeaza()
    await user.click(screen.getByRole('button', { name: 'Pe parcelă (opțional)' }))
    expect(screen.getByText('Toată ferma')).toBeInTheDocument()
    expect(screen.queryByText('Grădina')).toBeNull()
    await user.click(screen.getByText('M1'))
    await user.click(screen.getByRole('button', { name: /^Salvează 100/ }))
    await waitFor(() => expect(mocks.createCheltuiala).toHaveBeenCalledWith(expect.objectContaining({ parcela_id: 'p1' })))
  })

  it('fără parcelă aleasă, și fără migrare, cererea e ca înainte', async () => {
    const user = userEvent.setup()
    randeaza()
    await user.click(screen.getByRole('button', { name: /^Salvează 100/ }))
    await waitFor(() => expect(mocks.createCheltuiala).toHaveBeenCalled())
    expect(mocks.createCheltuiala.mock.calls[0][0]).not.toHaveProperty('parcela_id')
    cleanup()
    mocks.migrat.value = false
    randeaza()
    expect(screen.queryByRole('button', { name: /parcel/i })).toBeNull()
  })

  it('la editare se poate trece înapoi pe toată ferma', async () => {
    const user = userEvent.setup()
    randeaza(rand({ parcela_id: 'p1' }))
    await user.click(screen.getByRole('button', { name: /Parcela: M1/ }))
    await user.click(screen.getByText('Toată ferma'))
    await user.click(screen.getByRole('button', { name: /Salvează modificările/ }))
    await waitFor(() => expect(mocks.updateCheltuiala).toHaveBeenCalledWith('c1', expect.objectContaining({ parcela_id: null })))
  })

  it('cheltuiala din Magazie nu primește parcelă de aici', async () => {
    mocks.dinMagazie.value = true
    randeaza(rand())
    expect(await screen.findByText('Intră pe parcelă la tratament, din Magazie.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pe parcelă (opțional)' })).toBeNull()
  })

  it('parcela altei ferme: formularul spune pe românește, nu codul din bază', async () => {
    const deLaBaza = { code: '23514', message: 'PARCELA_ALTA_FERMA' }
    const eroare = getFinancialMutationError(deLaBaza, {
      fallbackMessage: 'Nu am putut salva cheltuiala.',
      module: 'cheltuieli',
      operation: 'upsert',
      tableOrRpc: 'public.cheltuieli_diverse',
    })
    expect(eroare.userMessage).toBe(MESAJ_PARCELA_ALTA_FERMA)
    mocks.createCheltuiala.mockRejectedValue(eroare)
    const user = userEvent.setup()
    randeaza()
    await user.click(screen.getByRole('button', { name: /^Salvează 100/ }))
    expect(await screen.findByText(MESAJ_PARCELA_ALTA_FERMA)).toBeInTheDocument()
  })
})
