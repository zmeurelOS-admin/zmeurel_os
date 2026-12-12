// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * Livrările care aleg singure starea plății nu se cheamă cu sesiunea unui utilizator (promptul 39 și 42, §2). Testul
 * citește migrările ca text: de la `20261213120000` încolo, niciuna nu redă dreptul.
 */
const DOSAR = join(process.cwd(), 'supabase/migrations')
const MIGRAREA = '20261213120000_livrare_magazin_fara_authenticated.sql'
const FUNCTII = ['deliver_order_atomic', 'deliver_shop_order_atomic', 'deliver_shop_order_atomic_partial'] as const

const citeste = (fisier: string) => readFileSync(join(DOSAR, fisier), 'utf8').replace(/\r\n/g, '\n').replace(/--.*$/gm, '')

/** Ce ar reda dreptul cuiva din afara serverului. Listă goală = în regulă. */
function abateri(sql: string): string[] {
  const gasite: string[] = []
  for (const [instructiune] of sql.matchAll(/\bgrant\b[^;]*;/gi)) {
    if (!/\bto\b[^;]*\b(public|anon|authenticated)\b/i.test(instructiune)) continue
    if (/\ball\s+(functions|routines)\s+in\s+schema\b/i.test(instructiune) && /\b(execute|all)\b/i.test(instructiune)) gasite.push('grant pe toate funcțiile')
    for (const nume of FUNCTII) if (new RegExp(`\\b${nume}\\b`, 'i').test(instructiune)) gasite.push(`grant ${nume}`)
  }
  for (const nume of FUNCTII) {
    if (new RegExp(`\\b(drop|alter)\\s+(function|routine)\\b[^;]*\\b${nume}\\b`, 'i').test(sql)) gasite.push(`drop / alter ${nume}`)
    // O funcție creată din nou (sau cu altă semnătură) primește implicit EXECUTE pentru `authenticated`.
    const creata = new RegExp(`\\bcreate\\s+(or\\s+replace\\s+)?function\\s+(public\\.)?"?${nume}"?\\s*\\(`, 'i').exec(sql)
    if (creata) {
      const dupa = sql.slice(creata.index)
      if (!new RegExp(`\\brevoke\\b[^;]*\\b${nume}\\b[^;]*\\bfrom\\b[^;]*\\bauthenticated\\b`, 'i').test(dupa)) gasite.push(`create ${nume} fără revoke`)
    }
  }
  return gasite
}

describe('livrările magazinului nu se cheamă cu sesiunea unui utilizator (promptul 42, §2)', () => {
  it('migrarea ia dreptul de la public, anon și authenticated, cu semnăturile din producție', () => {
    const sql = citeste(MIGRAREA)
    for (const semnatura of ['deliver_shop_order_atomic(uuid, text)', 'deliver_shop_order_atomic_partial(uuid, numeric, text, date)']) {
      expect(sql).toContain(`revoke execute on function public.${semnatura} from public, anon, authenticated;`)
    }
    expect(sql).not.toMatch(/\b(grant|drop|create|delete|update|insert|truncate)\b/i)
  })

  const deAcum = readdirSync(DOSAR).filter((fisier) => fisier.endsWith('.sql') && fisier >= MIGRAREA)
  it.each(deAcum)('%s nu redă dreptul', (fisier) => {
    expect(abateri(citeste(fisier))).toEqual([])
  })

  it.each([
    ['grant execute on function public.deliver_order_atomic(uuid, numeric, text, date) to authenticated;', 'grant deliver_order_atomic'],
    ['grant execute on function public.deliver_shop_order_atomic(uuid, text) to authenticated, service_role;', 'grant deliver_shop_order_atomic'],
    ['grant execute on all functions in schema public to authenticated;', 'grant pe toate funcțiile'],
    ['drop function public.deliver_shop_order_atomic_partial(uuid, numeric, text, date);', 'drop / alter deliver_shop_order_atomic_partial'],
    ['create or replace function public.deliver_shop_order_atomic(p uuid) returns jsonb as $f$ select 1 $f$ language sql;', 'create deliver_shop_order_atomic fără revoke'],
  ])('testul prinde: %s', (sql, asteptat) => {
    expect(abateri(sql)).toEqual([asteptat])
  })

  it('nu se plânge de service_role', () => {
    expect(abateri('grant execute on function public.deliver_order_atomic(uuid, numeric, text, date) to service_role;')).toEqual([])
  })
})
