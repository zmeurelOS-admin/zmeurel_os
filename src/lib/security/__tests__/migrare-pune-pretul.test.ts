// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * Migrarea „Ai primit banii?” (promptul 41), citită ca text: `corecteaza_pret_vanzare` primește `p_primit`, iar în afara
 * liniilor marcate `-- 41:` corpul e exact cel din producție.
 */
const SQL = readFileSync(join(process.cwd(), 'supabase/migrations/20261212130000_pune_pretul_plata.sql'), 'utf8').replace(/\r\n/g, '\n')
const FARA_COMENTARII = SQL.replace(/--.*$/gm, '')

/** `md5(prosrc)` din baza de producție, 12.12.2026 (doar citire). */
const MD5_PRODUCTIE = '4a42fb1f9571782a88bcfaff1fc6b259'

const FUNCTII = [...SQL.matchAll(/create or replace function public\.(\w+)\s*\(([\s\S]*?)as \$function\$([\s\S]*?)\$function\$/gi)]
const [, nume, cap, corp] = FUNCTII[0] ?? []
const liniiNoi = (corp ?? '').split('\n').filter((linie) => linie.includes('-- 41:'))

describe('20261212130000_pune_pretul_plata.sql (promptul 41, §1)', () => {
  it('definește doar corecteaza_pret_vanzare, cu p_primit opțional', () => {
    expect(FUNCTII).toHaveLength(1)
    expect(nume).toBe('corecteaza_pret_vanzare')
    expect(cap).toMatch(/p_vanzare_id uuid, p_pret numeric, p_primit boolean default null\)/)
    expect(cap).toMatch(/security definer/i)
    expect(cap).toMatch(/set search_path to 'public'/i)
  })

  it('fără liniile marcate e exact corpul din producție', () => {
    const dinainte = corp.split('\n').filter((linie) => !linie.includes('-- 41:')).join('\n')
    expect(createHash('md5').update(dinainte).digest('hex')).toBe(MD5_PRODUCTIE)
    expect(liniiNoi.length).toBeGreaterThan(0)
  })

  it('liniile noi ating doar starea și ziua plății; avansul rămâne cum e', () => {
    const cod = liniiNoi.map((linie) => linie.replace(/--.*$/, '')).join('\n')
    expect(cod).toMatch(/status_plata = case when p_primit then 'platit' when not p_primit then 'neplatit' else status_plata end/)
    expect(cod).toMatch(/else data_incasare\s+end/)
    expect(cod).not.toMatch(/suma_incasata_partial_lei|data_incasare_partiala|plati_aplicate/)
    expect([...cod.matchAll(/, (\w+) = case/g)].map((m) => m[1])).toEqual(['status_plata', 'data_incasare'])
  })

  it('prețul și plata se scriu în același update, după verificarea proprietarului', () => {
    const cod = corp.replace(/--.*$/gm, '')
    expect(cod.match(/update public\.vanzari/g)).toHaveLength(1)
    const verificare = cod.indexOf('if not public.is_tenant_owner(v_tenant) then')
    expect(verificare).toBeGreaterThan(0)
    expect(cod.indexOf('update public.vanzari')).toBeGreaterThan(verificare)
  })

  it('varianta veche iese înaintea celei noi: două variante ar face ambiguu apelul cu doi parametri', () => {
    const drop = FARA_COMENTARII.indexOf('drop function if exists public.corecteaza_pret_vanzare(uuid, numeric);')
    expect(drop).toBeGreaterThan(0)
    expect(FARA_COMENTARII.indexOf('create or replace function')).toBeGreaterThan(drop)
    expect(FARA_COMENTARII.match(/drop function/gi)).toHaveLength(1)
  })

  it('drepturile: revoke de la public și anon, grant pentru authenticated și service_role', () => {
    const semnatura = 'public\\.corecteaza_pret_vanzare\\(uuid, numeric, boolean\\)'
    expect(FARA_COMENTARII).toMatch(new RegExp(`revoke execute on function ${semnatura} from public, anon;`))
    expect(FARA_COMENTARII).toMatch(new RegExp(`grant execute on function ${semnatura} to authenticated, service_role;`))
    expect(FARA_COMENTARII).not.toMatch(/grant[^;]*\bto\b[^;]*\b(public|anon)\b/i)
  })

  it('o singură tranzacție, fără scrieri de date la aplicare', () => {
    const inAfara = FARA_COMENTARII.replace(/\$function\$[\s\S]*?\$function\$/g, '').trim()
    expect(inAfara.startsWith('begin;')).toBe(true)
    expect(inAfara.endsWith('commit;')).toBe(true)
    expect(inAfara).not.toMatch(/^\s*(update|delete from|insert into|truncate|alter table|drop table)\b/im)
  })
})
