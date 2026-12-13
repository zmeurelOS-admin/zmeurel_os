// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/** Migrarea promptului 44, citită ca text: doar adaugă, iar parcela unei cheltuieli e a aceleiași ferme. */
const SQL = readFileSync(
  join(process.cwd(), 'supabase/migrations/20261215100000_estimare_si_cheltuieli_pe_parcela.sql'),
  'utf8',
).replace(/\r\n/g, '\n')
const COD = SQL.replace(/--.*$/gm, '')

describe('migrarea estimării și a parcelei pe cheltuieli', () => {
  it('doar adaugă: nu șterge și nu schimbă rânduri, coloane sau politici', () => {
    expect(COD).not.toMatch(/\b(delete\s+from|truncate|update\s+public\.|insert\s+into)\b/i)
    expect(COD).not.toMatch(/drop\s+(table|column|policy)/i)
    expect(COD).not.toMatch(/(create|alter)\s+policy/i)
    expect(SQL).toContain('NEAPLICATĂ la scriere')
  })

  it('parcela cheltuielii rămâne la ștergerea parcelei și e verificată pe fermă', () => {
    expect(COD).toContain('parcela_id uuid null references public.parcele(id) on delete set null')
    expect(COD).toContain('p.id = new.parcela_id and p.tenant_id = new.tenant_id')
    expect(COD).toContain("raise exception 'PARCELA_ALTA_FERMA'")
    expect(COD).toMatch(/before insert or update of parcela_id on public\.cheltuieli_diverse/)
  })

  it('funcția triggerului: search_path gol, fără SECURITY DEFINER', () => {
    const functia = /create or replace function public\.cheltuieli_verifica_parcela[\s\S]*?\$\$;/.exec(COD)?.[0] ?? ''
    expect(functia).toContain("set search_path = ''")
    expect(functia).not.toMatch(/security\s+definer/i)
  })

  it('triggerul rulează după cel care pune `tenant_id` (ordinea alfabetică)', () => {
    const nume = /create trigger (\w+)\s+before insert or update of parcela_id/.exec(COD)?.[1] ?? ''
    expect(nume > 'set_tenant_id_before_insert_cheltuieli').toBe(true)
  })

  it('estimarea e opțională, pozitivă, pe toată parcela sau pe lăstari', () => {
    for (const coloana of ['estimare_kg', 'estimare_kg_an2', 'estimare_kg_an1', 'nr_plante_sezon', 'data_recolta_an1']) {
      expect(COD).toMatch(new RegExp(`add column if not exists ${coloana} [\\w(,)]+ null`))
    }
    expect(COD).toContain('estimare_kg is null or (estimare_kg_an2 is null and estimare_kg_an1 is null)')
  })
})
