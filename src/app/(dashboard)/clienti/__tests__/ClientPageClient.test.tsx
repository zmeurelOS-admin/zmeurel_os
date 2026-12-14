import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AddActionProvider } from '@/contexts/AddActionContext'
import { QUERY_DEFAULT_OPTIONS } from '@/lib/query-defaults'

/** Promptul 49: mesajul WhatsApp îl schimbă doar proprietarul; operatorul îl trimite din fișa clientului. */
const stare = vi.hoisted(() => ({ memberRole: null as 'operator' | null, mesaj: 'Mesajul fermei' }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/clienti',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/lib/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))
vi.mock('@/lib/analytics/useTrackModuleView', () => ({ useTrackModuleView: () => undefined }))
vi.mock('@/components/app/DashboardAuthContext', () => ({ useDashboardAuth: () => ({ memberRole: stare.memberRole }) }))
vi.mock('@/components/clienti/ClientStepForm', () => ({ ClientStepForm: () => null }))
vi.mock('@/lib/supabase/queries/clienti', () => ({ getClienți: async () => [PATISERIE], deleteClienți: vi.fn() }))
vi.mock('@/lib/supabase/queries/comenzi', () => ({ getComenzi: async () => [] }))
vi.mock('@/lib/supabase/queries/vanzari', () => ({ getVanzari: async () => [] }))
vi.mock('@/lib/clienti/import', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/clienti/import')>()),
  getWhatsappMessage: async () => stare.mesaj,
  saveWhatsappMessage: async (text: string) => (stare.mesaj = text),
}))

import { ClientPageClient } from '@/app/(dashboard)/clienti/ClientPageClient'

const PATISERIE = { id: 'c1', id_client: 'C001', nume_client: 'Patiseria Dulce', telefon: '0740123456', tip: 'patiserie' } as never

let queryClient: QueryClient
const arata = () =>
  render(
    <QueryClientProvider client={queryClient}>
      <AddActionProvider>
        <ClientPageClient initialClienți={[PATISERIE]} googleSync={null} />
      </AddActionProvider>
    </QueryClientProvider>,
  )
const deschideMeniul = async () => {
  await userEvent.click(screen.getAllByRole('button', { name: /^Mai multe: import/ })[0])
  expect(await screen.findByText('Importă din fișier')).toBeInTheDocument()
}
const anuntul = async () => {
  await userEvent.click(screen.getByRole('button', { name: /Patiseria Dulce/ }))
  return screen.findByRole('link', { name: 'Trimite anunțul pe WhatsApp' })
}
const areTextul = (link: HTMLElement, text: string) =>
  waitFor(() => expect(link).toHaveAttribute('href', expect.stringContaining(`?text=${encodeURIComponent(text)}`)))

beforeEach(() => {
  stare.memberRole = null
  stare.mesaj = 'Mesajul fermei'
  queryClient = new QueryClient({ defaultOptions: QUERY_DEFAULT_OPTIONS })
})

describe('Clienți: mesajul WhatsApp', () => {
  it('operatorul nu vede editarea, dar trimite mesajul salvat din fișa clientului', async () => {
    stare.memberRole = 'operator'
    arata()
    await deschideMeniul()
    expect(screen.queryByText('Mesajul WhatsApp implicit')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /mesajul WhatsApp/i, hidden: true })).not.toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await areTextul(await anuntul(), 'Mesajul fermei')
  })

  it('proprietarul îl schimbă, iar mesajul nou rămâne și după ce pagina se redeschide', async () => {
    const pagina = arata()
    await deschideMeniul()
    await userEvent.click(screen.getByText('Mesajul WhatsApp implicit'))
    const camp = await screen.findByRole('textbox', { name: 'Mesaj' })
    expect(camp).toHaveValue('Mesajul fermei')
    await userEvent.clear(camp)
    await userEvent.type(camp, 'Avem afine azi!')
    await userEvent.click(screen.getByRole('button', { name: 'Salvează mesajul' }))
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Mesaj' })).not.toBeInTheDocument())

    pagina.unmount()
    arata()
    await areTextul(await anuntul(), 'Avem afine azi!')
  })
})
