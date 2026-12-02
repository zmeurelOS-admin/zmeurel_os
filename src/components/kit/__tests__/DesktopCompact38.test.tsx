import { readFileSync } from 'node:fs'
import path from 'node:path'

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectTrigger, SelectValue } from '@/components/ui/select'

/**
 * Promptul 38, grupul G: în Asociație și în Admin, controalele shadcn vechi trec la mărimile de desktop de la
 * 1024 px, doar sub `data-desktop-compact` (pus de cele două layout-uri). Regulile stau în `globals.css`, într-un
 * `@media (min-width: 1024px)`; aici verificăm că atributele pe care le țintesc există și că regulile sunt acolo.
 */

const css = readFileSync(path.join(process.cwd(), 'src/app/globals.css'), 'utf8')

/** Blocul `@media (min-width: 1024px)` care conține regulile pentru `data-desktop-compact`. */
function blocDesktopCompact(): string {
  const start = css.indexOf('[data-desktop-compact]')
  expect(start).toBeGreaterThan(-1)
  const media = css.lastIndexOf('@media (min-width: 1024px)', start)
  expect(media).toBeGreaterThan(-1)
  return css.slice(media, css.indexOf('\n}\n', start))
}

describe('Asociația și Admin: controalele vechi pe desktop', () => {
  it('butoanele, câmpurile și selectoarele poartă atributele țintite de reguli', () => {
    render(
      <>
        <Button>Salvează</Button>
        <Button size="sm">Mic</Button>
        <Button size="icon" aria-label="Închide" />
        <Input aria-label="Nume" />
        <Select>
          <SelectTrigger aria-label="Status">
            <SelectValue placeholder="Toate" />
          </SelectTrigger>
        </Select>
      </>,
    )
    expect(screen.getByRole('button', { name: 'Salvează' })).toHaveAttribute('data-size', 'default')
    expect(screen.getByRole('button', { name: 'Mic' })).toHaveAttribute('data-size', 'sm')
    expect(screen.getByRole('button', { name: 'Închide' })).toHaveAttribute('data-size', 'icon')
    expect(screen.getByRole('textbox', { name: 'Nume' })).toHaveAttribute('data-slot', 'input')
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveAttribute('data-slot', 'select-trigger')
  })

  it('regulile sunt doar de la 1024 px și duc controalele la 32 px, cu textul de 13.5 px', () => {
    const bloc = blocDesktopCompact()
    expect(bloc).toContain("[data-desktop-compact] [data-slot='button']:is([data-size='default'], [data-size='sm'], [data-size='lg'])")
    expect(bloc).toContain("[data-desktop-compact] :is([data-slot='input'], [data-slot='select-trigger'])")
    expect(bloc.match(/height: var\(--d-h-control\)/g)?.length).toBeGreaterThanOrEqual(3)
    expect(bloc).toContain('font-size: var(--d-fs-baza)')
  })

  it('layout-urile Asociației și Admin pun `data-desktop-compact` fără să schimbe așezarea (`contents`)', () => {
    for (const fisier of ['src/app/(dashboard)/asociatie/layout.tsx', 'src/app/(dashboard)/admin/layout.tsx']) {
      const sursa = readFileSync(path.join(process.cwd(), fisier), 'utf8')
      expect(sursa).toContain('<div data-desktop-compact="" className="contents">')
    }
  })
})
