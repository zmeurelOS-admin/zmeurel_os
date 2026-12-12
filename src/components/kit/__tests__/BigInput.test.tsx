import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { BigInput } from '@/components/kit'

describe('BigInput: unitatea din dreapta (promptul 41, §3)', () => {
  it('stă la 16 px de chenar, nu la 4 ca un buton, și nu se suprapune cu ce se scrie', () => {
    render(<BigInput label="Preț (lei pe kilogram)" unit="lei/kg" defaultValue="30" />)
    const unitate = screen.getByText('lei/kg')
    expect(unitate.className).toMatch(/(^| )right-4( |$)/)
    expect(unitate.className).not.toMatch(/(^| )right-1( |$)/)
    expect(unitate.className).toContain('pointer-events-none')
    const camp = screen.getByLabelText('Preț (lei pe kilogram)')
    expect(camp.className).toMatch(/(^| )pr-20( |$)/)
    expect(camp.className).not.toMatch(/(^| )pr-14( |$)/)
  })

  it('o unitate scurtă lasă mai mult loc câmpului; fără unitate nu e rezervat nimic', () => {
    render(
      <>
        <BigInput label="Câte kg" unit="kg" />
        <BigInput label="Nume" />
      </>,
    )
    expect(screen.getByLabelText('Câte kg').className).toMatch(/(^| )pr-14( |$)/)
    expect(screen.getByLabelText('Nume').className).not.toMatch(/(^| )pr-(14|20)( |$)/)
  })
})
