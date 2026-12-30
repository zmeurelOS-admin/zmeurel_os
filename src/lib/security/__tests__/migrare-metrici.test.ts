// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Promptul 52, §2: migrarea metricilor schimbă doar garda funcției din producție. */
const SQL = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261231100000_metrici_garda_service_role.sql'),
  'utf8',
).replace(/\r\n/g, '\n')

/** md5 al `prosrc` din producție, citit la 30.12.2026. */
const MD5_PRODUCTIE = '781c767f9c1a759770671a81378dc03e'
const md5 = (text: string) => createHash('md5').update(text).digest('hex')
const corp = SQL.split('as $function$')[1].split('$function$;')[0]

describe('migrarea gărzii de la metrici', () => {
  it('fără liniile „-- 52:”, corpul e exact cel din producție', () => {
    const vechi = corp.replace(
      /^ {2}if auth\.role\(\).*-- 52:.*\n.*-- 52:.*\n/m,
      '  if auth.uid() is null or not public.is_superadmin(auth.uid()) then\n',
    )
    expect(vechi).not.toBe(corp)
    expect(md5(vechi)).toBe(MD5_PRODUCTIE)
  })

  it('md5-ul corpului nou e printre cele acceptate, deci se poate rula de două ori', () => {
    expect(SQL).toContain(`'${md5(corp)}'`)
    expect(SQL).toContain(`'${MD5_PRODUCTIE}'`)
  })

  it('doar service_role o poate chema', () => {
    expect(SQL).toContain('revoke execute on function public.refresh_tenant_metrics_daily(date) from public, anon, authenticated;')
    expect(SQL).toContain('grant execute on function public.refresh_tenant_metrics_daily(date) to service_role;')
    expect(SQL).not.toMatch(/grant execute[^;]*to[^;]*authenticated/)
  })

  it('nu atinge rânduri în afara celor scrise de funcție', () => {
    expect(SQL.replace(/--.*$/gm, '')).not.toMatch(/\b(delete from|truncate|update public\.)/i)
  })
})
