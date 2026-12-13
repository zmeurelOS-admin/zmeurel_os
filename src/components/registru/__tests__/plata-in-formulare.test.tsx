import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  rol: { value: null as string | null },
  migrat: { value: true },
  rpc: vi.fn(),
  antete: [] as Array<[string, string]>,
  createCheltuiala: vi.fn(),
  updateCheltuiala: vi.fn(),
  citesteNota: vi.fn(),
  noteazaIncasare: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('@/lib/ui/useEsteDesktop', () => ({ useEsteDesktop: () => false }))
vi.mock('@/lib/analytics/trackEvent', () => ({ trackEvent: vi.fn() }))
vi.mock('@/lib/analytics/track', () => ({ track: vi.fn() }))
vi.mock('@/lib/ui/toast', () => ({ toast: { error: mocks.toastError, success: vi.fn() } }))
vi.mock('@/lib/supabase/client', () => ({ getSupabase: () => ({ rpc: mocks.rpc }) }))
vi.mock('@/lib/schema-features', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useSchemaFeatures: () => ({ registruIncasari: mocks.migrat.value }),
}))
vi.mock('@/components/app/DashboardAuthContext', () => ({ useDashboardAuth: () => ({ userId: 'u1', memberRole: mocks.rol.value, memberAccess: [] }) }))
vi.mock('@/lib/supabase/queries/cheltuieli', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  createCheltuiala: mocks.createCheltuiala,
  updateCheltuiala: mocks.updateCheltuiala,
  getFrequentCheltuieliSuppliers: vi.fn().mockResolvedValue([]),
}))
vi.mock('@/lib/supabase/queries/investitii', () => ({ createInvestitie: vi.fn(), updateInvestitie: vi.fn() }))
vi.mock('@/lib/supabase/queries/registru', () => ({ citesteNota: mocks.citesteNota, noteazaIncasare: mocks.noteazaIncasare }))

import { CheltuialaStepForm } from '@/components/cheltuieli/CheltuialaStepForm'
import { usePlataIncasata } from '@/components/registru/usePlataIncasata'
import { deliverComanda, markComandaIncasata } from '@/lib/supabase/queries/comenzi'
import { adaugaPlataVanzare } from '@/lib/supabase/queries/vanzari'

/** O cerere ca a lui postgrest-js: se așteaptă, iar `setHeader` ține minte antetul. */
const cerere = (data: unknown) => {
  const promisiune = Promise.resolve({ data, error: null })
  return Object.assign(promisiune, {
    setHeader(nume: string, valoare: string) {
      mocks.antete.push([nume, valoare])
      return this
    },
  })
}

beforeEach(() => {
  localStorage.clear()
  mocks.rol.value = null
  mocks.migrat.value = true
  mocks.antete.length = 0
  mocks.createCheltuiala.mockReset().mockResolvedValue({ id: 'c1' })
  mocks.updateCheltuiala.mockReset().mockResolvedValue({ id: 'c1' })
  mocks.citesteNota.mockReset()
  mocks.noteazaIncasare.mockReset().mockResolvedValue(undefined)
  mocks.toastError.mockReset()
})
afterEach(cleanup)

describe('metoda pleacă prin antet, pe apelul care notează banii', () => {
  it('cu metodă, antetul `x-caiet-metoda`; fără, cererea de dinainte', async () => {
    mocks.rpc.mockImplementation(() => cerere({ id: 'v1' }))
    await adaugaPlataVanzare({ vanzareId: 'v1', sumaLei: 50, dataIso: '2026-12-13', plataId: 'p1', metoda: 'transfer' })
    await markComandaIncasata('k1', 'cash')
    expect(mocks.antete).toEqual([
      ['x-caiet-metoda', 'transfer'],
      ['x-caiet-metoda', 'cash'],
    ])
    mocks.antete.length = 0
    await adaugaPlataVanzare({ vanzareId: 'v1', sumaLei: 50, dataIso: '2026-12-13', plataId: 'p1' })
    await markComandaIncasata('k1', null)
    expect(mocks.antete).toEqual([])
    // Argumentele funcției SQL nu s-au schimbat.
    expect(mocks.rpc).toHaveBeenLastCalledWith('mark_comanda_incasata', { p_comanda_id: 'k1' })
  })

  it('livrarea merge și când cererea nu știe de antete', async () => {
    mocks.rpc.mockResolvedValue({ data: { delivered_order: { id: 'k1' }, vanzare: { id: 'v1' }, remaining_order: null, deducted_stock_kg: 2 }, error: null })
    const rezultat = await deliverComanda({ comandaId: 'k1', cantitateLivrataKg: 2, statusPlata: 'platit', metoda: 'cash' })
    expect(rezultat.vanzare.id).toBe('v1')
  })
})

function Incasare({ dupa }: { dupa?: () => void }) {
  const nota = usePlataIncasata('v1')
  return (
    <>
      {nota.campuri}
      <p>metoda: {nota.metoda ?? 'fără'}</p>
      <button type="button" onClick={() => void nota.dupaIncasare({ sursa: 'vanzare', sursaId: 'v1', data: '2026-12-13' }).then(dupa)}>
        Încasează
      </button>
    </>
  )
}

describe('metoda și documentul la „Încasează”', () => {
  it('se notează pe încasare și metoda se ține minte', async () => {
    const user = userEvent.setup()
    render(<Incasare />)
    await user.click(screen.getByRole('button', { name: /cum a plătit și documentul/ }))
    await user.click(screen.getByRole('radio', { name: 'Card / transfer' }))
    await user.click(screen.getByRole('radio', { name: 'Factură' }))
    await user.type(screen.getByLabelText('Numărul'), '12')
    await user.click(screen.getByRole('button', { name: 'Încasează' }))
    await waitFor(() =>
      expect(mocks.noteazaIncasare).toHaveBeenCalledWith({ sursa: 'vanzare', sursaId: 'v1', data: '2026-12-13', metoda: 'transfer', documentTip: 'factura', documentNr: '12' }),
    )
    expect(localStorage.getItem('caiet_metoda_plata_u1')).toBe('transfer')
    expect(screen.getByText('metoda: transfer')).toBeInTheDocument()
  })

  it('fără document nu pleacă a doua cerere', async () => {
    const dupa = vi.fn()
    render(<Incasare dupa={dupa} />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Încasează' }))
    await waitFor(() => expect(dupa).toHaveBeenCalled())
    expect(mocks.noteazaIncasare).not.toHaveBeenCalled()
  })

  it('documentul care nu se scrie nu strică încasarea: se spune', async () => {
    mocks.noteazaIncasare.mockRejectedValue(new Error('rețea'))
    const user = userEvent.setup()
    const dupa = vi.fn()
    render(<Incasare dupa={dupa} />)
    await user.click(screen.getByRole('button', { name: /cum a plătit și documentul/ }))
    await user.click(screen.getByRole('radio', { name: 'Bon' }))
    await user.click(screen.getByRole('button', { name: 'Încasează' }))
    await waitFor(() => expect(dupa).toHaveBeenCalled())
    expect(mocks.toastError).toHaveBeenCalledWith(expect.stringContaining('Banii s-au notat, documentul nu'))
  })

  it('operatorul nu vede nimic, iar fără migrare câmpurile lipsesc', () => {
    localStorage.setItem('caiet_metoda_plata_u1', 'cash')
    mocks.rol.value = 'operator'
    const { unmount } = render(<Incasare />)
    expect(screen.queryByRole('button', { name: /document/ })).toBeNull()
    expect(screen.getByText('metoda: fără')).toBeInTheDocument()
    unmount()
    mocks.rol.value = null
    mocks.migrat.value = false
    render(<Incasare />)
    expect(screen.queryByRole('button', { name: /document/ })).toBeNull()
  })
})

describe('cheltuiala cu metodă și document', () => {
  const randeaza = (editing: object | null = null) =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CheltuialaStepForm
          kind="cheltuiala"
          open
          onOpenChange={() => undefined}
          todayIso="2026-12-13"
          parcele={[]}
          prefill={editing ? null : { suma: '100', data: '2026-12-13', categorie: 'Electricitate', descriere: '' }}
          editing={editing as never}
        />
      </QueryClientProvider>,
    )

  it('rândul nou pornește cu ultima metodă și trimite ce s-a ales', async () => {
    localStorage.setItem('caiet_metoda_plata_u1', 'cash')
    const user = userEvent.setup()
    randeaza()
    await user.click(screen.getByRole('button', { name: /Plata și documentul: Cash/ }))
    await user.click(screen.getByRole('radio', { name: 'Bon' }))
    await user.type(screen.getByLabelText('Numărul'), '77')
    await user.click(screen.getByRole('button', { name: 'Gata' }))
    expect(screen.getByText('Cash · Bon nr. 77')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Salvează 100/ }))
    await waitFor(() => expect(mocks.createCheltuiala).toHaveBeenCalledWith(expect.objectContaining({ metoda_plata: 'cash', document_tip: 'bon', document_nr: '77' })))
  })

  it('fără migrare formularul și cererea sunt ca înainte', async () => {
    mocks.migrat.value = false
    const user = userEvent.setup()
    randeaza()
    expect(screen.queryByRole('button', { name: /documentul/ })).toBeNull()
    await user.click(screen.getByRole('button', { name: /^Salvează 100/ }))
    await waitFor(() => expect(mocks.createCheltuiala).toHaveBeenCalled())
    for (const coloana of ['metoda_plata', 'document_tip', 'document_nr']) expect(mocks.createCheltuiala.mock.calls[0][0]).not.toHaveProperty(coloana)
  })

  it('la editare arată ce e în bază și nu atinge nota neschimbată', async () => {
    mocks.citesteNota.mockResolvedValue({ metoda: 'transfer', documentTip: 'factura', documentNr: '9' })
    const user = userEvent.setup()
    randeaza({ id: 'c1', data: '2026-12-10', categorie: 'Electricitate', suma_lei: 100, furnizor: '', descriere: '', document_url: null, client_sync_id: 'k' })
    expect(await screen.findByText('Card / transfer · Factură nr. 9')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Salvează modificările/ }))
    await waitFor(() => expect(mocks.updateCheltuiala).toHaveBeenCalled())
    expect(mocks.updateCheltuiala.mock.calls[0][1]).not.toHaveProperty('metoda_plata')
  })
})
