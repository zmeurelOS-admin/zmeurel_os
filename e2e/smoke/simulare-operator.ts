import type { BrowserContext, Route } from '@playwright/test'

import { tipDinActivitateVeche } from '../../src/lib/tratamente/model'
import type { Ferma } from './rls-ajutoare'

/**
 * Starea de după migrările promptului 46, simulată în browserul operatorului cu Recoltări, Comenzi și Tratamente: ca
 * ecranele lui să se poată proba înainte ca migrările să fie aplicate. Pornită DOAR cu `OPERATOR_SIMULAT=1`.
 *
 * Tabelele închise răspund gol, legătura `clienti ( nume_client )` vine `null`, iar funcțiile minime răspund cu rândurile
 * demo-ului (citite cu sesiunea proprietarului lui), pe coloanele din `20261213200000_operator_drum_minim.sql`.
 * Scrierile merg la bază, în demo. Jurnalul spune ce tabele închise a mai întrebat aplicația.
 */
export const OPERATOR_SIMULAT = process.env.OPERATOR_SIMULAT === '1'

type Rand = Record<string, unknown>
const INCHISE = ['clienti', 'culegatori', 'parcele', 'activitati_agricole', 'activitati_extra_season', 'culturi', 'etape_cultura', 'solar_climate_logs', 'culture_stage_logs', 'vanzari_butasi', 'vanzari_butasi_items']
const COLOANE: Record<string, [tabel: string, coloane: string]> = {
  clienti_pentru_comenzi: ['clienti', 'id,id_client,nume_client,telefon,adresa,tip,pret_negociat_lei_kg,latitudine,longitudine'],
  culegatori_pentru_module: ['culegatori', 'id,nume_prenume,status_activ,tarif_lei_kg'],
  parcele_pentru_module: [
    'parcele',
    'id,id_parcela,nume_parcela,tip_fruct,soi_plantat,cultura,soi,tip_unitate,status,status_operational,rol,apare_in_dashboard,contribuie_la_productie,created_at,suprafata_m2,nr_plante,an_plantare,stadiu,mod_lastari,volum_solutie_l',
  ],
  tratamente_vechi: ['activitati_agricole', 'id,id_activitate,data_aplicare,parcela_id,tip_activitate,produs_utilizat,timp_pauza_zile,status,created_at,doza,operator,observatii'],
}
const ANTETE = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', 'content-type': 'application/json; charset=utf-8' }
const raspunde = (route: Route, date: unknown, status = 200) =>
  route.fulfill({ status, headers: ANTETE, body: JSON.stringify(date) }).catch(() => undefined)

export interface JurnalOperator {
  tabeleInchise: string[]
  functii: string[]
}

export async function simuleazaDupaMigrari(context: BrowserContext, ferma: Ferma): Promise<JurnalOperator> {
  const jurnal: JurnalOperator = { tabeleInchise: [], functii: [] }
  await context.route('**/rest/v1/**', async (route) => {
    const cerere = route.request()
    const url = new URL(cerere.url())
    const cale = url.pathname.split('/rest/v1/')[1] ?? ''

    const functia = cale.startsWith('rpc/') ? COLOANE[cale.slice(4)] : undefined
    if (functia) {
      jurnal.functii.push(cale.slice(4))
      const { data, error } = await ferma.client.from(functia[0]).select(functia[1]).eq('tenant_id', ferma.tenantId)
      if (error) return raspunde(route, error, 400)
      const randuri = data as unknown as Rand[]
      return raspunde(route, functia[0] === 'activitati_agricole' ? randuri.filter((r) => tipDinActivitateVeche(String(r.tip_activitate ?? '')) !== null) : randuri)
    }
    if (cerere.method() !== 'GET') return route.fallback().catch(() => undefined)
    if (INCHISE.includes(cale)) {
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
