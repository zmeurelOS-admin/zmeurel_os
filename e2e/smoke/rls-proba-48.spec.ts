import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { loadEnvConfig } from '@next/env'
import { expect, test } from '@playwright/test'
import type { SupabaseClient } from '@supabase/supabase-js'

import type { FarmMemberModuleAccess } from '../../src/lib/farm-members/access'
import { aziRo } from './demo'
import {
  CITIRE_48,
  DOSAR,
  clientPublic,
  fataDeInchidere,
  fermaNoua,
  operatorNou,
  pierdeCitirea48,
  probaTabele,
  type Drepturi,
  type Ferma,
  type Sesiune,
} from './rls-ajutoare'

/**
 * Proba drepturilor operatorului pe tabelele promptului 48, pe sesiuni reale: înainte și după migrările
 * `20261217100000` … `20261217120000`.
 *
 *   RLS_PROBA=48-inainte npm run test:e2e:smoke -- rls-proba-48   → docs/redesign/rls-proba-48-inainte.json
 *   RLS_PROBA=48-dupa    npm run test:e2e:smoke -- rls-proba-48   → docs/redesign/rls-proba-48-dupa.json + comparația
 *
 * Operatorii din proba lui 46, plus unul cu „Scrie” doar pe Culegători. Scrie doar în cele două ferme demo pe care le
 * creează. La „după”, rândurile tabelelor se schimbă exact la cine își pierde citirea, iar funcțiile dau ce scrie în
 * `FUNCTII`; stocul rămâne același ca la proprietar, și înainte, și după.
 */
const MOD = process.env.RLS_PROBA
test.skip(MOD !== '48-inainte' && MOD !== '48-dupa', 'Pornește doar cu RLS_PROBA=48-inainte sau 48-dupa.')

const OPERATORI: Record<string, FarmMemberModuleAccess[]> = {
  'operator A': [
    { module: 'comenzi', level: 'write' },
    { module: 'tratamente', level: 'write' },
    { module: 'recoltari', level: 'read' },
  ],
  'operator Recoltări': [{ module: 'recoltari', level: 'write' }],
  'operator Tratamente': [{ module: 'tratamente', level: 'write' }],
  'operator Produse': [{ module: 'produse', level: 'write' }],
  'operator Culegători': [{ module: 'culegatori', level: 'write' }],
}

const FARA_PRET = ['pret_standard_perioada', 'pret_standard_activ_lei_kg', 'pret_prag_minim_lei_kg', 'pret_prag_maxim_lei_kg']
const FARA_SETARI_TRATAMENTE = ['prag_capcane', 'analize_public_implicit']

/**
 * După migrări, ce dă fiecare funcție fiecăruia: `tot` = toate rândurile proprietarului, cu toate coloanele; o listă =
 * toate rândurile, fără coloanele din listă; `nimic`; `o parte` = mai puține rânduri, fără coloanele date.
 */
type Asteptat = 'tot' | 'nimic' | { fara: string[]; parte?: true }
const FUNCTII: Record<string, Record<string, Asteptat>> = {
  recoltari_pentru_module: {
    'proprietar A': 'tot', 'operator A': 'tot', 'operator Recoltări': 'tot', 'operator Culegători': 'tot',
    'operator Tratamente': { fara: ['kg_cal1', 'kg_cal2', 'nr_culegatori', 'created_at'] }, 'operator Produse': 'nimic',
  },
  aplicari_pentru_module: {
    'proprietar A': 'tot', 'operator A': 'tot', 'operator Tratamente': 'tot',
    'operator Recoltări': { fara: ['data_planificata', 'metoda_aplicare', 'tip_interventie', 'lot_id'], parte: true },
    'operator Produse': 'nimic', 'operator Culegători': 'nimic',
  },
  setari_pentru_module: {
    'proprietar A': 'tot', 'operator A': 'tot',
    'operator Tratamente': { fara: FARA_PRET },
    'operator Recoltări': { fara: [...FARA_PRET, ...FARA_SETARI_TRATAMENTE] },
    'operator Produse': { fara: [...FARA_PRET, ...FARA_SETARI_TRATAMENTE] },
    'operator Culegători': { fara: [...FARA_PRET, ...FARA_SETARI_TRATAMENTE] },
  },
  produse_pentru_comenzi: {
    'proprietar A': 'tot', 'operator A': 'tot', 'operator Produse': 'tot',
    'operator Recoltări': 'nimic', 'operator Tratamente': 'nimic', 'operator Culegători': 'nimic',
  },
}

type Rand = Record<string, unknown>
type Rezultat = { rulat_la: string; ferme: Record<string, string>; fara_randuri_in_demo: string[]; drepturi: Drepturi; functii: Drepturi; stoc: Drepturi }

async function randuri(client: SupabaseClient, functia: string): Promise<Rand[] | string> {
  const { data, error } = await client.rpc(functia)
  if (!error) return (data ?? []) as Rand[]
  if (error.code === 'PGRST202') return 'lipsește'
  return error.code === '42501' ? 'fără drept' : `eroare ${error.code}`
}

/** „N din M rânduri; fără: …” — coloanele în care proprietarul are valori, iar actorul niciuna. */
function descrie(lui: Rand[], reper: Rand[]): string {
  const goale = Object.keys(reper[0] ?? {}).filter((col) => reper.some((r) => r[col] != null) && !lui.some((r) => r[col] != null))
  return `${lui.length} din ${reper.length} rânduri${lui.length && goale.length ? `; fără: ${goale.join(', ')}` : ''}`
}
const bun = (asteptat: Asteptat, text: string): boolean => {
  const [, n, total, fara] = /^(\d+) din (\d+) rânduri(?:; fără: (.*))?$/.exec(text) ?? []
  if (n === undefined) return false
  if (asteptat === 'nimic') return n === '0'
  if (asteptat === 'tot') return n === total && total !== '0' && !fara
  const numar = asteptat.parte ? Number(n) > 0 && Number(n) < Number(total) : n === total
  return numar && (fara ?? '') === asteptat.fara.join(', ')
}

/** Rânduri în demo pentru fiecare dintre cele opt tabele și valori în toate câmpurile de setări din funcție. */
async function pregatesteFerma(a: Ferma): Promise<void> {
  const azi = aziRo()
  const marcaj = `PROBA48-${Date.now()}`
  const fara = (eroare: { message: string } | null, ce: string) => expect(eroare, `${ce}: ${eroare?.message}`).toBeNull()
  fara(
    (await a.client.from('tenant_settings').upsert(
      {
        tenant_id: a.tenantId, pret_standard_perioada: 'varf', pret_standard_inceput_lei_kg: 30, pret_standard_varf_lei_kg: 47,
        pret_standard_mediu_lei_kg: 40, pret_prag_minim_lei_kg: 20, pret_prag_maxim_lei_kg: 80, latitudine_default: 47.2,
        longitudine_default: 26.4, prag_capcane: {}, analize_public_implicit: {},
      },
      { onConflict: 'tenant_id' },
    )).error,
    'setări',
  )
  fara((await a.client.rpc('create_ajustare_stoc', { p_tip: 'corectie_plus', p_delta_kg: 5, p_motiv: marcaj, p_data: azi })).error, 'ajustare')
  const client = await a.client.from('clienti').select('id').eq('tenant_id', a.tenantId).limit(1).single()
  fara(client.error, 'client')
  const comanda = await a.client.from('comenzi').insert({
    tenant_id: a.tenantId, client_id: (client.data as { id: string }).id, data_comanda: azi, data_livrare: azi, cantitate_kg: 1,
    pret_per_kg: 30, total: 30, status: 'confirmata', observatii: marcaj,
  }).select('id').single()
  fara(comanda.error, 'comandă')
  // Aplicația nu mai scrie rezervări (stocul e derivat); funcția veche rămâne singura cale de a avea un rând în demo.
  fara((await a.client.rpc('set_comanda_in_delivery_with_reservation', { p_comanda_id: (comanda.data as { id: string }).id })).error, 'rezervare')
}

test('drepturile operatorului pe tabelele promptului 48', async ({ browser, baseURL }) => {
  test.setTimeout(900_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  const url = baseURL ?? 'http://localhost:3000'
  const a = await fermaNoua(browser, url)
  const b = await fermaNoua(browser, url)
  console.log(`[rls-proba-48] fermele demo: A ${a.tenantId}, B ${b.tenantId}`)
  await pregatesteFerma(a)
  const actori: Record<string, Sesiune> = { 'proprietar A': a, 'proprietar B': b, vizitator: { client: clientPublic(), userId: null } }
  for (const [nume, drepturi] of Object.entries(OPERATORI)) actori[nume] = await operatorNou(browser, url, a, drepturi)

  const tabele = Object.keys(CITIRE_48)
  const { drepturi, goale } = await probaTabele(a, b, actori, () => true, tabele)

  const functii: Drepturi = {}
  const parceleA = new Set(((await a.client.from('parcele').select('id').eq('tenant_id', a.tenantId)).data as Array<{ id: string }>).map((p) => p.id))
  for (const functia of Object.keys(FUNCTII)) {
    functii[functia] = {}
    const reper = await randuri(a.client, functia)
    for (const [actor, { client }] of Object.entries(actori)) {
      const lui = await randuri(client, functia)
      if (typeof lui === 'string' || typeof reper === 'string') functii[functia][actor] = typeof lui === 'string' ? lui : 'rânduri'
      else if (actor === 'proprietar B') functii[functia][actor] = lui.some((r) => parceleA.has(String(r.parcela_id))) ? 'VEDE FERMA A' : 'doar ferma lui'
      else functii[functia][actor] = descrie(lui, reper)
    }
    if (MOD === '48-dupa' && functia === 'setari_pentru_module') {
      const alLui = await randuri(actori['operator A'].client, functia)
      expect(typeof alLui === 'string' ? alLui : Number(alLui[0]?.pret_standard_activ_lei_kg), 'prețul perioadei active').toBe(47)
    }
  }

  // Stocul vine prin funcții cu drepturi proprii: aceleași cifre ca la proprietar, oricare ar fi politicile tabelelor.
  const stoc: Drepturi = { 'stocul vândabil și rezervările': {} }
  const cifre = async (client: SupabaseClient) => {
    const sumar = await client.rpc('get_sellable_cal1_stock_summary', { p_tenant_id: a.tenantId })
    const pe = await client.rpc('stoc_cal1_pe_cultura', { p_tenant_id: a.tenantId })
    if (sumar.error || pe.error) return `eroare ${sumar.error?.code ?? pe.error?.code}`
    return JSON.stringify([sumar.data, (pe.data as Rand[]).map((r) => JSON.stringify(r)).sort()])
  }
  const reperStoc = await cifre(a.client)
  expect(reperStoc.startsWith('eroare'), reperStoc).toBe(false)
  for (const actor of Object.keys(OPERATORI)) {
    const alLui = await cifre(actori[actor].client)
    stoc['stocul vândabil și rezervările'][actor] = alLui === reperStoc ? 'la fel ca proprietarul' : alLui.startsWith('eroare') ? alLui : 'ALTE CIFRE'
  }

  const rezultat: Rezultat = { rulat_la: new Date().toISOString(), ferme: { A: a.tenantId, B: b.tenantId }, fara_randuri_in_demo: goale, drepturi, functii, stoc }
  const iesire = join(DOSAR, `rls-proba-${MOD}.json`)
  writeFileSync(iesire, `${JSON.stringify(rezultat, null, 2)}\n`)
  console.log(`[rls-proba-48] scris ${iesire}`)

  // Proba are sens doar dacă fiecare tabel are rânduri în ferma demo.
  expect(goale).toEqual([])
  for (const actor of Object.keys(OPERATORI)) expect(stoc['stocul vândabil și rezervările'][actor], actor).toBe('la fel ca proprietarul')
  if (MOD === '48-inainte') {
    for (const functia of Object.keys(FUNCTII)) expect(functii[functia]['proprietar A'], functia).toBe('lipsește')
    return
  }

  const caleInainte = join(DOSAR, 'rls-proba-48-inainte.json')
  expect(existsSync(caleInainte), 'lipsește rls-proba-48-inainte.json').toBe(true)
  const inainte = JSON.parse(readFileSync(caleInainte, 'utf8')) as Rezultat
  const abateri: string[] = []
  let schimbate = 0
  for (const tabel of tabele) {
    for (const actor of Object.keys(actori)) {
      const vechi = inainte.drepturi[tabel]?.[actor]
      const nou = drepturi[tabel]?.[actor]
      const trebuie = actor in OPERATORI && pierdeCitirea48(tabel, OPERATORI[actor]) ? fataDeInchidere(vechi ?? '') : vechi
      if (vechi !== nou) schimbate++
      if (trebuie !== nou) abateri.push(`${tabel} · ${actor}:\n    înainte:  ${vechi}\n    așteptat: ${trebuie}\n    după:     ${nou}`)
    }
  }
  for (const [functia, peActor] of Object.entries(FUNCTII)) {
    for (const [actor, asteptat] of Object.entries(peActor)) {
      const nou = functii[functia]?.[actor] ?? '—'
      schimbate++
      if (!bun(asteptat, nou)) abateri.push(`${functia} · ${actor}:\n    așteptat: ${JSON.stringify(asteptat)}\n    după:     ${nou}`)
    }
    for (const [actor, text] of [['proprietar B', 'doar ferma lui'], ['vizitator', 'fără drept']] as const) {
      if (functii[functia][actor] !== text) abateri.push(`${functia} · ${actor}: așteptat „${text}”, a ieșit „${functii[functia][actor]}”`)
    }
  }
  console.log(`[rls-proba-48] ${schimbate} schimbări, ${abateri.length} neașteptate${abateri.length ? `\n${abateri.join('\n')}` : ''}`)
  expect(abateri).toEqual([])
})
