import type { AnchorHTMLAttributes } from 'react'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { AcasaDesktop, type AcasaDesktopProps } from '@/components/acasa/AcasaDesktop'

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))

const baza: AcasaDesktopProps = {
  todayIso: '2026-08-15',
  proprietar: true,
  vede: { recoltari: true, comenzi: true, stocuri: true, parcele: true, tratamente: true, lucrari: true },
  comenzi: [],
  recoltari: [],
  vanzari: [],
  vanzariButasi: [],
  cheltuieli: [],
  parcele: [],
  aplicari: [],
  lucrari: [],
  stocKg: 12,
  culturi: [{ cheie: 'zmeur', nume: 'Zmeură', forma: 'f-sg', parcele: 1 } as never],
  meteoZile: null,
  faraLoc: true,
  deFacut: <p>De făcut azi</p>,
}

const placi = () => screen.getByRole('region', { name: 'Cifrele sezonului' }).textContent ?? ''

describe('Acasă pe desktop: banii doar la proprietar (promptul 35, §3)', () => {
  it('proprietarul vede venitul, de încasat și cheltuielile', () => {
    render(<AcasaDesktop {...baza} />)
    expect(placi()).toContain('Venit sezon')
    expect(placi()).toContain('De încasat')
    expect(placi()).toContain('Cheltuieli sezon')
  })

  it('operatorul nu vede nicio placă de bani, chiar dacă i s-ar da date', () => {
    render(
      <AcasaDesktop
        {...baza}
        proprietar={false}
        vede={{ recoltari: true, comenzi: true, stocuri: false, parcele: false, tratamente: false, lucrari: false }}
        vanzari={[{ id: 'v', data: '2026-08-01', cantitate_kg: 10, pret_lei_kg: 30, status_plata: 'neplatit' } as never]}
        cheltuieli={[{ id: 'c', data: '2026-08-01', suma_lei: 500, categorie: 'x' } as never]}
      />,
    )
    const text = placi()
    expect(text).not.toContain('Venit')
    expect(text).not.toContain('De încasat')
    expect(text).not.toContain('Cheltuieli')
    expect(text).not.toContain('lei')
    expect(text).toContain('Recoltat în sezon')
  })
})
