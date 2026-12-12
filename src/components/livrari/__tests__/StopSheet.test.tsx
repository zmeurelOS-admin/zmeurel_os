import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FarmMemberModuleAccess } from '@/lib/farm-members/access'

const stare = vi.hoisted(() => ({ memberRole: null as 'operator' | null, memberAccess: [] as unknown[] }))
const getDevicePosition = vi.hoisted(() => vi.fn(async () => ({ lat: 47.2, lng: 25.9, accuracyM: 8 })))

vi.mock('@/components/app/DashboardAuthContext', () => ({ useDashboardAuth: () => ({ farmName: 'Ferma', ...stare }) }))
vi.mock('@/components/comenzi/useComandaActions', () => ({ useComandaActions: () => ({}), invalidateDupaComanda: vi.fn() }))
vi.mock('@/lib/livrari/device', () => ({ getDevicePosition }))

import { StopSheet, type RouteStop } from '@/components/livrari/StopSheet'

const oprire = {
  comanda: { id: 'k1', client_id: 'c1', status: 'in_livrare', cantitate_kg: 10, pret_per_kg: 30, total: 300, order_kind: 'manual', created_at: '2026-12-12T10:00:00Z' },
  client: { id: 'c1', nume_client: 'Ion', telefon: null, adresa: 'Str. Mare 1' },
  name: 'Ion',
  location: null,
  position: 1,
} as unknown as RouteStop

const foaie = (memberRole: 'operator' | null, memberAccess: FarmMemberModuleAccess[]) => {
  Object.assign(stare, { memberRole, memberAccess })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StopSheet
        open
        onOpenChange={vi.fn()}
        stop={oprire}
        entry="livrat"
        todayIso="2026-12-13"
        canWrite
        hasLocatie
        hasPlataPartiala
        navApp="google"
        noAnswerTime={null}
        onCall={vi.fn()}
        onNoAnswer={vi.fn()}
        onMoveToEnd={vi.fn()}
      />
    </QueryClientProvider>,
  )
}

describe('„Salvează locația de aici” (promptul 46)', () => {
  beforeEach(() => getDevicePosition.mockClear())

  it('proprietarul și operatorul cu „Scrie” pe Clienți o au', async () => {
    foaie('operator', [{ module: 'livrari', level: 'write' }, { module: 'clienti', level: 'write' }])
    expect(await screen.findByText('Salvează locația de aici')).toBeInTheDocument()
    await waitFor(() => expect(getDevicePosition).toHaveBeenCalledTimes(1))
  })

  it('operatorul fără „Scrie” pe Clienți livrează, dar nu i se cere poziția', async () => {
    foaie('operator', [{ module: 'livrari', level: 'write' }, { module: 'clienti', level: 'read' }])
    expect(await screen.findByRole('button', { name: 'Da, livrat' })).toBeEnabled()
    expect(screen.queryByText('Salvează locația de aici')).toBeNull()
    expect(getDevicePosition).not.toHaveBeenCalled()
  })
})
