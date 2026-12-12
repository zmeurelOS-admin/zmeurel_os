// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { tipDinActivitateVeche } from '@/lib/tratamente/model'

import { politiciDinSql } from '../../../../scripts/rls-reguli.mjs'

/** Migrările promptului 46: operatorul citește doar ce i s-a dat. Se citesc fișierele, nu baza. */
const citeste = (cale: string) => readFileSync(join(process.cwd(), cale), 'utf8').replace(/\r\n/g, '\n')
const migrare = (nume: string) => citeste(`supabase/migrations/${nume}`)
const anulare = (nume: string) => citeste(`docs/redesign/rls/anulare-46-${nume}.sql`)

const FUNCTII = migrare('20261213200000_operator_drum_minim.sql')
const POLITICI = [
  ['20261213210000_operator_citire_pe_module.sql', 'citire', 14],
  ['20261213220000_operator_citire_comenzi.sql', 'comenzi', 5],
  ['20261213230000_operator_fisiere.sql', 'fisiere', 12],
  ['20261213240000_asociatie_membri_fara_recursie.sql', 'asociatie', 3],
] as const

const numePolitica = (sql: string) => {
  const m = /^(create|alter)\s+policy\s+("(?:[^"]|"")+"|\w+)\s+on\s+([\w.]+)/i.exec(sql)
  if (!m) throw new Error(`Politică neînțeleasă: ${sql}`)
  return { fel: m[1].toLowerCase(), cheie: `${m[3]} / ${m[2].replace(/"/g, '')}` }
}
const corp = (sql: string, politica: string) =>
  politiciDinSql(sql).find((p) => numePolitica(p).cheie === politica) ?? ''

describe.each(POLITICI)('%s', (fisier, nume, numar) => {
  const sql = migrare(fisier)
  const politici = politiciDinSql(sql).map(numePolitica)

  it('doar modifică politici, cu o singură excepție: citirea pozelor produselor', () => {
    expect(politici).toHaveLength(numar)
    expect(new Set(politici.map((p) => p.cheie)).size).toBe(numar)
    expect(politici.filter((p) => p.fel === 'create').map((p) => p.cheie)).toEqual(
      nume === 'fisiere' ? ['storage.objects / produse_photos_select'] : [],
    )
    expect(sql).not.toMatch(/\bdrop\s+policy\b|\bdisable\b|^\s*(delete|update|insert|truncate)\b/im)
  })

  it('fiecare politică are amprenta ei în gardă', () => {
    const lista = JSON.parse(/\$lista\$([\s\S]*?)\$lista\$/.exec(sql)![1]) as Array<{ s: string; t: string; p: string; i: string | null; d: string }>
    expect(lista.map((l) => `${l.s}.${l.t} / ${l.p}`).sort()).toEqual(politici.map((p) => p.cheie).sort())
    expect(lista.every((l) => /^[0-9a-f]{32}$/.test(l.d) && l.i !== l.d)).toBe(true)
    expect(sql).toContain('$garda_inainte$')
    expect(sql).toContain('$garda_dupa$')
  })

  it('anularea atinge exact aceleași politici', () => {
    const inapoi = anulare(nume)
    const sterse = [...inapoi.matchAll(/drop policy if exists (\w+) on ([\w.]+)/g)].map((m) => `${m[2]} / ${m[1]}`)
    expect([...politiciDinSql(inapoi).map((p) => numePolitica(p).cheie), ...sterse].sort()).toEqual(politici.map((p) => p.cheie).sort())
  })
})

describe('funcțiile drumului minim', () => {
  const nume = [...FUNCTII.matchAll(/create or replace function public\.(\w+)\(/g)].map((m) => m[1])

  it('sunt cinci, security definer, cu search_path gol și fără drept pentru public și anon', () => {
    expect(nume).toEqual(['clienti_pentru_comenzi', 'culegatori_pentru_module', 'parcele_pentru_module', 'tratamente_vechi', 'parcela_e_a_fermei'])
    expect(FUNCTII.match(/security definer set search_path = ''/g)).toHaveLength(nume.length)
    for (const f of nume) {
      expect(FUNCTII).toMatch(new RegExp(`revoke execute on function public\\.${f}\\([a-z]*\\) from public, anon;`))
      expect(FUNCTII).toMatch(new RegExp(`grant execute on function public\\.${f}\\([a-z]*\\) to authenticated, service_role;`))
      expect(anulare('functii')).toContain(`drop function if exists public.${f}(`)
    }
  })

  it('nu dau coloanele pe care celelalte module nu le folosesc', () => {
    const corpul = (f: string) => FUNCTII.split(`function public.${f}(`)[1].split('$f$;')[0]
    expect(corpul('clienti_pentru_comenzi')).not.toMatch(/email|observatii|google/)
    expect(corpul('culegatori_pentru_module')).not.toMatch(/telefon|observatii|angajare/)
    expect(corpul('parcele_pentru_module')).not.toMatch(/observatii|gps_|latitudine|longitudine|irigare|distanta/)
  })

  it('`tratamente_vechi` recunoaște aceleași tipuri ca aplicația', () => {
    const lista = /n\.tip in \(([^)]*)\)/.exec(FUNCTII)![1].match(/'([^']+)'/g)!.map((t) => t.slice(1, -1))
    expect(lista).toHaveLength(7)
    for (const tip of [...lista, 'tratament', 'tratament foliar']) expect(tipDinActivitateVeche(tip), tip).not.toBeNull()
    for (const tip of ['Prășit', 'Tăiere', 'Cosit', 'Altele']) expect(tipDinActivitateVeche(tip), tip).toBeNull()
    for (const tip of ['Fungicide/Pesticide', 'Fertirigare', 'Fertilizare foliară', 'tratament', 'fertigare', 'Stropire', 'Fertilizare de bază', 'Fertilizare']) {
      const fara = tip.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      expect(lista.includes(fara) || fara.startsWith('tratament'), tip).toBe(true)
    }
  })
})

describe('cine ajunge unde', () => {
  const citire = migrare('20261213210000_operator_citire_pe_module.sql')
  const comenzi = migrare('20261213220000_operator_citire_comenzi.sql')
  const fisiere = migrare('20261213230000_operator_fisiere.sql')
  const asociatie = migrare('20261213240000_asociatie_membri_fara_recursie.sql')

  it.each([
    ['clienti', 'clienti'],
    ['culegatori', 'culegatori'],
    ['parcele', 'parcele'],
    ['activitati_agricole', 'activitati'],
    ['activitati_extra_season', 'activitati'],
    ['culturi', 'parcele'],
  ])('%s se citește doar cu dreptul pe %s', (tabel, modul) => {
    const politica = corp(citire, `public.${tabel} / ${tabel}_select`)
    expect([...politica.matchAll(/operator_can_(?:read|write)\('(\w+)'\)/g)].map((m) => m[1])).toEqual([modul])
  })

  it('bonurile și actele: doar proprietarul; superadminul nu primește fișierele actelor', () => {
    const politici = politiciDinSql(fisiere).filter((p) => /'bonuri'|'legal-docs'/.test(p))
    expect(politici).toHaveLength(8)
    for (const p of politici) {
      expect(p).toContain('(select public.is_tenant_owner((select public.current_tenant_id())))')
      expect(p).not.toMatch(/operator_can|is_superadmin/)
    }
  })

  it('butașii: doar proprietarul; comenzile magazinului: Comenzi sau Livrări', () => {
    expect(corp(comenzi, 'public.vanzari_butasi / vanzari_butasi_select')).toContain('public.is_tenant_owner(tenant_id)')
    expect(corp(comenzi, 'public.shop_orders / authenticated can select shop_orders')).not.toContain("'clienti'")
    expect(comenzi).toContain('revoke execute on function public.list_shop_orders_in_delivery_today() from public, anon, authenticated;')
  })

  it('Asociația: adminul și superadminul, fără citirea tabelului din propria politică', () => {
    for (const p of politiciDinSql(asociatie)) {
      expect(p).toContain("get_association_role((select auth.uid()))) = 'admin'")
      expect(p).not.toMatch(/from\s+(public\.)?association_members/)
    }
  })
})
