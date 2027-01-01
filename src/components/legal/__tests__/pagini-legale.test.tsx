import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { MentiuneTermeni } from '@/components/legal/MentiuneTermeni'
import { TextConfidentialitate } from '@/components/legal/TextConfidentialitate'
import { TextTermeni } from '@/components/legal/TextTermeni'
import { OPERATOR } from '@/lib/brand'

vi.mock('next/navigation', () => ({ usePathname: () => '/termeni' }))

const OP = { denumire: 'Ferma Exemplu SRL', cui: 'RO123', sediu: 'Str. Exemplu 1' }
const AVERTIZARE = 'Datele operatorului se completează înainte de ieșirea din beta'

describe.each([
  ['Termeni', TextTermeni],
  ['Confidențialitate', TextConfidentialitate],
])('%s (promptul 50)', (_nume, Text) => {
  it('fără operator: avertizarea se vede și nu mai există „în construcție”', () => {
    const { container } = render(<Text operator={null} />)
    expect(screen.getByText(AVERTIZARE)).toBeTruthy()
    expect(container.textContent).not.toMatch(/în construcție/i)
  })

  it('cu operator: datele lui, fără avertizare', () => {
    render(<Text operator={OP} />)
    expect(screen.queryByText(AVERTIZARE)).toBeNull()
    expect(screen.getByText(/Ferma Exemplu SRL/)).toBeTruthy()
  })
})

describe('textele', () => {
  it('operatorul nu e inventat', () => {
    expect(OPERATOR).toBeNull()
  })

  it('termenul conversațiilor AI e scris (cronul îl respectă); pentru demo nu promite niciunul', () => {
    const { container } = render(<TextConfidentialitate operator={null} />)
    const text = container.textContent ?? ''
    expect(text).toContain('Conversațiile cu asistentul AI: se șterg după 90 de zile.')
    expect(text).not.toMatch(/90 de zile[^.]*demo|demo[^.]*(90 de zile|după o zi|24 de ore)/i)
  })

  it('numărarea vizitelor: interes legitim, un singur buton, nimic despre acord', () => {
    const { container } = render(<TextConfidentialitate operator={null} />)
    const text = container.textContent ?? ''
    expect(text).toContain('interesul nostru legitim. Te poți opune cu un buton')
    expect(text).not.toMatch(/acord|accept|facebook|\bMeta\b/i)
    expect(screen.getAllByRole('button').map((buton) => buton.textContent)).toEqual(['Nu mă număra'])
  })

  it('mențiunea de la contul nou duce la ambele pagini', () => {
    render(<MentiuneTermeni />)
    expect(screen.getByRole('link', { name: 'Termenii' }).getAttribute('href')).toBe('/termeni')
    expect(screen.getByRole('link', { name: 'Confidențialitatea' }).getAttribute('href')).toBe('/confidentialitate')
  })
})
