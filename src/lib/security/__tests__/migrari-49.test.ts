// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * Migrările promptului 49: mesajul WhatsApp și indexurile duble. Se citesc fișierele, nu baza; rularea lor e probată de
 * `docs/redesign/indexuri/proba-49-local.mjs`.
 */
const citeste = (cale: string) => readFileSync(join(process.cwd(), cale), 'utf8').replace(/\r\n/g, '\n')
const faraComentarii = (sql: string) => sql.replace(/--.*$/gm, '')
const MESAJ = citeste('supabase/migrations/20261218100000_mesaj_whatsapp.sql')
const INDEXURI = citeste('supabase/migrations/20261218110000_indexuri_duble.sql')
const ANULARE = citeste('docs/redesign/indexuri/anulare-49.sql')
const PRODUCTIE = JSON.parse(citeste('docs/redesign/indexuri/indexuri-productie.json')) as Array<{
  sters: string
  pereche: string
  unic: boolean
  sters_def: string
  pereche_def: string
}>

describe('mesajul WhatsApp', () => {
  it('adaugă coloana opțională, cu limita din formular', () => {
    expect(MESAJ).toContain('add column if not exists whatsapp_b2b_message text;')
    expect(MESAJ).toContain('check (char_length(whatsapp_b2b_message) <= 600)')
    expect(citeste('src/components/clienti/ClientiMenuSheets.tsx')).toContain('maxLength={600}')
  })

  it('funcția: ferma mea, doar cu Clienți, fără drept pentru public și anon', () => {
    expect(MESAJ).toContain("returns text\nlanguage sql stable security definer set search_path = ''")
    expect(MESAJ).toContain('s.tenant_id = (select public.current_tenant_id())')
    expect([...MESAJ.matchAll(/select public\.operator_can_(read|write)\('(\w+)'\)/g)].map((m) => `${m[1]} ${m[2]}`)).toEqual(['read clienti', 'write clienti'])
    expect(MESAJ).toContain('revoke execute on function public.mesaj_whatsapp_pentru_clienti() from public, anon;')
    expect(MESAJ).toContain('grant execute on function public.mesaj_whatsapp_pentru_clienti() to authenticated, service_role;')
    expect(MESAJ).toContain("notify pgrst, 'reload schema';")
  })

  it('nu atinge politicile, setari_pentru_module() sau vreun rând', () => {
    const sql = faraComentarii(MESAJ)
    expect(sql).not.toMatch(/\bpolicy\b|setari_pentru_module|row level security/i)
    expect(sql).not.toMatch(/^\s*(delete|update|insert|truncate)\b|drop (table|column)/im)
  })
})

describe('indexurile duble', () => {
  const sterse = [...faraComentarii(INDEXURI).matchAll(/^drop index if exists public\.(\w+);$/gm)].map((m) => m[1])
  const dupaNume = (def: string) => def.slice(def.indexOf(' ON ') + 1)

  it('șterge exact cele 26, iar nicio pereche care rămâne nu e pe listă', () => {
    expect(sterse).toHaveLength(26)
    expect(sterse).toEqual(PRODUCTIE.map((r) => r.sters))
    expect(PRODUCTIE.filter((r) => sterse.includes(r.pereche))).toEqual([])
    expect(INDEXURI.match(/\bdrop\b/g)).toHaveLength(26 + (INDEXURI.match(/`drop index`/g)?.length ?? 0))
  })

  it('în producție, perechea are aceeași definiție; la trei e indexul unic al constrângerii', () => {
    for (const rand of PRODUCTIE) expect(dupaNume(rand.pereche_def), rand.sters).toBe(dupaNume(rand.sters_def))
    expect(PRODUCTIE.filter((r) => r.unic).map((r) => r.pereche)).toEqual([
      'farm_invites_token_key',
      'shop_campaign_milestones_campaign_id_threshold_key',
      'tenant_settings_tenant_id_key',
    ])
  })

  it('garda verifică fiecare pereche și stă înaintea primei ștergeri, în aceeași tranzacție', () => {
    for (const r of PRODUCTIE) expect(INDEXURI).toContain(`('${r.sters}', '${r.pereche}', ${r.unic}, '${dupaNume(r.sters_def)}')`)
    const ordine = ['\nbegin;', "set local lock_timeout = '3s';", 'do $garda$', 'raise exception', '\ndrop index', '\ncommit;'].map((t) => INDEXURI.indexOf(t))
    expect(ordine.every((i) => i >= 0)).toBe(true)
    expect(ordine).toEqual([...ordine].sort((a, b) => a - b))
    expect(INDEXURI).not.toMatch(/concurrently|cascade/i)
  })

  it('anularea reface toate cele 26, după definițiile din producție', () => {
    const refacute = [...faraComentarii(ANULARE).matchAll(/^create index if not exists (.*);$/gm)].map((m) => m[1].toLowerCase())
    expect(refacute).toEqual(PRODUCTIE.map((r) => r.sters_def.replace('CREATE INDEX ', '').toLowerCase()))
  })
})
