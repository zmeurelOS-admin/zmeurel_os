/* @vitest-environment node */
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { DOMENII_DEMO } from '@/lib/auth/domenii-ascunse'

const SQL = readFileSync(path.resolve(process.cwd(), 'supabase/migrations/20270101110000_cifre_fara_demo.sql'), 'utf8')

describe('migrarea cifrelor fără demo (promptul 54)', () => {
  it('domeniile din SQL sunt cele demo din aplicație, plus example.test', () => {
    const grup = /~ '@\(([^)]+)\)\$'/.exec(SQL)?.[1] ?? ''
    const domenii = grup.split('|').map((d) => d.replace(/\\/g, ''))
    expect(domenii.sort()).toEqual([...DOMENII_DEMO.map((d) => d.replace(/^@/, '')), 'example.test'].sort())
  })

  it('nu scrie în tenants și nu dă funcțiile la anon sau authenticated', () => {
    expect(SQL).not.toMatch(/update\s+public\.tenants|insert\s+into\s+public\.tenants|delete\s+from/i)
    expect(SQL).not.toMatch(/grant execute on function public\.(email_de_proba|statistica_numarate)[^;]*\b(anon|authenticated)\b/i)
  })
})
