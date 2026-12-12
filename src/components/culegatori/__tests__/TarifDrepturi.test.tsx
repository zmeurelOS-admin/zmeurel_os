import type { ReactElement } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

/** Promptul 40: tariful pe recoltările vechi îl aplică doar proprietarul; „Ce tarif are X?” cere „Scrie” pe Culegători. */

const mocks = vi.hoisted(() => ({
  auth: { memberRole: null as 'operator' | null, memberAccess: [] as { module: string; level: string }[] },
  updateCulegator: vi.fn(),
}))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/culegatori' }))
vi.mock('@/lib/ui/useEsteDesktop', () => ({ useEsteDesktop: () => false }))
vi.mock('@/lib/analytics/trackEvent', () => ({ trackEvent: vi.fn() }))
vi.mock('@/lib/schema-features', () => ({ useSchemaFeatures: () => ({ manoperaAutomata: true }) }))
vi.mock('@/components/app/DashboardAuthContext', () => ({ useDashboardAuth: () => mocks.auth }))
vi.mock('@/lib/supabase/queries/recoltari', () => ({
  getRecoltari: vi.fn().mockResolvedValue([{ culegator_id: 'c1', kg_cal1: 10, kg_cal2: 0, pret_lei_pe_kg_snapshot: 0 }]),
}))
vi.mock('@/lib/supabase/queries/culegatori', () => ({
  createCulegator: vi.fn(),
  updateCulegator: mocks.updateCulegator,
  aplicaTarifRecoltariFaraTarif: vi.fn(),
}))

import { CulegatorStepForm } from '@/components/culegatori/CulegatorStepForm'
import { RecoltareTarifCulegator } from '@/components/recoltari/RecoltareCulegatorStep'
import type { Culegator } from '@/lib/supabase/queries/culegatori'

const culegator = { id: 'c1', nume_prenume: 'Alex Pop', tarif_lei_kg: 0, telefon: null, tip_angajare: 'Sezonier', observatii: null } as unknown as Culegator

function randeaza(element: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>)
}

async function puneTarif5() {
  mocks.updateCulegator.mockResolvedValue({ ...culegator, tarif_lei_kg: 5 })
  const user = userEvent.setup()
  randeaza(<CulegatorStepForm open onOpenChange={() => undefined} editing={culegator} />)
  const camp = screen.getByLabelText(/Tarif/)
  await user.clear(camp)
  await user.type(camp, '5')
  await user.click(screen.getByRole('button', { name: /Salvează/ }))
  await waitFor(() => expect(screen.getByText('Modificat')).toBeTruthy())
}

afterEach(() => {
  cleanup()
  mocks.auth = { memberRole: null, memberAccess: [] }
  mocks.updateCulegator.mockReset()
})

describe('tariful, pe drepturi', () => {
  it('proprietarul e întrebat dacă aplică tariful și la recoltările vechi', async () => {
    await puneTarif5()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Da, aplică' })).toBeTruthy())
  })

  it('operatorul cu „Scrie” salvează tariful, dar nu vede „Da, aplică”', async () => {
    mocks.auth = { memberRole: 'operator', memberAccess: [{ module: 'culegatori', level: 'write' }] }
    await puneTarif5()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(screen.queryByRole('button', { name: 'Da, aplică' })).toBeNull()
  })

  it('„Ce tarif are X?” rămâne pentru operatorul cu „Scrie” pe Culegători', () => {
    mocks.auth = { memberRole: 'operator', memberAccess: [{ module: 'recoltari', level: 'write' }, { module: 'culegatori', level: 'write' }] }
    randeaza(<RecoltareTarifCulegator culegator={culegator} onSaved={() => undefined} />)
    expect(screen.getByLabelText('Tarif (lei pe kilogram)')).toBeTruthy()
  })

  it('operatorul fără „Scrie” pe Culegători află că tariful îl pune proprietarul', () => {
    mocks.auth = { memberRole: 'operator', memberAccess: [{ module: 'recoltari', level: 'write' }] }
    randeaza(<RecoltareTarifCulegator culegator={culegator} onSaved={() => undefined} />)
    expect(screen.queryByLabelText('Tarif (lei pe kilogram)')).toBeNull()
    expect(screen.getByText('Tariful îl pune proprietarul')).toBeTruthy()
  })
})
