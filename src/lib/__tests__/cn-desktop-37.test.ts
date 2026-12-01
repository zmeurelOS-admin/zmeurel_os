import { describe, expect, it } from 'vitest'

import { cn } from '@/lib/utils'

describe('cn și clasele de desktop (promptul 37)', () => {
  it('`text-d-*` sunt mărimi de text: nu se pierd lângă o culoare de text', () => {
    expect(cn('text-d-baza', 'text-fg')).toBe('text-d-baza text-fg')
    expect(cn('text-d-secundar font-semibold', 'text-fg-muted')).toBe('text-d-secundar font-semibold text-fg-muted')
  })

  it('o mărime de desktop o înlocuiește pe alta; înălțimile și razele de desktop se înlocuiesc ca celelalte', () => {
    expect(cn('text-d-baza', 'text-d-eticheta')).toBe('text-d-eticheta')
    expect(cn('h-d-control', 'h-8')).toBe('h-8')
    expect(cn('rounded-d', 'rounded-box')).toBe('rounded-box')
  })
})
