// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * Migrarea registrului de încasări și plăți (promptul 43), citită ca text. Purtarea ei (livrări cu și fără antet,
 * plăți pe bucăți, corecturi, drepturi) se probează pe un Postgres gol: docs/redesign/registru/proba-43.mjs.
 */
const citeste = (cale: string) => readFileSync(join(process.cwd(), cale), 'utf8').replace(/\r\n/g, '\n')
const SQL = citeste('supabase/migrations/20261214100000_registru_incasari_plati.sql').replace(/--.*$/gm, '')
const ANULARE = citeste('docs/redesign/registru/anulare-43.sql').replace(/--.*$/gm, '')
const FUNCTII = [...SQL.matchAll(/create or replace function public\.(\w+)\s*\(([\s\S]*?)\$\$([\s\S]*?)\$\$/g)].map(([, nume, cap, corp]) => ({ nume, cap, corp }))
const functia = (nume: string) => FUNCTII.find((f) => f.nume === nume)!

describe('20261214100000_registru_incasari_plati.sql (promptul 43)', () => {
  it('e aditivă: nimic scos, niciun rând existent atins în afara triggerelor', () => {
    expect(SQL).not.toMatch(/drop (table|column|function|type)|truncate|alter column/i)
    const faraFunctii = SQL.replace(/\$\$[\s\S]*?\$\$/g, '')
    expect(faraFunctii).not.toMatch(/^\s*(insert into|update public|delete from)/im)
  })

  it('jurnalul se citește doar de proprietar și nu are nicio politică de scriere', () => {
    expect(SQL).toContain('alter table public.vanzari_incasari enable row level security;')
    expect(SQL.match(/create policy/g)).toHaveLength(1)
    expect(SQL).toMatch(/create policy vanzari_incasari_owner_select on public\.vanzari_incasari for select to authenticated\s+using \(tenant_id = \(select public\.current_tenant_id\(\)\) and public\.is_tenant_owner\(tenant_id\)\)/)
    expect(SQL).toContain('revoke all on table public.vanzari_incasari from anon, authenticated;')
    expect(SQL.match(/grant [\w, ]+ on table public\.vanzari_incasari to authenticated;/g)).toEqual(['grant select on table public.vanzari_incasari to authenticated;'])
    expect(SQL).toContain('revoke insert, update, delete on table public.vanzari_butasi_plati from authenticated;')
    expect(SQL).not.toMatch(/operator_can/)
  })

  it('orice funcție e retrasă de la public și anon; doar noteaza_incasare se poate chema, cu verificarea proprietarului', () => {
    for (const { nume } of FUNCTII) expect(SQL).toMatch(new RegExp(`revoke execute on function public\\.${nume}\\([^;]*\\) from public, anon`))
    expect([...SQL.matchAll(/grant execute on function public\.(\w+)\([^;]*\) to authenticated/g)].map((m) => m[1])).toEqual(['noteaza_incasare'])
    const corp = functia('noteaza_incasare').corp
    expect(corp.indexOf('is_tenant_owner(v_tenant)')).toBeLessThan(corp.indexOf('select * into'))
    for (const f of FUNCTII.filter((f) => /security definer/.test(f.cap))) expect(f.cap).toContain("set search_path to 'public'")
  })

  it('antetul: doar cash / transfer / card; orice altceva, și orice eroare, lasă metoda goală', () => {
    const corp = functia('metoda_din_antet').corp
    expect(corp).toContain("return case when v in ('cash','transfer','card') then v end;")
    expect(corp).toMatch(/exception when others then\s+return null;/)
  })

  it('triggerele nu opresc niciodată o livrare sau o încasare', () => {
    for (const nume of ['vanzari_jurnal_incasari', 'vanzari_butasi_plati_inainte', 'vanzari_butasi_jurnal']) {
      expect(functia(nume).corp).toMatch(/exception when others then\s+raise warning/)
    }
  })

  it('anularea scoate tot ce a adus migrarea, în afara coloanelor', () => {
    for (const { nume } of FUNCTII) expect(ANULARE).toContain(`drop function if exists public.${nume}(`)
    for (const [, nume] of SQL.matchAll(/create trigger (\w+)/g)) expect(ANULARE).toContain(`drop trigger if exists ${nume}`)
    expect(ANULARE).toContain('drop table if exists public.vanzari_incasari;')
    expect(ANULARE).not.toMatch(/drop column/)
  })
})
