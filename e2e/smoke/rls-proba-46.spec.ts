import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { loadEnvConfig } from '@next/env'
import { expect, test } from '@playwright/test'
import type { SupabaseClient } from '@supabase/supabase-js'

import { FARM_MEMBER_MODULES, accessLevelForModule, type FarmMemberModule, type FarmMemberModuleAccess } from '../../src/lib/farm-members/access'
import { aziRo } from './demo'
import {
  DOSAR,
  POZA,
  clientPublic,
  fataDeInchidere,
  fermaNoua,
  operatorNou,
  pierdeCitirea48,
  probaFisiere,
  probaStergere,
  probaTabele,
  type Drepturi,
  type Ferma,
  type Sesiune,
} from './rls-ajutoare'

/**
 * Proba drepturilor operatorului, pe sesiuni reale (promptul 46): înainte și după migrările `20261213200000` …
 * `20261213240000`.
 *
 *   RLS_PROBA=46-inainte npm run test:e2e:smoke -- rls-proba-46   → docs/redesign/rls-proba-46-inainte.json
 *   RLS_PROBA=46-dupa    npm run test:e2e:smoke -- rls-proba-46   → docs/redesign/rls-proba-46-dupa.json + comparația
 *
 * Pe lângă actorii din proba lui 42, trei operatori cu un singur modul (Recoltări, Tratamente, Produse). Scrie doar în
 * cele două ferme demo pe care le creează. La „după”, se schimbă exact ce spune `asteptat`: nimic în plus, nimic uitat.
 *
 * După migrările promptului 48 (`20261217100000` … `20261217120000`), „după” se rulează cu `RLS_48_APLICAT=1`: cele opt
 * tabele închise de 48 nu mai sunt „vecine rămase deschise”.
 */
const MOD = process.env.RLS_PROBA
const APLICAT_48 = process.env.RLS_48_APLICAT === '1'
test.skip(MOD !== '46-inainte' && MOD !== '46-dupa', 'Pornește doar cu RLS_PROBA=46-inainte sau 46-dupa.')

const OPERATORI: Record<string, FarmMemberModuleAccess[]> = {
  'operator A': [
    { module: 'comenzi', level: 'write' },
    { module: 'tratamente', level: 'write' },
    { module: 'recoltari', level: 'read' },
  ],
  'operator Recoltări': [{ module: 'recoltari', level: 'write' }],
  'operator Tratamente': [{ module: 'tratamente', level: 'write' }],
  'operator Produse': [{ module: 'produse', level: 'write' }],
}
const are = (actor: string, ...module: FarmMemberModule[]) =>
  module.some((modul) => accessLevelForModule(OPERATORI[actor], modul) !== null)

/** Ce citește un operator după migrări: tabelul sau vederea → modulele care dau dreptul. Gol = doar proprietarul. */
const CITIRE: Record<string, FarmMemberModule[]> = {
  clienti: ['clienti'],
  culegatori: ['culegatori'],
  parcele: ['parcele'],
  activitati_agricole: ['activitati'],
  activitati_extra_season: ['activitati'],
  culture_stage_logs: ['parcele'],
  culturi: ['parcele'],
  etape_cultura: ['parcele'],
  solar_climate_logs: ['parcele'],
  stadii_fenologice_parcela: ['parcele', 'tratamente'],
  configurari_parcela_sezon: ['parcele', 'tratamente'],
  comenzi: ['comenzi', 'livrari', 'clienti'],
  shop_orders: ['comenzi', 'livrari'],
  shop_order_erp_links: ['comenzi', 'livrari'],
  vanzari_butasi: [],
  vanzari_butasi_items: [],
  activitati_extended: ['activitati'],
  activitati_extra_extended: ['activitati'],
  parcele_extended: ['parcele'],
  vanzari_butasi_extended: [],
}
/** Rămân deschise în promptul 46 (§1.3 din plan): se notează starea lor, ca să nu se schimbe din greșeală. */
const VECINE = ['recoltari', 'tenant_settings', 'produse', 'ajustari_stoc', 'aplicari_tratament', 'planuri_linii_sarite', 'planuri_linii_exceptii', 'cheltuieli_diverse', 'vanzari']

type Rezultat = {
  rulat_la: string
  ferme: Record<string, string>
  fara_randuri_in_demo: string[]
  drepturi: Drepturi
  stergere: Drepturi
  fisiere: Drepturi
  module: Drepturi
}
const PARTI = ['drepturi', 'stergere', 'fisiere', 'module'] as const

const TOT_REFUZAT = 'urcare refuzat | listă nu vede | înlocuire refuzat | ștergere refuzat'
const TOT_TRECE = 'urcare trece | listă vede | înlocuire trece | ștergere trece'

/** Ce trebuie să iasă după migrări, pornind de la ce era înainte. */
function asteptat(parte: (typeof PARTI)[number], cheie: string, actor: string, vechi: string): string | RegExp {
  const operator = actor in OPERATORI
  if (parte === 'drepturi') {
    // 42P17 (recursia) dispare: cine nu e admin al Asociației e refuzat, ca înainte, dar cu răspunsul corect.
    if (cheie === 'association_members') return new RegExp(`^${escape(vechi).replace('oprit \\(42P17\\)', '(refuzat|fără drept pe tabel)')}$`)
    if (operator && APLICAT_48 && pierdeCitirea48(cheie, OPERATORI[actor])) return fataDeInchidere(vechi)
    if (!operator || !(cheie in CITIRE) || are(actor, ...CITIRE[cheie])) return vechi
    // Rândul nevăzut nu se mai poate nici încerca de modificat.
    return fataDeInchidere(vechi)
  }
  if (parte === 'fisiere') {
    if (operator && ['bonuri', 'bonuri / magazie', 'legal-docs'].includes(cheie)) return TOT_REFUZAT
    if (cheie === 'produse-photos') {
      if (actor === 'proprietar A') return 'urcă | înlocuire trece | ștergere trece'
      if (operator && are(actor, 'produse')) return TOT_TRECE
    }
    if (cheie === 'produse-photos, cu upsert') return 'poza nouă trece | peste ea trece'
    return vechi
  }
  if (parte === 'module') {
    const proprietar = actor === 'proprietar A'
    switch (cheie) {
      case 'clienti_pentru_comenzi':
        return proprietar || are(actor, 'comenzi', 'livrari', 'clienti') ? 'tot, fără email și observații' : 'nimic'
      case 'culegatori_pentru_module':
        return proprietar || are(actor, 'recoltari', 'culegatori') ? 'tot, cu tarif' : are(actor, 'activitati') ? 'tot, fără tarif' : 'nimic'
      case 'parcele_pentru_module':
        if (proprietar || are(actor, 'parcele', 'recoltari', 'tratamente', 'activitati')) return 'tot, cu suprafața și plantele'
        return are(actor, 'comenzi', 'livrari') ? 'tot, fără mărimi' : 'nimic'
      case 'tratamente_vechi':
        if (proprietar || are(actor, 'tratamente')) return 'tot, cu doză'
        return are(actor, 'recoltari', 'parcele') ? 'tot, fără doză' : 'nimic'
      case 'list_shop_orders_in_delivery_today':
        return 'fără drept'
      case 'numele clientului pe comandă':
        return proprietar ? vechi : are(actor, 'clienti') ? 'prin legătură' : 'din lista minimă'
      default:
        return vechi
    }
  }
  return vechi
}
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

type Rand = Record<string, unknown>
async function randuri(client: SupabaseClient, functia: string): Promise<Rand[] | string> {
  const { data, error } = await client.rpc(functia)
  if (!error) return (data ?? []) as Rand[]
  if (error.code === 'PGRST202') return 'lipsește'
  return error.code === '42501' ? 'fără drept' : `eroare ${error.code}`
}

const areValoare = (lista: Rand[], coloana: string) => lista.some((rand) => rand[coloana] != null)

/** Ce primește fiecare actor din funcțiile minime și ce mai merge cap-coadă în modulele lui. */
async function probaModule(a: Ferma, actori: Record<string, Sesiune>): Promise<Drepturi> {
  const rezultat: Drepturi = {}
  const noteaza = (cheie: string, actor: string, valoare: string) => ((rezultat[cheie] ??= {})[actor] = valoare)
  const aiFermei = ['proprietar A', ...Object.keys(OPERATORI)]
  const azi = aziRo()
  const marcaj = `PROBA46-${Date.now()}`
  const doar = async <T,>(cerere: PromiseLike<{ data: T | null; error: { message: string } | null }>, ce: string): Promise<T> => {
    const { data, error } = await cerere
    expect(error, `${ce}: ${error?.message}`).toBeNull()
    return data as T
  }
  const prima = async (tabel: string, coloane = 'id') =>
    (await doar(a.client.from(tabel).select(coloane).eq('tenant_id', a.tenantId).limit(1).single(), tabel)) as unknown as Rand

  // Un tratament vechi, cu doză, ca `tratamente_vechi` să aibă sigur ce da.
  const parcela = await prima('parcele')
  await doar(
    a.client.from('activitati_agricole').insert({
      tenant_id: a.tenantId, id_activitate: marcaj, data_aplicare: azi, parcela_id: parcela.id, tip_activitate: 'Stropire',
      produs_utilizat: 'Probă 46', doza: '2 ml/l', timp_pauza_zile: 0,
    }).select('id').single(),
    'activitate',
  )

  for (const actor of aiFermei) {
    const { client } = actori[actor]
    for (const modul of FARM_MEMBER_MODULES) {
      const { data, error } = await client.rpc('operator_can_read', { p_module: modul })
      noteaza(`operator_can_read('${modul}')`, actor, error ? `eroare ${error.code}` : String(data))
    }
    const descrie = (lista: Rand[] | string, plin: string, gol: string, coloana: string) =>
      typeof lista === 'string' ? lista : lista.length === 0 ? 'nimic' : `tot, ${areValoare(lista, coloana) ? plin : gol}`
    const clienti = await randuri(client, 'clienti_pentru_comenzi')
    noteaza('clienti_pentru_comenzi', actor, descrie(clienti, 'cu email', 'fără email și observații', 'email'))
    noteaza('culegatori_pentru_module', actor, descrie(await randuri(client, 'culegatori_pentru_module'), 'cu tarif', 'fără tarif', 'tarif_lei_kg'))
    noteaza('parcele_pentru_module', actor, descrie(await randuri(client, 'parcele_pentru_module'), 'cu suprafața și plantele', 'fără mărimi', 'suprafata_m2'))
    noteaza('tratamente_vechi', actor, descrie(await randuri(client, 'tratamente_vechi'), 'cu doză', 'fără doză', 'doza'))
    const magazin = await randuri(client, 'list_shop_orders_in_delivery_today')
    noteaza('list_shop_orders_in_delivery_today', actor, typeof magazin === 'string' ? magazin : 'răspunde')

    // Numele clientului pe comandă: prin legătură sau, fără drept pe Clienți, din lista minimă.
    const { data: comenzi } = await client.from('comenzi').select('client_id, clienti ( nume_client )').eq('tenant_id', a.tenantId).not('client_id', 'is', null).limit(1)
    const comanda = (comenzi as unknown as Array<{ client_id: string; clienti: Rand | null }> | null)?.[0]
    if (actor === 'proprietar A' || are(actor, 'comenzi')) {
      const dinLista = typeof clienti !== 'string' && clienti.some((rand) => rand.id === comanda?.client_id && rand.nume_client)
      noteaza('numele clientului pe comandă', actor, comanda?.clienti ? 'prin legătură' : dinLista ? 'din lista minimă' : 'lipsește')
    }
  }

  // Stocul vândabil și rezervările: aceleași cifre ca la proprietar, și după o comandă nouă a operatorului cu Comenzi.
  const stoc = async (client: SupabaseClient) => {
    const sumar = await client.rpc('get_sellable_cal1_stock_summary', { p_tenant_id: a.tenantId })
    const pe = await client.rpc('stoc_cal1_pe_cultura', { p_tenant_id: a.tenantId })
    if (sumar.error || pe.error) return { text: `eroare ${sumar.error?.code ?? pe.error?.code}`, sumar: null }
    const culturi = (pe.data as Rand[]).map((rand) => JSON.stringify(rand)).sort()
    return { text: JSON.stringify([sumar.data, culturi]), sumar: (sumar.data as Rand[])[0] }
  }
  const comparaStocul = async (cheie: string) => {
    const reper = await stoc(a.client)
    expect(reper.sumar, `${cheie}: ${reper.text}`).not.toBeNull()
    for (const actor of Object.keys(OPERATORI)) {
      const alLui = await stoc(actori[actor].client)
      noteaza(cheie, actor, alLui.text === reper.text ? 'la fel ca proprietarul' : alLui.text.startsWith('eroare') ? alLui.text : 'ALTE CIFRE')
    }
    return reper
  }
  const inainte = await comparaStocul('stocul vândabil și rezervările')
  const clientulComenzii = await prima('clienti')
  const produs = (await doar(a.client.from('comenzi').select('produs_id').eq('tenant_id', a.tenantId).limit(1), 'produs comandă')) as Rand[]
  const { data: comandaNoua, error: eroareComanda } = await actori['operator A'].client.from('comenzi').insert({
    tenant_id: a.tenantId, client_id: clientulComenzii.id, data_comanda: azi, data_livrare: azi, cantitate_kg: 1, pret_per_kg: 30,
    total: 30, status: 'confirmata', produs_id: produs[0]?.produs_id ?? null, observatii: marcaj,
  }).select('id').single()
  noteaza('comandă nouă', 'operator A', eroareComanda ? `refuzat (${eroareComanda.code})` : 'salvată')
  // Stocul se rezervă când comanda pleacă în livrare.
  const { error: eroareLivrare } = await actori['operator A'].client.rpc('set_comanda_in_delivery', { p_comanda_id: comandaNoua?.id })
  noteaza('comanda pusă în livrare', 'operator A', eroareLivrare ? `refuzat (${eroareLivrare.code})` : 'trece')
  const dupa = await comparaStocul('stocul cu 1 kg rezervat')
  for (const coloana of ['rezervat_activ_cal1_kg', 'disponibil_cal1_kg']) {
    const diferenta = Math.round((Number(dupa.sumar?.[coloana]) - Number(inainte.sumar?.[coloana])) * 100) / 100
    noteaza(`comanda de 1 kg în livrare: ${coloana}`, 'proprietar A', `${diferenta} kg`)
  }

  // O recoltare cap-coadă, cu parcela și culegătorul din ce vede operatorul.
  const recoltari = actori['operator Recoltări'].client
  const dinDrumul = async (functia: string, tabel: string, conditie: (rand: Rand) => boolean) => {
    const minim = await randuri(recoltari, functia)
    const lista = typeof minim === 'string' ? ((await recoltari.from(tabel).select('*').eq('tenant_id', a.tenantId)).data as Rand[] | null) ?? [] : minim
    return lista.find(conditie)
  }
  const parcelaLui = await dinDrumul('parcele_pentru_module', 'parcele', () => true)
  const culegator = await dinDrumul('culegatori_pentru_module', 'culegatori', (rand) => Number(rand.tarif_lei_kg) > 0)
  const { data: recoltare, error: eroareRecoltare } = await recoltari.rpc('create_recoltare_idempotent', {
    p_client_sync_id: crypto.randomUUID(), p_data: azi, p_parcela_id: parcelaLui?.id, p_culegator_id: culegator?.id, p_kg_cal1: 2, p_kg_cal2: 0,
    p_observatii: marcaj, p_tenant_id: a.tenantId,
  })
  noteaza('recoltare cap-coadă', 'operator Recoltări', eroareRecoltare ? `refuzat (${eroareRecoltare.code})` : `salvată${Number((recoltare as Rand).pret_lei_pe_kg_snapshot) > 0 ? ', cu tarif' : ', fără tarif'}`)

  // „Sar peste” din plan: politica lui nu mai întreabă `parcele` direct.
  const linie = await prima('planuri_tratament_linii')
  for (const [index, actor] of ['operator Tratamente', 'operator Recoltări'].entries()) {
    const { error } = await actori[actor].client
      .from('planuri_linii_sarite')
      .insert({ tenant_id: a.tenantId, plan_linie_id: linie.id, parcela_id: parcela.id, an: 2030 + index, motiv: marcaj })
    noteaza('„Sar peste” din plan', actor, error ? `refuzat (${error.code})` : 'salvată')
  }
  return rezultat
}

/** Fișierele pe care proba lui 42 nu le are: bonurile din Magazie și poza urcată peste aceeași cale. */
async function probaFisiere46(a: Ferma, actori: Record<string, Sesiune>): Promise<Drepturi> {
  const rezultat: Drepturi = { 'bonuri / magazie': {}, 'produse-photos, cu upsert': {} }
  const optiuni = { contentType: 'image/jpeg' }
  const dosar = `${a.tenantId}/magazie`
  const nume = `${crypto.randomUUID()}.jpg`
  const bonuri = (client: SupabaseClient) => client.storage.from('bonuri')
  expect((await bonuri(a.client).upload(`${dosar}/${nume}`, POZA, optiuni)).error).toBeNull()
  const create = [`${dosar}/${nume}`]
  for (const actor of Object.keys(OPERATORI)) {
    const depozit = bonuri(actori[actor].client)
    const alta = `${dosar}/${crypto.randomUUID()}.jpg`
    const urcare = await depozit.upload(alta, POZA, optiuni)
    if (!urcare.error) create.push(alta)
    const lista = await depozit.list(dosar)
    const inlocuire = await depozit.update(`${dosar}/${nume}`, POZA, optiuni)
    const stergere = await depozit.remove([`${dosar}/${nume}`])
    const sters = !stergere.error && stergere.data.length > 0
    if (sters) await bonuri(a.client).upload(`${dosar}/${nume}`, POZA, optiuni)
    rezultat['bonuri / magazie'][actor] = [
      `urcare ${urcare.error ? 'refuzat' : 'trece'}`,
      `listă ${lista.error ? 'refuzat' : lista.data.some((f) => f.name === nume) ? 'vede' : 'nu vede'}`,
      `înlocuire ${inlocuire.error ? 'refuzat' : 'trece'}`,
      `ștergere ${sters ? 'trece' : 'refuzat'}`,
    ].join(' | ')
  }
  await bonuri(a.client).remove(create)

  for (const actor of ['proprietar A', 'operator Produse']) {
    const depozit = actori[actor].client.storage.from('produse-photos')
    const cale = `${a.tenantId}/proba-46/${crypto.randomUUID()}.jpg`
    // Ca în aplicație: `upsert` de la prima urcare, apoi încă o dată peste aceeași cale.
    const noua = await depozit.upload(cale, POZA, { ...optiuni, upsert: true })
    const peste = await depozit.upload(cale, POZA, { ...optiuni, upsert: true })
    rezultat['produse-photos, cu upsert'][actor] = `poza nouă ${noua.error ? 'refuzat' : 'trece'} | peste ea ${peste.error ? 'refuzat' : 'trece'}`
    await depozit.remove([cale])
  }
  return rezultat
}

test('drepturile operatorului, pe sesiuni reale (promptul 46)', async ({ browser, baseURL }) => {
  test.setTimeout(1_500_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  const url = baseURL ?? 'http://localhost:3000'
  const a = await fermaNoua(browser, url)
  const b = await fermaNoua(browser, url)
  console.log(`[rls-proba-46] fermele demo: A ${a.tenantId}, B ${b.tenantId}`)
  const actori: Record<string, Sesiune> = { 'proprietar A': a, 'proprietar B': b, vizitator: { client: clientPublic(), userId: null } }
  for (const [nume, drepturi] of Object.entries(OPERATORI)) actori[nume] = await operatorNou(browser, url, a, drepturi)

  const peModule = await probaModule(a, actori)
  const { drepturi, goale } = await probaTabele(a, b, actori, (actor, tabel) =>
    !(actor in OPERATORI) || actor === 'operator A' || tabel in CITIRE || VECINE.includes(tabel) || tabel === 'association_members')
  const rezultat: Rezultat = {
    rulat_la: new Date().toISOString(),
    ferme: { A: a.tenantId, B: b.tenantId },
    fara_randuri_in_demo: goale,
    drepturi,
    stergere: await probaStergere(a, actori),
    fisiere: {
      ...(await probaFisiere(a, actori, ['vizitator', 'proprietar B', ...Object.keys(OPERATORI)])),
      ...(await probaFisiere46(a, actori)),
    },
    module: peModule,
  }
  const iesire = join(DOSAR, `rls-proba-${MOD}.json`)
  writeFileSync(iesire, `${JSON.stringify(rezultat, null, 2)}\n`)
  console.log(`[rls-proba-46] scris ${iesire}`)

  // Politicile noi de citire se sprijină pe asta: proprietarul trece de `operator_can_read`, la orice modul.
  for (const modul of FARM_MEMBER_MODULES) expect(peModule[`operator_can_read('${modul}')`]['proprietar A'], modul).toBe('true')
  if (MOD === '46-inainte') return

  const caleInainte = join(DOSAR, 'rls-proba-46-inainte.json')
  expect(existsSync(caleInainte), 'lipsește rls-proba-46-inainte.json').toBe(true)
  const inainte = JSON.parse(readFileSync(caleInainte, 'utf8')) as Rezultat
  const abateri: string[] = []
  let schimbate = 0
  for (const parte of PARTI) {
    for (const cheie of new Set([...Object.keys(inainte[parte]), ...Object.keys(rezultat[parte])])) {
      for (const actor of Object.keys(actori)) {
        const vechi = inainte[parte][cheie]?.[actor]
        const nou = rezultat[parte][cheie]?.[actor]
        if (vechi === undefined && nou === undefined) continue
        const bun = vechi === undefined ? '(lipsea înainte)' : asteptat(parte, cheie, actor, vechi)
        if (vechi !== nou) schimbate++
        if (typeof bun === 'string' ? bun !== nou : !bun.test(nou ?? '')) {
          abateri.push(`${parte} · ${cheie} · ${actor}:\n    înainte:  ${vechi}\n    așteptat: ${bun}\n    după:     ${nou}`)
        }
      }
    }
  }
  console.log(`[rls-proba-46] ${schimbate} schimbări, ${abateri.length} neașteptate${abateri.length ? `\n${abateri.join('\n')}` : ''}`)
  expect(abateri).toEqual([])
})
