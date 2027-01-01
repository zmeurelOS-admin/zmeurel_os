import type { BrowserContext, Route } from '@playwright/test'

import { accessLevelForModule, type FarmMemberModule, type FarmMemberModuleAccess } from '../../src/lib/farm-members/access'
import { tipDinActivitateVeche } from '../../src/lib/tratamente/model'
import type { Ferma } from './rls-ajutoare'

/**
 * Starea de după migrările promptului 46 și ale promptului 48, simulată în browserul unui operator, ca ecranele lui să se
 * poată proba înainte ca migrările să fie aplicate. Pornită DOAR cu `OPERATOR_SIMULAT=1`.
 *
 * Tabelele închise răspund gol, legătura `clienti ( nume_client )` vine `null`, iar funcțiile minime răspund cu rândurile
 * demo-ului (citite cu sesiunea proprietarului lui), filtrate după drepturile operatorului ca în SQL
 * (`20261213200000_…` și `20261217100000_…`; SQL-ul însuși e probat de `docs/redesign/rls/proba-48-local.mjs`).
 * Scrierile merg la bază, în demo. Jurnalul spune ce tabele închise a mai întrebat aplicația.
 */
export const OPERATOR_SIMULAT = process.env.OPERATOR_SIMULAT === '1'

type Rand = Record<string, unknown>
/** Tabelele închise de promptul 46: niciun operator de aici nu are Clienți, Culegători, Parcele sau Lucrări. */
const INCHISE_46 = ['clienti', 'culegatori', 'parcele', 'activitati_agricole', 'activitati_extra_season', 'culturi', 'etape_cultura', 'solar_climate_logs', 'culture_stage_logs', 'vanzari_butasi', 'vanzari_butasi_items']
/** Promptul 48: ale proprietarului. */
const INCHISE_PROPRIETAR = ['tenant_settings', 'ajustari_stoc', 'miscari_stoc', 'stock_reservations']
/** Promptul 48: cele care se deschid cu dreptul pe un modul. */
const INCHISE_PE_MODUL: Record<string, FarmMemberModule[]> = {
  recoltari: ['recoltari', 'culegatori'],
  aplicari_tratament: ['tratamente'],
  aplicari_tratament_produse: ['tratamente'],
  produse: ['produse'],
}

const COLOANE_46: Record<string, [tabel: string, coloane: string]> = {
  clienti_pentru_comenzi: ['clienti', 'id,id_client,nume_client,telefon,adresa,tip,pret_negociat_lei_kg,latitudine,longitudine'],
  culegatori_pentru_module: ['culegatori', 'id,nume_prenume,status_activ,tarif_lei_kg'],
  parcele_pentru_module: [
    'parcele',
    'id,id_parcela,nume_parcela,tip_fruct,soi_plantat,cultura,soi,tip_unitate,status,status_operational,rol,apare_in_dashboard,contribuie_la_productie,created_at,suprafata_m2,nr_plante,an_plantare,stadiu,mod_lastari,volum_solutie_l',
  ],
  culturi_solar_pentru_module: ['culturi', 'id,solar_id,tip_planta,soi,nr_plante,activa,created_at'],
  tratamente_vechi: ['activitati_agricole', 'id,id_activitate,data_aplicare,parcela_id,tip_activitate,produs_utilizat,timp_pauza_zile,status,created_at,doza,operator,observatii'],
}
const ANTETE = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'content-type': 'application/json; charset=utf-8' }
const raspunde = (route: Route, date: unknown, status = 200) =>
  route.fulfill({ status, headers: ANTETE, body: JSON.stringify(date) }).catch(() => undefined)

export interface JurnalOperator {
  tabeleInchise: string[]
  functii: string[]
}

type Functie = () => Promise<{ data: Rand[]; error: unknown }>

/** Funcțiile promptului 48, refăcute din rândurile demo-ului. */
function functii48(ferma: Ferma, drepturi: FarmMemberModuleAccess[]): Record<string, Functie> {
  const citeste = (modul: FarmMemberModule) => accessLevelForModule(drepturi, modul) !== null
  const scrie = (modul: FarmMemberModule) => accessLevelForModule(drepturi, modul) === 'write'
  const aiFermei = async (tabel: string, coloane: string) => {
    const { data, error } = await ferma.client.from(tabel).select(coloane).eq('tenant_id', ferma.tenantId)
    return { data: (data ?? []) as unknown as Rand[], error }
  }

  return {
    recoltari_pentru_module: async () => {
      const kg = citeste('recoltari') || citeste('culegatori') || citeste('parcele')
      const { data, error } = await aiFermei('recoltari', 'data,parcela_id,kg_cal1,kg_cal2,culegator_id,created_at')
      const pe = new Map<string, Rand[]>()
      for (const rand of kg || citeste('tratamente') ? data : []) {
        const cheie = `${rand.data}|${rand.parcela_id}`
        pe.set(cheie, [...(pe.get(cheie) ?? []), rand])
      }
      const suma = (grup: Rand[], coloana: string) => grup.reduce((total, rand) => total + Number(rand[coloana] ?? 0), 0)
      const rezultat = [...pe.values()].map((grup) => ({
        data: grup[0].data,
        parcela_id: grup[0].parcela_id,
        kg_cal1: kg ? suma(grup, 'kg_cal1') : null,
        kg_cal2: kg ? suma(grup, 'kg_cal2') : null,
        nr_culegatori: kg ? new Set(grup.map((rand) => rand.culegator_id).filter(Boolean)).size : null,
        created_at: kg ? grup.map((rand) => String(rand.created_at)).sort().at(-1) : null,
      }))
      return { data: rezultat.sort((a, b) => String(b.data).localeCompare(String(a.data))), error }
    },
    aplicari_pentru_module: async () => {
      const fisa = citeste('tratamente') || citeste('parcele')
      const pauza = citeste('recoltari')
      const { data, error } = await aiFermei(
        'aplicari_tratament',
        'id,parcela_id,status,data_planificata,data_aplicata,metoda_aplicare,tip_interventie,lot_id,created_at,produs_nume_manual,produs:produse_fitosanitare(nume_comercial,tip,phi_zile),produse:aplicari_tratament_produse(ordine,produs_nume_snapshot,tip_snapshot,phi_zile_snapshot)',
      )
      const rezultat: Rand[] = []
      for (const rand of data) {
        const antet = rand.produs as Rand | null
        const randuri = ((rand.produse ?? []) as Rand[]).map((p) => ({ ordine: p.ordine, nume: p.produs_nume_snapshot, tip: p.tip_snapshot, pauza_zile: p.phi_zile_snapshot }))
        const toate = randuri.length
          ? randuri.sort((a, b) => Number(a.ordine) - Number(b.ordine))
          : antet || rand.produs_nume_manual
            ? [{ ordine: 1, nume: antet?.nume_comercial ?? rand.produs_nume_manual, tip: antet?.tip ?? null, pauza_zile: antet?.phi_zile ?? null }]
            : []
        const cuPauza = toate.filter((p) => Number(p.pauza_zile) > 0)
        const vede = (fisa && (rand.status === 'aplicata' || rand.status === 'planificata')) || (pauza && rand.status === 'aplicata' && cuPauza.length > 0)
        if (!vede) continue
        const doarDinFisa = (coloana: string) => (fisa ? rand[coloana] : null)
        rezultat.push({
          id: rand.id,
          parcela_id: rand.parcela_id,
          status: rand.status,
          data_planificata: doarDinFisa('data_planificata'),
          data_aplicata: rand.data_aplicata,
          metoda_aplicare: doarDinFisa('metoda_aplicare'),
          tip_interventie: doarDinFisa('tip_interventie'),
          lot_id: doarDinFisa('lot_id'),
          created_at: rand.created_at,
          produse: fisa ? toate : cuPauza,
        })
      }
      return { data: rezultat.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))), error }
    },
    setari_pentru_module: async () => {
      const { data, error } = await aiFermei('tenant_settings', '*')
      const pret = scrie('comenzi') || scrie('clienti')
      const tratamente = citeste('tratamente')
      return {
        data: data.map((s) => {
          const perioada = s.pret_standard_perioada === 'varf' || s.pret_standard_perioada === 'mediu' ? s.pret_standard_perioada : 'inceput'
          return {
            are_loc: s.latitudine_default != null && s.longitudine_default != null,
            pret_standard_perioada: pret ? s.pret_standard_perioada : null,
            pret_standard_activ_lei_kg: pret ? s[`pret_standard_${perioada}_lei_kg`] : null,
            pret_prag_minim_lei_kg: pret ? (s.pret_prag_minim_lei_kg ?? null) : null,
            pret_prag_maxim_lei_kg: pret ? (s.pret_prag_maxim_lei_kg ?? null) : null,
            prag_capcane: tratamente ? (s.prag_capcane ?? null) : null,
            analize_public_implicit: tratamente ? (s.analize_public_implicit ?? null) : null,
          }
        }),
        error,
      }
    },
    produse_pentru_comenzi: async () => {
      if (!citeste('produse') && !citeste('comenzi')) return { data: [], error: null }
      return aiFermei('produse', 'id,nume,status,created_at')
    },
  }
}

export async function simuleazaDupaMigrari(context: BrowserContext, ferma: Ferma, drepturi: FarmMemberModuleAccess[]): Promise<JurnalOperator> {
  const jurnal: JurnalOperator = { tabeleInchise: [], functii: [] }
  const inchise = new Set([
    ...INCHISE_46,
    ...INCHISE_PROPRIETAR,
    ...Object.entries(INCHISE_PE_MODUL)
      .filter(([, module]) => !module.some((modul) => accessLevelForModule(drepturi, modul) !== null))
      .map(([tabel]) => tabel),
  ])
  const noi = functii48(ferma, drepturi)

  await context.route('**/rest/v1/**', async (route) => {
    const cerere = route.request()
    const url = new URL(cerere.url())
    const cale = url.pathname.split('/rest/v1/')[1] ?? ''

    const nume = cale.startsWith('rpc/') ? cale.slice(4) : ''
    if (noi[nume]) {
      jurnal.functii.push(nume)
      const { data, error } = await noi[nume]()
      return error ? raspunde(route, error, 400) : raspunde(route, data)
    }
    const functia = COLOANE_46[nume]
    if (functia) {
      jurnal.functii.push(nume)
      const { data, error } = await ferma.client.from(functia[0]).select(functia[1]).eq('tenant_id', ferma.tenantId)
      if (error) return raspunde(route, error, 400)
      const randuri = data as unknown as Rand[]
      return raspunde(route, functia[0] === 'activitati_agricole' ? randuri.filter((r) => tipDinActivitateVeche(String(r.tip_activitate ?? '')) !== null) : randuri)
    }
    if (cerere.method() !== 'GET') return route.fallback().catch(() => undefined)
    if (inchise.has(cale)) {
      // Verificarea coloanelor noi (`schema-features`) întreabă structura, nu rândurile.
      if (url.searchParams.get('limit') !== '1') jurnal.tabeleInchise.push(`${cale}?select=${url.searchParams.get('select')}`)
      const unul = (cerere.headers().accept ?? '').includes('vnd.pgrst.object')
      return unul ? raspunde(route, { code: 'PGRST116', message: 'Cannot coerce the result to a single JSON object', details: 'The result contains 0 rows' }, 406) : raspunde(route, [])
    }
    if (cale === 'comenzi' && (url.searchParams.get('select') ?? '').includes('clienti')) {
      const raspuns = await route.fetch().catch(() => null)
      if (!raspuns?.ok()) return route.fallback().catch(() => undefined)
      const date = (await raspuns.json()) as Rand | Rand[]
      return raspunde(route, Array.isArray(date) ? date.map((rand) => ({ ...rand, clienti: null })) : { ...date, clienti: null }, raspuns.status())
    }
    return route.fallback().catch(() => undefined)
  })
  return jurnal
}
