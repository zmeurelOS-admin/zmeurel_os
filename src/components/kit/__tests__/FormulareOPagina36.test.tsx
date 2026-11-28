import type { ReactElement } from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

/**
 * Promptul 36, §A4: Cheltuiala / Investiția, Tratamentul, Am cumpărat, Analiza nouă și Montează capcane pe o singură
 * pagină pe desktop (secțiuni), pe pași pe telefon. Logica (useStepForm, cheia, analytics, closeGuard) e aceeași și e
 * testată în `StepForm.test.tsx` / `StepFormOPagina.test.tsx`; aici: secțiunile, „Salvează” blocat până sunt gata,
 * cheia formularului trimisă la salvare, telefonul neschimbat.
 */

const mocks = vi.hoisted(() => ({
  desktop: { value: true },
  monteazaCapcane: vi.fn(),
  creeazaAnaliza: vi.fn(),
}))

vi.mock('@/lib/ui/useEsteDesktop', () => ({ useEsteDesktop: () => mocks.desktop.value }))
vi.mock('@/lib/analytics/trackEvent', () => ({ trackEvent: vi.fn() }))
vi.mock('@/lib/analytics/track', () => ({ track: vi.fn() }))
vi.mock('@/lib/supabase/queries/capcane', () => ({ monteazaCapcane: mocks.monteazaCapcane }))
vi.mock('@/lib/supabase/queries/analize', () => ({
  creeazaAnaliza: mocks.creeazaAnaliza,
  actualizeazaPrelevarea: vi.fn(),
  incarcaFisierAnaliza: vi.fn(),
}))
vi.mock('@/lib/supabase/queries/magazie', () => ({ inregistreazaIntrare: vi.fn(), getMagazieStocSauNimic: vi.fn().mockResolvedValue(null) }))
vi.mock('@/lib/supabase/queries/tratamente', () => ({ creeazaProdusFerma: vi.fn(), salveazaTratament: vi.fn(), salveazaVolumeParcele: vi.fn() }))
vi.mock('@/lib/supabase/queries/cheltuieli', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createCheltuiala: vi.fn(),
  updateCheltuiala: vi.fn(),
  getCheltuieli: vi.fn().mockResolvedValue([]),
}))
vi.mock('@/lib/supabase/queries/investitii', () => ({ createInvestitie: vi.fn(), updateInvestitie: vi.fn() }))
vi.mock('@/components/app/DashboardAuthContext', () => ({
  useDashboardAuth: () => ({ userId: 'u1', email: 'ion@exemplu.ro', memberRole: null, memberAccess: [], farmName: 'Ferma', isSuperAdmin: false, tenantId: 't1' }),
}))
vi.mock('@/lib/analize/useMementoAnalize', () => ({ useMementoAnalize: () => ({ peParcela: new Map(), loading: false }) }))

import { MonteazaStepForm } from '@/components/capcane/MonteazaStepForm'
import { AnalizaNouaStepForm } from '@/components/analize/AnalizaNouaStepForm'
import { AmCumparatStepForm } from '@/components/magazie/AmCumparatStepForm'
import { CheltuialaStepForm } from '@/components/cheltuieli/CheltuialaStepForm'
import { TratamentStepForm } from '@/components/tratamente/TratamentStepForm'

function randeaza(element: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>)
}

const salveaza = (nume: RegExp) => screen.getByRole('button', { name: nume }) as HTMLButtonElement

afterEach(async () => {
  cleanup()
  mocks.desktop.value = true
  mocks.monteazaCapcane.mockReset()
  mocks.creeazaAnaliza.mockReset()
  await new Promise((resolve) => setTimeout(resolve, 5))
})

describe('Montează capcane pe o pagină (desktop)', () => {
  // Două parcele: cu una singură, parcela e aleasă din start.
  const formular = () => (
    <MonteazaStepForm
      open
      onOpenChange={() => undefined}
      todayIso="2026-06-10"
      parcele={[
        { id: 'p1', nume: 'Maravilla 1' },
        { id: 'p2', nume: 'Delniwa' },
      ]}
    />
  )

  it('tipul, parcelele și detaliile sunt în pagină; „Montează” e blocat până sunt toate gata; salvarea trimite cheia', async () => {
    mocks.monteazaCapcane.mockResolvedValue({ grupuri: 1 })
    const user = userEvent.setup()
    randeaza(formular())
    expect(screen.getByRole('region', { name: 'Ce capcane' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Pe ce parcele' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Câte și cât de des' })).toBeInTheDocument()
    expect(salveaza(/^Montează/).disabled).toBe(true)
    await user.click(within(screen.getByRole('region', { name: 'Ce capcane' })).getAllByRole('radio')[0]!)
    expect(salveaza(/^Montează/).disabled).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Maravilla 1' }))
    expect(salveaza(/^Montează/).disabled).toBe(false)
    await user.click(salveaza(/^Montează/))
    await waitFor(() => expect(mocks.monteazaCapcane).toHaveBeenCalledTimes(1))
    expect(mocks.monteazaCapcane.mock.calls[0]![0]).toMatchObject({ clientSyncId: expect.any(String), parcelaIds: ['p1'] })
  })

  it('pe telefon rămâne pe pași: doar tipul, fără secțiuni', () => {
    mocks.desktop.value = false
    randeaza(formular())
    expect(screen.getByText('Ce capcane montezi?')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Pe ce parcele' })).toBeNull()
    expect(screen.queryByText('Câte și cât de des?')).toBeNull()
  })
})

describe('Analiză nouă pe o pagină (desktop)', () => {
  const formular = () => (
    <AnalizaNouaStepForm open onOpenChange={() => undefined} parcele={[{ id: 'p1', nume: 'Maravilla 1' }]} laboratoare={[]} todayIso="2026-06-10" onSaved={() => undefined} />
  )

  it('parcelele și prelevarea sunt în pagină; „Salvează” e blocat până e aleasă o parcelă și data', async () => {
    const user = userEvent.setup()
    randeaza(formular())
    expect(screen.getByRole('region', { name: 'Parcelele și data prelevării' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Prelevarea' })).toBeInTheDocument()
    expect(salveaza(/la laborator/).disabled).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Maravilla 1' }))
    const data = screen.queryByRole('button', { name: /10/ })
    if (data && salveaza(/la laborator/).disabled) await user.click(data)
    await waitFor(() => expect(salveaza(/la laborator/).disabled).toBe(false))
  })

  it('pe telefon: doar pasul parcelelor', () => {
    mocks.desktop.value = false
    randeaza(formular())
    expect(screen.getByText('Din ce parcele?')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Prelevarea' })).toBeNull()
  })
})

describe('Am cumpărat pe o pagină (desktop)', () => {
  const formular = () => (
    <AmCumparatStepForm
      open
      onOpenChange={() => undefined}
      todayIso="2026-06-10"
      catalog={[{ id: 'c1', nume_comercial: 'Switch 62.5 WG', tip: 'fungicid' } as never]}
      stoc={[]}
      esteProprietar
    />
  )

  it('produsul și cantitatea sunt în pagină; fără produs, cantitatea cere întâi produsul și „Salvează” e blocat', () => {
    randeaza(formular())
    expect(screen.getByRole('region', { name: 'Produsul' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Cantitatea și prețul' })).getByText('Alege întâi produsul.')).toBeInTheDocument()
    expect(salveaza(/^Salvează/).disabled).toBe(true)
  })

  it('pe telefon: doar pasul produsului', () => {
    mocks.desktop.value = false
    randeaza(formular())
    expect(screen.getByText('Ce ai cumpărat?')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Cantitatea și prețul' })).toBeNull()
  })
})

describe('Cheltuială pe o pagină (desktop)', () => {
  const formular = () => <CheltuialaStepForm kind="cheltuiala" open onOpenChange={() => undefined} todayIso="2026-06-10" parcele={[]} />

  it('categoria și suma sunt în pagină; „Salvează” e blocat fără sumă', async () => {
    const user = userEvent.setup()
    randeaza(formular())
    expect(screen.getByRole('region', { name: 'Categoria' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Suma' })).toBeInTheDocument()
    expect(salveaza(/^Salvează/).disabled).toBe(true)
    await user.click(within(screen.getByRole('region', { name: 'Categoria' })).getAllByRole('radio')[0]!)
    expect(salveaza(/^Salvează/).disabled).toBe(true)
    // Tastele fizice ajung în câmpul sumei (tastatura din aplicație nu se desenează pe desktop).
    await user.keyboard('120')
    await waitFor(() => expect(salveaza(/^Salvează/).disabled).toBe(false))
  })

  it('pe telefon: doar pasul categoriei', () => {
    mocks.desktop.value = false
    randeaza(formular())
    expect(screen.getByText('Pe ce ai dat banii?')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Suma' })).toBeNull()
  })
})

describe('Tratament pe o pagină (desktop)', () => {
  const formular = (plan: { linieId: string; sursa: string; onSarPeste: null } | null = null) => (
    <TratamentStepForm
      open
      onOpenChange={() => undefined}
      parcele={[{ id: 'p1', nume_parcela: 'Maravilla 1' } as never]}
      catalog={[]}
      aplicari={[]}
      todayIso="2026-06-10"
      initial={null}
      meteo={null}
      plan={plan}
    />
  )

  it('metoda, detaliile și ziua sunt în pagină; până la metodă, celelalte cer întâi metoda și „Salvează” e blocat', () => {
    randeaza(formular())
    expect(screen.getByRole('region', { name: 'Ce faci' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Unde și cu ce' })).getByText('Alege întâi ce faci.')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Când' })).getByText('Alege întâi ce faci.')).toBeInTheDocument()
    expect(salveaza(/^Salvează tratamentul|^Planifică/).disabled).toBe(true)
  })

  it('pe telefon: doar pasul metodei, fără secțiuni', () => {
    mocks.desktop.value = false
    randeaza(formular())
    expect(screen.queryByRole('region', { name: 'Unde și cu ce' })).toBeNull()
  })
})
