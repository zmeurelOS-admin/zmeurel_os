// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * Migrările financiare (promptul 40), citite ca text: nu strică regulile din 39 (`20261211100000_incasare_doar_proprietar`)
 * și, la funcțiile care există deja în producție, nu schimbă nimic în afara liniilor marcate `-- 40:`.
 */
const FISIERE = [
  '20261212100000_pret_obligatoriu.sql',
  '20261212110000_manopera_automata.sql',
  '20261212120000_cheltuieli_recurente.sql',
] as const

const citeste = (fisier: string) =>
  readFileSync(join(process.cwd(), 'supabase/migrations', fisier), 'utf8').replace(/\r\n/g, '\n')
const faraComentarii = (sql: string) => sql.replace(/--.*$/gm, '')

const SQL = Object.fromEntries(FISIERE.map((fisier) => [fisier, citeste(fisier)])) as Record<(typeof FISIERE)[number], string>
const TOT = FISIERE.map((fisier) => faraComentarii(SQL[fisier])).join('\n')

interface Functie {
  nume: string
  cap: string
  corp: string
}

/** Funcțiile definite, cu capul (până la `as $function$`) și corpul lor. */
function functii(sql: string): Functie[] {
  return [...sql.matchAll(/create or replace function public\.(\w+)\s*\(([\s\S]*?)as \$function\$([\s\S]*?)\$function\$/gi)].map((m) => ({
    nume: m[1],
    cap: m[2],
    corp: m[3],
  }))
}
const FUNCTII = FISIERE.flatMap((fisier) => functii(SQL[fisier]))
const functia = (nume: string) => {
  const gasita = FUNCTII.find((item) => item.nume === nume)
  if (!gasita) throw new Error(`Lipsește funcția ${nume}`)
  return gasita
}

/** Corpul dinaintea promptului 40: liniile `-- 40: înainte: …` se întorc, celelalte linii marcate pleacă. */
function corpulDinainte(corp: string): string {
  return corp
    .split('\n')
    .flatMap((linie) => {
      const veche = /^( *)-- 40: înainte: (.*)$/.exec(linie)
      if (veche) return [veche[1] + veche[2]]
      return linie.includes('-- 40:') ? [] : [linie]
    })
    .join('\n')
}

/** `md5(prosrc)` din baza de producție, 12.12.2026 (doar citire). */
const MD5_PRODUCTIE: Record<string, string> = {
  guard_comenzi_livrata_si_stoc: 'a77763c7c6c6198ac19a80823b81c65c',
  livreaza_si_copiaza_comanda: '84bfc39d6793d66ea1f1f7c42a726049',
  deliver_and_clone_comanda: '0b0ba85ad27aeda9ffd625d283b955fc',
}

/** Funcțiile de bani din 39 (și `set_comanda_delivered`): migrările financiare nu le ating. */
const NEATINSE = [
  'mark_comanda_incasata',
  'adauga_plata_vanzare',
  'reopen_comanda_atomic',
  'livreaza_comanda_cu_plata',
  'deliver_order_atomic',
  'set_comanda_delivered',
]

describe('migrările financiare față de promptul 39', () => {
  it('găsește funcțiile (testul nu trece în gol)', () => {
    expect(FUNCTII.map((item) => item.nume).sort()).toEqual(
      [
        'aplica_tarif_recoltari_fara_tarif',
        'corecteaza_pret_vanzare',
        'deliver_and_clone_comanda',
        'guard_comenzi_livrata_si_stoc',
        'livreaza_si_copiaza_comanda',
        'manopera_sincronizeaza_zi',
        'recoltari_manopera_dupa_delete',
        'recoltari_manopera_dupa_insert',
        'recoltari_manopera_dupa_update',
      ].sort(),
    )
  })

  it.each(Object.entries(MD5_PRODUCTIE))('%s: fără liniile marcate e exact corpul din producție', (nume, md5) => {
    expect(createHash('md5').update(corpulDinainte(functia(nume).corp)).digest('hex')).toBe(md5)
  })

  it('nu dau înapoi EXECUTE pe deliver_order_atomic și nu o pomenesc deloc', () => {
    expect(TOT).not.toMatch(/deliver_order_atomic/i)
  })

  it.each(NEATINSE)('%s: nici redefinită, nici ștearsă, nici cu drepturi schimbate', (nume) => {
    expect(FUNCTII.some((item) => item.nume === nume)).toBe(false)
    expect(TOT).not.toMatch(new RegExp(`(grant|revoke|drop function|alter function)[^;]*\\b${nume}\\b`, 'i'))
  })

  it('nu dau drepturi lui public sau anon și nu dau drepturi pe toate funcțiile', () => {
    expect(TOT).not.toMatch(/grant[^;]*\bto\b[^;]*\b(public|anon)\b/i)
    expect(TOT).not.toMatch(/\ball functions\b/i)
    expect(TOT).not.toMatch(/alter default privileges/i)
  })

  it('fiecare funcție SECURITY DEFINER are search_path fix și revoke de la public și anon', () => {
    const definer = FUNCTII.filter((item) => /security definer/i.test(item.cap))
    expect(definer.length).toBeGreaterThanOrEqual(8)
    for (const item of definer) {
      expect(item.cap, item.nume).toMatch(/set search_path to 'public'/i)
      expect(TOT, item.nume).toMatch(new RegExp(`revoke execute on function public\\.${item.nume}\\([^;]*\\) from public, anon`, 'i'))
    }
  })

  it('prețul corectat și tariful pe recoltările vechi: doar proprietarul, verificat înainte de scriere', () => {
    for (const nume of ['corecteaza_pret_vanzare', 'aplica_tarif_recoltari_fara_tarif']) {
      const corp = faraComentarii(functia(nume).corp)
      expect(corp, nume).not.toMatch(/operator_can_write/)
      const verificare = corp.indexOf('if not public.is_tenant_owner(v_tenant) then')
      expect(verificare, nume).toBeGreaterThan(0)
      expect(corp.search(/\bupdate public\./), nume).toBeGreaterThan(verificare)
    }
  })

  it('funcția internă a manoperei nu e chemabilă din aplicație', () => {
    expect(TOT).toMatch(/revoke execute on function public\.manopera_sincronizeaza_zi\(uuid, date\) from public, anon, authenticated;/)
    expect(TOT).not.toMatch(/grant execute on function public\.manopera_sincronizeaza_zi[^;]*authenticated/)
  })

  it('„Livrează și copiază” cu avans trece prin funcția din 39, nu prin plata doar-proprietar', () => {
    const corp = faraComentarii(functia('livreaza_si_copiaza_comanda').corp)
    expect(corp).toContain('public.livreaza_comanda_cu_plata(p_comanda_id, null, v_suma,')
    expect(corp).not.toContain('adauga_plata_vanzare')
    expect(corp).toContain("public.operator_can_write('comenzi')")
  })

  it('constrângerea prețului e NOT VALID și se validează doar la 0 abateri', () => {
    const sql = faraComentarii(SQL['20261212100000_pret_obligatoriu.sql'])
    expect(sql).toMatch(/comenzi_vanzare_cu_pret_check[\s\S]*?\) not valid;/)
    expect(sql).toMatch(/if v_abateri = 0 then\s+alter table public\.comenzi validate constraint comenzi_vanzare_cu_pret_check;\s+else\s+raise warning/)
    expect(sql.match(/validate constraint/g)).toHaveLength(2) // validarea și textul avertismentului
  })

  it('nu schimbă politici ale tabelelor existente și nu scriu date la aplicare', () => {
    for (const m of TOT.matchAll(/(?:create|drop|alter) policy[^;]*? on public\.(\w+)/gi)) expect(m[1]).toBe('cheltuieli_recurente')
    for (const fisier of FISIERE) {
      const inAfaraFunctiilor = faraComentarii(SQL[fisier]).replace(/\$function\$[\s\S]*?\$function\$/g, '')
      expect(inAfaraFunctiilor, fisier).not.toMatch(/^\s*(update|delete from|insert into|truncate)\b/im)
      expect(inAfaraFunctiilor.trim().startsWith('begin;'), fisier).toBe(true)
      expect(inAfaraFunctiilor.trim().endsWith('commit;'), fisier).toBe(true)
    }
  })
})

/** Limita AI pentru pozele de facturi (promptul 45): corpul din producție, plus liniile marcate `-- 45:`. */
describe('migrarea limitei AI (promptul 45)', () => {
  const sql = citeste('20261216100000_limita_ai_factura_poza.sql')
  const [functie] = functii(sql)
  const corp45 = functie.corp
    .split('\n')
    .filter((linie) => !linie.includes('-- 45:'))
    .join('\n')

  it('fără liniile marcate e exact corpul din producție (14.12.2026)', () => {
    expect(functie.nume).toBe('check_and_log_ai_usage')
    expect(createHash('md5').update(corp45).digest('hex')).toBe('c9e41aa4d4f00e0052284e84aac7071d')
  })

  it('doar `factura_poza` are limita mică: 5 pe om în 10 minute, 20 pe fermă pe oră', () => {
    expect(faraComentarii(functie.corp)).toMatch(/IF p_feature = 'factura_poza' THEN\s+v_user_limit\s+:= 5;\s+v_tenant_limit := 20;\s+END IF;/)
  })

  it('e doar adăugire, cu drepturile de dinainte', () => {
    const curat = faraComentarii(sql)
    expect(curat).toMatch(/revoke execute on function public\.check_and_log_ai_usage\(uuid, uuid, text\) from public, anon;/)
    expect(curat).toMatch(/grant execute on function public\.check_and_log_ai_usage\(uuid, uuid, text\) to authenticated, service_role;/)
    expect(curat).not.toMatch(/\b(drop|alter|truncate|delete from)\b/i)
    expect(sql).toContain('NEAPLICATĂ la scriere')
  })
})
