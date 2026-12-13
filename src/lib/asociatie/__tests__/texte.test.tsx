import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import MagazinLandingPage from '@/app/magazin/page'
import { Beta } from '@/components/landing/beta'

afterEach(() => vi.unstubAllEnvs())

describe('textele care pomenesc Asociația (promptul 47)', () => {
  it('oprită: nici rândul de pe prima pagină, nici butonul din /magazin', () => {
    vi.stubEnv('NEXT_PUBLIC_ASOCIATIE_ACTIVA', '')
    const { container } = render(
      <>
        <Beta />
        <MagazinLandingPage />
      </>,
    )
    expect(container.textContent).not.toMatch(/asocia|Bucovina/i)
    expect(screen.queryByRole('link', { name: /Gustă din Bucovina/ })).toBeNull()
  })

  it('pornită: revin amândouă', () => {
    vi.stubEnv('NEXT_PUBLIC_ASOCIATIE_ACTIVA', '1')
    render(
      <>
        <Beta />
        <MagazinLandingPage />
      </>,
    )
    expect(screen.getByText('Pentru asociații:')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Gustă din Bucovina/ }).getAttribute('href')).toBe('/magazin/asociatie')
  })
})
