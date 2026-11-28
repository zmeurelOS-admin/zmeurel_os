import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DashboardAuthProvider } from '@/components/app/DashboardAuthContext'
import { useDemoBannerVisible } from '@/hooks/useDemoBannerVisible'

function Harness() {
  return <p>{useDemoBannerVisible() ? 'banner' : 'fără banner'}</p>
}

function randeaza(email: string | null) {
  render(
    <DashboardAuthProvider
      value={{ userId: 'u', email, isSuperAdmin: false, tenantId: null, associationShopApproved: false, associationRole: null, farmName: null }}
    >
      <Harness />
    </DashboardAuthProvider>,
  )
  act(() => {
    vi.runAllTimers()
  })
}

// Promptul 36, §B2: bannerul demo apare pe ambele domenii demo (cel vechi, scris intenționat, și cel nou).
describe('useDemoBannerVisible pe domeniile demo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    sessionStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it.each(['guest+abc@demo.caietulfermei.local', 'guest+abc@demo.zmeurel.local', ' Guest+ABC@Demo.CaietulFermei.Local '])(
    'apare pentru %s',
    (email) => {
      randeaza(email)
      expect(screen.getByText('banner')).toBeInTheDocument()
    },
  )

  it.each(['ion@gmail.com', 'demo.caietulfermei.local@gmail.com', 'op-1@operator.caietulfermei.local', null])(
    'nu apare pentru %s',
    (email) => {
      randeaza(email)
      expect(screen.getByText('fără banner')).toBeInTheDocument()
    },
  )
})
