/**
 * „Descarcă ferma în Excel” (promptul 53, §2): ce foi are fișierul și ce scrie în fiecare. Funcții pure, fără Supabase și
 * fără biblioteca `xlsx`: intră rândurile din bază, ies foi cu titluri în română, nume în loc de id-uri, zile ca date,
 * sume și cantități ca numere. O foaie nouă se adaugă în `FOI`, cu tabelul din care vine și cele din care își ia numele.
 */
import { ETICHETA_PRELEVAT, ETICHETA_STATUS } from '@/lib/analize/model'
import { ETICHETA_TIP_CAPCANA, normalizeStatus, normalizeTip } from '@/lib/capcane/model'
import { comandaDinMagazin } from '@/lib/comenzi/display'
import { getDisplayOrderObservatii } from '@/lib/comenzi/shop-observations'
import { textAltele, tipLucrareDin, tipOriginalPentruAltele, titluLucrare } from '@/lib/lucrari/tipuri'
import { stripHiddenAgricultureMetadata } from '@/lib/parcele/crop-config'
import { cheieCultura, denumireCultura, textCulturaParcela } from '@/lib/parcele/culturi-ferma'
import { completeazaCulturiSolar, type RandCulturaSolar } from '@/lib/parcele/culturi-solar'
import { normalizeUnitateTip } from '@/lib/parcele/unitate'
import { incasariButasi, incasariVanzare, inBani } from '@/lib/rapoarte/registru/incasari'
import { citesteDocumentTip, citesteMetoda, textDocument } from '@/lib/rapoarte/registru/metoda'
import type { ButasiRegistru, IncasareJurnal, VanzareRegistru } from '@/lib/rapoarte/registru/tipuri'
import { etichetaRandPierdere } from '@/lib/stocuri/pierderi'
import { tipDinActivitateVeche, tipDinAplicare, type TipJurnal } from '@/lib/tratamente/model'
import { ziuaInRomania } from '@/lib/utils/bucharest-date'
import { normalizeForSearch } from '@/lib/utils/string'
import { ETICHETA_FEL_FARA_BANI, esteFelFaraBani } from '@/lib/vanzari/fara-pret'
import { isVanzareIncasata, vanzareRest } from '@/lib/vanzari/incasari'

export type Rand = Record<string, unknown>

/** Tabelele citite, cu coloana unică după care se pot citi pe pagini. */
export const TABELE_EXCEL = [
  'parcele',
  'culturi',
  'recoltari',
  'culegatori',
  'clienti',
  'comenzi',
  'vanzari',
  'vanzari_incasari',
  'cheltuieli_diverse',
  'investitii',
  'aplicari_tratament',
  'aplicari_tratament_produse',
  'activitati_agricole',
  'produse',
  'produse_fitosanitare',
  'magazie_produse',
  'magazie_miscari',
  'capcane_montate',
  'capcane_verificari',
  'analize_fructe',
  'analize_fructe_parcele',
  'analize_fructe_substante',
  'ajustari_stoc',
  'vanzari_butasi',
  'vanzari_butasi_items',
  'vanzari_butasi_plati',
] as const
export type TabelExcel = (typeof TABELE_EXCEL)[number]

export interface DateExcel {
  tabele: Partial<Record<TabelExcel, Rand[]>>
  /** Tabelele care nu s-au putut citi (nu cele care lipsesc din bază). */
  picate: TabelExcel[]
}

export type Celula = string | number | { zi: string } | null
export type FelColoana = 'text' | 'zi' | 'lei' | 'cantitate' | 'intreg'

export interface Foaie {
  nume: string
  coloane: { titlu: string; fel: FelColoana; latime: number }[]
  randuri: Celula[][]
}

export interface CarteFerma {
  foi: Foaie[]
  /** Foile care n-au putut fi făcute deloc. */
  lipsesc: string[]
  /** Foile făcute, dar cu o parte din date necitite (de exemplu fără numele parcelelor). */
  incomplete: string[]
}

const text = (valoare: unknown): string | null => {
  const curat = String(valoare ?? '').trim()
  return curat || null
}
/** Notele fără blocurile ascunse pe care aplicația le ține în același câmp (culturile parcelei, pauza). */
const note = (valoare: unknown): string | null => text(stripHiddenAgricultureMetadata(text(valoare)))
const numar = (valoare: unknown): number | null => {
  if (valoare === null || valoare === undefined || valoare === '') return null
  const n = Number(valoare)
  return Number.isFinite(n) ? n : null
}
/** Ziua din bază: `date` rămâne cum e, `timestamptz` devine ziua din România. */
export function zi(valoare: unknown): { zi: string } | null {
  const brut = String(valoare ?? '').trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(brut)) return { zi: brut }
  const moment = brut ? new Date(brut) : null
  return moment && !Number.isNaN(moment.getTime()) ? { zi: ziuaInRomania(moment) } : null
}
const inmultit = (a: unknown, b: unknown): number | null => {
  const [x, y] = [numar(a), numar(b)]
  return x === null || y === null ? null : Math.round(x * y * 100) / 100
}
const daNu = (valoare: unknown) => (valoare === true ? 'da' : valoare === false ? 'nu' : null)
const eticheta = (harta: Record<string, string>, valoare: unknown): string | null => {
  const cheie = text(valoare)
  return cheie ? (harta[cheie.toLowerCase()] ?? cheie) : null
}

const STARE_COMANDA = { noua: 'Nouă', confirmata: 'Confirmată', programata: 'Programată', in_livrare: 'În livrare', livrata: 'Livrată', anulata: 'Anulată' }
const FEL_PARCELA = { camp: 'Câmp', solar: 'Solar', livada: 'Livadă', cultura_mare: 'Cultură mare' }
const FEL_TRATAMENT: Record<TipJurnal, string> = { stropire: 'Stropire', fertirigare: 'Fertirigare', sol: 'La sol', altele: 'Altele' }
const STARE_TRATAMENT = { aplicata: 'Făcut', planificata: 'Planificat', reprogramata: 'Reprogramat', anulata: 'Anulat', omisa: 'Sărit', ciorna: 'Ciornă' }
const METODA = { cash: 'Numerar', card: 'Card', transfer: 'Transfer' }
const UNITATE = { kg_parcela: 'kg pe parcelă', ml_10l: 'ml la 10 l' }
const FEL_STOC = { pierdere: 'Pierdere', consum_propriu: 'Consum propriu', corectie_plus: 'Corecție în plus', corectie_minus: 'Corecție în minus', congelat: 'Congelat', procesat: 'Procesat', altul: 'Altul' }
const FEL_MAGAZIE = { intrare: 'Cumpărat', iesire_tratament: 'Folosit la tratament', corectie: 'Numărătoare' }

const metodaText = (valoare: unknown): string | null => {
  const metoda = citesteMetoda(text(valoare))
  return metoda ? METODA[metoda] : null
}
const documentText = (rand: Rand): string | null => text(textDocument(citesteDocumentTip(text(rand.document_tip)), text(rand.document_nr)))

/** Cultura și soiul unei parcele. „Zmeure Delniwa” fără soi scris separat = Zmeură, Delniwa. */
export function culturaSiSoi(parcela: Rand): { cultura: string | null; soi: string | null } {
  if (Array.isArray(parcela.culturi_solar) && parcela.culturi_solar.length > 0) {
    const culturi = parcela.culturi_solar as { cultura: string; soi: string | null }[]
    return { cultura: text(parcela.cultura), soi: text(culturi.map((item) => item.soi).filter(Boolean).join(', ')) }
  }
  const scris = textCulturaParcela({ cultura: text(parcela.cultura), tip_fruct: text(parcela.tip_fruct) })
  const cheie = cheieCultura(scris)
  const cultura = scris && cheie ? denumireCultura(cheie, scris).nume : null
  const soi = text(parcela.soi) ?? text(parcela.soi_plantat)
  const cuvinte = (scris ?? '').split(/\s+/)
  const restul = cuvinte.length > 1 && cheieCultura(cuvinte[0]) === cheie && normalizeForSearch(cuvinte[0]) !== cheie ? cuvinte.slice(1).join(' ') : null
  return { cultura, soi: soi ?? restul }
}

const numeCultura = (valoare: unknown): string | null => {
  const scris = text(valoare)
  const cheie = cheieCultura(scris)
  return scris && cheie ? denumireCultura(cheie, scris).nume : null
}

/** Tot ce caută o foaie în alte tabele, pregătit o singură dată. */
function faraId(tabele: DateExcel['tabele']) {
  const randuri = (tabel: TabelExcel): Rand[] => tabele[tabel] ?? []
  const dupaId = (tabel: TabelExcel) => new Map(randuri(tabel).map((rand) => [String(rand.id), rand]))
  const grupe = (tabel: TabelExcel, coloana: string): Map<string, Rand[]> => {
    const harta = new Map<string, Rand[]>()
    for (const rand of randuri(tabel)) {
      const cheie = String(rand[coloana] ?? '')
      const lista = harta.get(cheie)
      if (lista) lista.push(rand)
      else harta.set(cheie, [rand])
    }
    return harta
  }
  const parcele = dupaId('parcele')
  const clienti = dupaId('clienti')
  const culegatori = dupaId('culegatori')
  const comenzi = dupaId('comenzi')
  const vanzari = dupaId('vanzari')
  const produse = dupaId('produse')
  const fitosanitare = dupaId('produse_fitosanitare')
  const numeClient = (id: unknown, scris?: unknown) => text(clienti.get(String(id ?? ''))?.nume_client) ?? text(scris)
  return {
    randuri,
    grupe,
    comenzi,
    vanzari,
    parcela: (id: unknown) => text(parcele.get(String(id ?? ''))?.nume_parcela),
    client: numeClient,
    clientVanzare: (vanzare: Rand | undefined) =>
      vanzare ? numeClient(vanzare.client_id, comenzi.get(String(vanzare.comanda_id ?? ''))?.client_nume_manual) : null,
    culegator: (id: unknown) => text(culegatori.get(String(id ?? ''))?.nume_prenume),
    produs: (id: unknown) => text(produse.get(String(id ?? ''))?.nume),
    tratament: (id: unknown) => fitosanitare.get(String(id ?? '')),
  }
}
type Cauta = ReturnType<typeof faraId>

type Coloana<T> = [titlu: string, fel: FelColoana, valoare: (rand: T) => Celula, latime?: number]

interface DefinitieFoaie {
  nume: string
  /** Fără ele, foaia nu se poate face. */
  din: TabelExcel[]
  /** De aici vin doar nume sau completări: fără ele, foaia iese, dar incompletă. */
  ajutor: TabelExcel[]
  face: (cauta: Cauta) => { coloane: Coloana<never>[]; randuri: unknown[] }
}

function foaie<T>(nume: string, din: TabelExcel[], ajutor: TabelExcel[], randuri: (cauta: Cauta) => T[], coloane: (cauta: Cauta) => Coloana<T>[]): DefinitieFoaie {
  return { nume, din, ajutor, face: (cauta) => ({ coloane: coloane(cauta) as unknown as Coloana<never>[], randuri: randuri(cauta) }) }
}

/** Cele mai vechi întâi, după zi; la aceeași zi rămâne ordinea citirii. */
const dupaZi = (coloana: string) => (randuri: Rand[]) =>
  [...randuri].sort((a, b) => (zi(a[coloana])?.zi ?? '').localeCompare(zi(b[coloana])?.zi ?? ''))
const dupaNume = (coloana: string) => (randuri: Rand[]) =>
  [...randuri].sort((a, b) => String(a[coloana] ?? '').localeCompare(String(b[coloana] ?? ''), 'ro'))

const LATIME: Record<FelColoana, number> = { text: 22, zi: 12, lei: 12, cantitate: 12, intreg: 10 }

const vanzareBani = (v: Rand) => ({
  status_plata: text(v.status_plata) ?? '',
  cantitate_kg: numar(v.cantitate_kg) ?? 0,
  pret_lei_kg: numar(v.pret_lei_kg) ?? 0,
  suma_incasata_partial_lei: numar(v.suma_incasata_partial_lei),
})

const jurnalDin = (randuri: Rand[] | undefined, coloana: string): IncasareJurnal[] =>
  (randuri ?? []).map((rand) => ({ ...rand, sursa_id: String(rand[coloana]) }) as unknown as IncasareJurnal)

interface RandIncasare { zi: string; din: string; client: string | null; bani: number; jurnal: Rand | null }

/** Banii intrați, la ziua lor: aceeași regulă ca în Registrul de încasări și plăți. */
function incasari(cauta: Cauta): RandIncasare[] {
  const jurnalVanzari = cauta.grupe('vanzari_incasari', 'vanzare_id')
  const jurnalButasi = cauta.grupe('vanzari_butasi_plati', 'comanda_id')
  const rezultat: RandIncasare[] = []
  for (const vanzare of cauta.randuri('vanzari')) {
    for (const rand of incasariVanzare(vanzare as unknown as VanzareRegistru, jurnalDin(jurnalVanzari.get(String(vanzare.id)), 'vanzare_id'))) {
      rezultat.push({ zi: rand.data, din: 'Vânzare', client: cauta.clientVanzare(vanzare), bani: rand.bani, jurnal: rand.jurnal as unknown as Rand | null })
    }
  }
  for (const comanda of cauta.randuri('vanzari_butasi')) {
    for (const rand of incasariButasi(comanda as unknown as ButasiRegistru, jurnalDin(jurnalButasi.get(String(comanda.id)), 'comanda_id'))) {
      rezultat.push({ zi: rand.data, din: 'Material săditor', client: cauta.client(comanda.client_id, comanda.client_nume_manual), bani: rand.bani, jurnal: rand.jurnal as unknown as Rand | null })
    }
  }
  return rezultat.sort((a, b) => a.zi.localeCompare(b.zi))
}

interface RandTratament {
  zi: { zi: string } | null
  parcela: string | null
  fel: string
  produs: string | null
  substanta: string | null
  doza: number | null
  unitateDoza: string | null
  cantitate: number | null
  unitate: string | null
  pauza: number | null
  stare: string | null
  nota: string | null
}

/** Un rând pe produs; tratamentele fără produse și cele notate în vechile Activități au câte un rând. */
function tratamente(cauta: Cauta): RandTratament[] {
  const produse = cauta.grupe('aplicari_tratament_produse', 'aplicare_id')
  const rezultat: RandTratament[] = []
  const doza = (rand: Rand): Pick<RandTratament, 'doza' | 'unitateDoza'> => {
    const variante: [unknown, string][] = [
      [rand.doza_ml_per_hl, 'ml sau g la 100 l'],
      [rand.doza_l_per_ha, 'l sau kg la ha'],
      [rand.doza_g_per_planta, 'g pe plantă'],
    ]
    const gasita = variante.find(([valoare]) => (numar(valoare) ?? 0) > 0)
    return gasita ? { doza: numar(gasita[0]), unitateDoza: gasita[1] } : { doza: null, unitateDoza: text(rand.cantitate_text) }
  }
  for (const aplicare of cauta.randuri('aplicari_tratament')) {
    const catalog = cauta.tratament(aplicare.produs_id)
    const randuriProduse = [...(produse.get(String(aplicare.id)) ?? [])].sort((a, b) => (numar(a.ordine) ?? 0) - (numar(b.ordine) ?? 0))
    const comun = {
      zi: zi(aplicare.data_aplicata) ?? zi(aplicare.data_planificata),
      parcela: cauta.parcela(aplicare.parcela_id),
      fel: FEL_TRATAMENT[
        tipDinAplicare({ metoda_aplicare: text(aplicare.metoda_aplicare), produs: (catalog ?? null) as never, produse: randuriProduse as never })
      ],
      stare: eticheta(STARE_TRATAMENT, aplicare.status),
      nota: text(aplicare.observatii),
    }
    if (randuriProduse.length === 0) {
      const ml = numar(aplicare.cantitate_totala_ml)
      rezultat.push({
        ...comun,
        ...doza(aplicare),
        produs: text(catalog?.nume_comercial) ?? text(aplicare.produs_nume_manual),
        substanta: text(catalog?.substanta_activa),
        cantitate: ml,
        unitate: ml === null ? null : 'ml',
        pauza: numar(catalog?.phi_zile),
      })
      continue
    }
    for (const produs of randuriProduse) {
      const dinCatalog = cauta.tratament(produs.produs_id)
      rezultat.push({
        ...comun,
        ...doza(produs),
        produs: text(produs.produs_nume_snapshot) ?? text(dinCatalog?.nume_comercial) ?? text(produs.produs_nume_manual),
        substanta: text(produs.substanta_activa_snapshot) ?? text(dinCatalog?.substanta_activa),
        cantitate: numar(produs.cantitate_totala),
        unitate: eticheta(UNITATE, produs.unitate_cantitate),
        pauza: numar(produs.phi_zile_snapshot) ?? numar(dinCatalog?.phi_zile),
      })
    }
  }
  for (const veche of cauta.randuri('activitati_agricole')) {
    const tip = tipDinActivitateVeche(text(veche.tip_activitate))
    if (!tip) continue
    rezultat.push({
      zi: zi(veche.data_aplicare),
      parcela: cauta.parcela(veche.parcela_id),
      fel: FEL_TRATAMENT[tip],
      produs: text(veche.produs_utilizat),
      substanta: null,
      doza: null,
      unitateDoza: text(veche.doza),
      cantitate: null,
      unitate: null,
      pauza: numar(veche.timp_pauza_zile),
      stare: 'Făcut',
      nota: text(veche.observatii),
    })
  }
  return rezultat.sort((a, b) => (a.zi?.zi ?? '').localeCompare(b.zi?.zi ?? ''))
}

/** Un rând pe capcană verificată; grupul fără nicio verificare apare o dată. */
function capcane(cauta: Cauta): { grup: Rand; verificare: Rand | null }[] {
  const verificari = cauta.grupe('capcane_verificari', 'capcana_montata_id')
  return dupaZi('data_montare')(cauta.randuri('capcane_montate')).flatMap((grup): { grup: Rand; verificare: Rand | null }[] => {
    const randuri = dupaZi('data_verificare')(verificari.get(String(grup.id)) ?? [])
    return randuri.length > 0 ? randuri.map((verificare) => ({ grup, verificare })) : [{ grup, verificare: null }]
  })
}

/** Solariile își iau cultura, soiurile și plantele din tabelul `culturi`. */
function parceleCuSolarii(cauta: Cauta): Rand[] {
  const parcele = cauta.randuri('parcele') as unknown as Parameters<typeof completeazaCulturiSolar>[0]
  return completeazaCulturiSolar(parcele, cauta.randuri('culturi') as unknown as RandCulturaSolar[]) as unknown as Rand[]
}

export const FOI: readonly DefinitieFoaie[] = [
  foaie<Rand>('Parcele', ['parcele'], ['culturi'], (c) => dupaNume('nume_parcela')(parceleCuSolarii(c)), () => [
    ['Parcela', 'text', (r) => text(r.nume_parcela)],
    ['Unde', 'text', (r) => FEL_PARCELA[normalizeUnitateTip(text(r.tip_unitate))], 14],
    ['Cultura', 'text', (r) => culturaSiSoi(r).cultura, 16],
    ['Soiul', 'text', (r) => culturaSiSoi(r).soi, 18],
    ['Suprafața (m²)', 'cantitate', (r) => numar(r.suprafata_m2), 14],
    ['Plante', 'intreg', (r) => numar(r.nr_plante)],
    ['An plantare', 'text', (r) => text(r.an_plantare), 12],
    ['Starea', 'text', (r) => text(r.status), 12],
    ['Note', 'text', (r) => note(r.observatii), 40],
  ]),
  foaie<Rand>('Recoltări', ['recoltari'], ['parcele', 'culegatori'], (c) => dupaZi('data')(c.randuri('recoltari')), (c) => [
    ['Data', 'zi', (r) => zi(r.data)],
    ['Parcela', 'text', (r) => c.parcela(r.parcela_id)],
    ['Culegător', 'text', (r) => c.culegator(r.culegator_id)],
    ['Total kg', 'cantitate', (r) => numar(r.cantitate_kg) ?? (numar(r.kg_cal1) ?? 0) + (numar(r.kg_cal2) ?? 0)],
    ['Kg calitatea I', 'cantitate', (r) => numar(r.kg_cal1), 14],
    ['Kg calitatea a II-a', 'cantitate', (r) => numar(r.kg_cal2), 17],
    ['Tarif (lei/kg)', 'lei', (r) => numar(r.pret_lei_pe_kg_snapshot), 14],
    ['Plata culesului (lei)', 'lei', (r) => numar(r.valoare_munca_lei), 19],
    ['Note', 'text', (r) => note(r.observatii), 36],
  ]),
  foaie<Rand>('Culegători', ['culegatori'], [], (c) => dupaNume('nume_prenume')(c.randuri('culegatori')), () => [
    ['Numele', 'text', (r) => text(r.nume_prenume)],
    ['Telefon', 'text', (r) => text(r.telefon), 16],
    ['Angajare', 'text', (r) => text(r.tip_angajare), 14],
    ['Tarif (lei/kg)', 'lei', (r) => numar(r.tarif_lei_kg), 14],
    ['Din data', 'zi', (r) => zi(r.data_angajare)],
    ['Lucrează acum', 'text', (r) => daNu(r.status_activ), 14],
    ['Note', 'text', (r) => text(r.observatii), 36],
  ]),
  foaie<Rand>('Clienți', ['clienti'], [], (c) => dupaNume('nume_client')(c.randuri('clienti')), () => [
    ['Numele', 'text', (r) => text(r.nume_client)],
    ['Telefon', 'text', (r) => text(r.telefon), 16],
    ['Email', 'text', (r) => text(r.email), 26],
    ['Adresa', 'text', (r) => text(r.adresa), 36],
    ['Preț negociat (lei/kg)', 'lei', (r) => numar(r.pret_negociat_lei_kg), 20],
    ['Note', 'text', (r) => text(r.observatii), 36],
  ]),
  foaie<Rand>('Comenzi', ['comenzi'], ['clienti', 'produse'], (c) => dupaZi('data_comanda')(c.randuri('comenzi')), (c) => [
    ['Data comenzii', 'zi', (r) => zi(r.data_comanda) ?? zi(r.created_at), 14],
    ['Data livrării', 'zi', (r) => zi(r.data_livrare), 14],
    ['Client', 'text', (r) => c.client(r.client_id, r.client_nume_manual)],
    ['Telefon', 'text', (r) => text(r.telefon), 16],
    ['Produsul', 'text', (r) => c.produs(r.produs_id)],
    ['Cantitate (kg)', 'cantitate', (r) => numar(r.cantitate_kg), 14],
    ['Preț (lei/kg)', 'lei', (r) => numar(r.pret_per_kg), 13],
    ['Total (lei)', 'lei', (r) => numar(r.total)],
    ['Starea', 'text', (r) => eticheta(STARE_COMANDA, r.status), 13],
    ['Felul', 'text', (r) => felComanda(r.order_kind), 16],
    ['Unde se livrează', 'text', (r) => text(r.locatie_livrare), 32],
    ['Note', 'text', (r) => text(getDisplayOrderObservatii(text(r.observatii), comandaDinMagazin({ data_origin: text(r.data_origin) }))), 36],
  ]),
  foaie<Rand>('Vânzări', ['vanzari'], ['clienti', 'comenzi', 'produse'], (c) => dupaZi('data')(c.randuri('vanzari')), (c) => [
    ['Data', 'zi', (r) => zi(r.data)],
    ['Client', 'text', (r) => c.clientVanzare(r)],
    ['Produsul', 'text', (r) => c.produs(r.produs_id ?? c.comenzi.get(String(r.comanda_id ?? ''))?.produs_id)],
    ['Cantitate (kg)', 'cantitate', (r) => numar(r.cantitate_kg), 14],
    ['Preț (lei/kg)', 'lei', (r) => numar(r.pret_lei_kg), 13],
    ['Total (lei)', 'lei', (r) => inmultit(r.cantitate_kg, r.pret_lei_kg)],
    ['Felul', 'text', (r) => felComanda(c.comenzi.get(String(r.comanda_id ?? ''))?.order_kind), 16],
    ['Plata', 'text', (r) => (isVanzareIncasata(text(r.status_plata)) ? 'Încasată' : inBani(r.suma_incasata_partial_lei) > 0 ? 'Încasată în parte' : 'Neîncasată'), 16],
    ['Rest de încasat (lei)', 'lei', (r) => vanzareRest(vanzareBani(r) as never), 18],
    ['Note', 'text', (r) => text(r.observatii_ladite), 36],
  ]),
  foaie<RandIncasare>('Încasări', ['vanzari'], ['clienti', 'comenzi', 'vanzari_incasari', 'vanzari_butasi', 'vanzari_butasi_plati'], incasari, () => [
    ['Data', 'zi', (r) => zi(r.zi)],
    ['Din', 'text', (r) => r.din, 16],
    ['Client', 'text', (r) => r.client],
    ['Suma (lei)', 'lei', (r) => r.bani / 100],
    ['Cum s-a plătit', 'text', (r) => metodaText(r.jurnal?.metoda), 15],
    ['Document', 'text', (r) => (r.jurnal ? documentText(r.jurnal) : null)],
  ]),
  foaie<Rand>('Cheltuieli', ['cheltuieli_diverse'], ['parcele'], (c) => dupaZi('data')(c.randuri('cheltuieli_diverse')), (c) => [
    ['Data', 'zi', (r) => zi(r.data)],
    ['Categoria', 'text', (r) => text(r.categorie)],
    ['Ce', 'text', (r) => text(r.descriere), 36],
    ['Suma (lei)', 'lei', (r) => numar(r.suma_lei)],
    ['Furnizor', 'text', (r) => text(r.furnizor)],
    ['Parcela', 'text', (r) => c.parcela(r.parcela_id)],
    ['Cum s-a plătit', 'text', (r) => metodaText(r.metoda_plata), 15],
    ['Document', 'text', documentText],
  ]),
  foaie<Rand>('Investiții', ['investitii'], ['parcele'], (c) => dupaZi('data')(c.randuri('investitii')), (c) => [
    ['Data', 'zi', (r) => zi(r.data)],
    ['Categoria', 'text', (r) => text(r.categorie)],
    ['Ce', 'text', (r) => text(r.descriere), 36],
    ['Suma (lei)', 'lei', (r) => numar(r.suma_lei)],
    ['Furnizor', 'text', (r) => text(r.furnizor)],
    ['Parcela', 'text', (r) => c.parcela(r.parcela_id)],
    ['Cum s-a plătit', 'text', (r) => metodaText(r.metoda_plata), 15],
    ['Document', 'text', documentText],
  ]),
  foaie<RandTratament>(
    'Tratamente',
    ['aplicari_tratament'],
    ['aplicari_tratament_produse', 'activitati_agricole', 'parcele', 'produse_fitosanitare'],
    tratamente,
    () => [
      ['Data', 'zi', (r) => r.zi],
      ['Parcela', 'text', (r) => r.parcela],
      ['Felul', 'text', (r) => r.fel, 13],
      ['Produsul', 'text', (r) => r.produs, 26],
      ['Substanța activă', 'text', (r) => r.substanta, 24],
      ['Doza', 'cantitate', (r) => r.doza],
      ['Unitatea dozei', 'text', (r) => r.unitateDoza, 18],
      ['Cantitatea', 'cantitate', (r) => r.cantitate],
      ['Unitatea', 'text', (r) => r.unitate, 13],
      ['Pauza până la cules (zile)', 'intreg', (r) => r.pauza, 24],
      ['Starea', 'text', (r) => r.stare, 12],
      ['Note', 'text', (r) => r.nota, 36],
    ],
  ),
  foaie<Rand>('Magazie', ['magazie_miscari'], ['produse_fitosanitare', 'magazie_produse'], (c) => dupaZi('data')(c.randuri('magazie_miscari')), (c) => {
    const unitati = new Map(c.randuri('magazie_produse').map((rand) => [String(rand.produs_id), text(rand.unitate_stoc)]))
    return [
      ['Data', 'zi', (r) => zi(r.data)],
      ['Produsul', 'text', (r) => text(c.tratament(r.produs_id)?.nume_comercial), 26],
      ['Ce s-a întâmplat', 'text', (r) => eticheta(FEL_MAGAZIE, r.tip), 20],
      ['Cantitatea', 'cantitate', (r) => numar(r.cantitate)],
      ['Unitatea', 'text', (r) => unitati.get(String(r.produs_id)) ?? null, 10],
      ['Preț total (lei)', 'lei', (r) => numar(r.pret_total_lei), 15],
      ['Furnizor', 'text', (r) => text(r.furnizor)],
      ['Note', 'text', (r) => text(r.nota), 36],
    ]
  }),
  foaie<{ grup: Rand; verificare: Rand | null }>('Capcane', ['capcane_montate'], ['capcane_verificari', 'parcele'], capcane, (c) => [
    ['Parcela', 'text', (r) => c.parcela(r.grup.parcela_id)],
    ['Felul', 'text', (r) => ETICHETA_TIP_CAPCANA[normalizeTip(text(r.grup.tip_capcana))], 24],
    ['Câte capcane', 'intreg', (r) => numar(r.grup.nr_bucati), 13],
    ['Puse la', 'zi', (r) => zi(r.grup.data_montare)],
    ['Starea', 'text', (r) => (normalizeStatus(text(r.grup.status)) === 'activa' ? 'Active' : 'Scoase'), 10],
    ['Verificate la', 'zi', (r) => zi(r.verificare?.data_verificare), 13],
    ['Capcana nr.', 'intreg', (r) => numar(r.verificare?.capcana_nr), 12],
    ['Insecte prinse', 'intreg', (r) => numar(r.verificare?.nr_capturati), 14],
    ['Atractant schimbat', 'text', (r) => daNu(r.verificare?.atractant_schimbat), 18],
    ['Note', 'text', (r) => text(r.verificare ? r.verificare.observatii : r.grup.observatii), 36],
  ]),
  foaie<Rand>(
    'Analize',
    ['analize_fructe'],
    ['analize_fructe_parcele', 'analize_fructe_substante', 'parcele'],
    (c) => dupaZi('data_prelevare')(c.randuri('analize_fructe')),
    (c) => {
      const parcele = c.grupe('analize_fructe_parcele', 'analiza_id')
      const substante = c.grupe('analize_fructe_substante', 'analiza_id')
      return [
        ['Probă luată la', 'zi', (r) => zi(r.data_prelevare), 14],
        ['Parcele', 'text', (r) => text((parcele.get(String(r.id)) ?? []).map((p) => c.parcela(p.parcela_id)).filter(Boolean).join(', ')), 30],
        ['Cine a luat proba', 'text', (r) => eticheta(ETICHETA_PRELEVAT, r.prelevat_de), 18],
        ['Laboratorul', 'text', (r) => text(r.laborator)],
        ['Buletin nr.', 'text', (r) => text(r.buletin_numar), 14],
        ['Buletin din', 'zi', (r) => zi(r.buletin_data)],
        ['Rezultatul', 'text', (r) => eticheta(ETICHETA_STATUS, r.status), 16],
        ['Ce s-a analizat', 'text', (r) => text(r.ce_s_a_analizat), 30],
        [
          'Substanțe găsite (mg/kg)',
          'text',
          (r) =>
            text(
              (substante.get(String(r.id)) ?? [])
                .sort((a, b) => (numar(a.ordine) ?? 0) - (numar(b.ordine) ?? 0))
                .map((s) => [text(s.substanta), text(s.valoare_mg_kg)?.replace('.', ','), text(s.lmr_mg_kg) ? `(limita ${text(s.lmr_mg_kg)?.replace('.', ',')})` : null].filter(Boolean).join(' '))
                .join('; '),
            ),
          40,
        ],
        ['Note', 'text', (r) => text(r.nota), 36],
      ]
    },
  ),
  foaie<Rand>(
    'Lucrări',
    ['activitati_agricole'],
    ['parcele'],
    (c) => dupaZi('data_aplicare')(c.randuri('activitati_agricole').filter((rand) => tipDinActivitateVeche(text(rand.tip_activitate)) === null)),
    (c) => [
      ['Data', 'zi', (r) => zi(r.data_aplicare)],
      ['Parcela', 'text', (r) => c.parcela(r.parcela_id)],
      ['Lucrarea', 'text', (r) => numeLucrare(r), 26],
      ['Cine', 'text', (r) => text(r.operator)],
      ['Note', 'text', (r) => text(r.observatii), 40],
    ],
  ),
  foaie<Rand>('Stoc', ['ajustari_stoc'], [], (c) => dupaZi('data')(c.randuri('ajustari_stoc')), () => [
    ['Data', 'zi', (r) => zi(r.data)],
    ['Ce s-a întâmplat', 'text', (r) => etichetaRandPierdere({ tip: String(r.tip), categorie_pierdere: r.categorie_pierdere as never }) ?? eticheta(FEL_STOC, r.tip), 26],
    ['Cultura', 'text', (r) => numeCultura(r.cultura), 16],
    ['Kg (minus = scăzut)', 'cantitate', (r) => numar(r.delta_kg), 19],
    ['Note', 'text', (r) => text(r.motiv), 40],
  ]),
  foaie<Rand>('Butași', ['vanzari_butasi'], ['vanzari_butasi_items', 'clienti'], (c) => dupaZi('data_comanda')(c.randuri('vanzari_butasi')), (c) => {
    const soiuri = c.grupe('vanzari_butasi_items', 'comanda_id')
    const bucati = (r: Rand) => {
      const randuri = soiuri.get(String(r.id)) ?? []
      return randuri.length > 0 ? randuri.reduce((suma, s) => suma + (numar(s.cantitate) ?? 0), 0) : numar(r.cantitate_butasi)
    }
    return [
      ['Data comenzii', 'zi', (r) => zi(r.data_comanda) ?? zi(r.data), 14],
      ['Client', 'text', (r) => c.client(r.client_id, r.client_nume_manual)],
      [
        'Soiurile',
        'text',
        (r) => text((soiuri.get(String(r.id)) ?? []).map((s) => `${text(s.soi) ?? 'fără soi'} × ${numar(s.cantitate) ?? 0}`).join(', ')) ?? text(r.soi_butasi),
        34,
      ],
      ['Bucăți', 'intreg', bucati],
      ['Total (lei)', 'lei', (r) => numar(r.total_lei) ?? inmultit(bucati(r), r.pret_unitar_lei)],
      ['Primit până acum (lei)', 'lei', (r) => numar(r.avans_suma), 20],
      ['Livrare estimată', 'zi', (r) => zi(r.data_livrare_estimata), 15],
      ['Starea', 'text', (r) => eticheta(STARE_COMANDA, r.status), 13],
      ['Unde se livrează', 'text', (r) => text(r.adresa_livrare), 32],
      ['Note', 'text', (r) => text(r.observatii), 36],
    ]
  }),
]

function felComanda(fel: unknown): string | null {
  const scris = text(fel)
  if (!scris) return null
  return esteFelFaraBani(scris) ? ETICHETA_FEL_FARA_BANI[scris] : 'Vânzare'
}

/** Un tip vechi, necunoscut azi („Semănat”), se scrie cum a fost notat. */
function numeLucrare(rand: Rand): string {
  const scris = text(rand.tip_activitate)
  return tipOriginalPentruAltele(scris) ?? titluLucrare({ tip: tipLucrareDin(scris) ?? 'altele', ceAiFacut: textAltele(scris) })
}

/** Foile fișierului (fără „Despre”), în ordinea lor. O foaie fără rânduri lipsește. */
export function foiFerma(date: DateExcel): CarteFerma {
  const cauta = faraId(date.tabele)
  const picate = new Set(date.picate)
  const carte: CarteFerma = { foi: [], lipsesc: [], incomplete: [] }
  for (const definitie of FOI) {
    if (definitie.din.some((tabel) => picate.has(tabel))) {
      carte.lipsesc.push(definitie.nume)
      continue
    }
    const { coloane, randuri } = definitie.face(cauta)
    if (randuri.length === 0) {
      // Goală doar fiindcă o parte n-a putut fi citită (tratamentele vechi, de exemplu): omul află.
      if (definitie.ajutor.some((tabel) => picate.has(tabel) && tabel !== 'parcele' && tabel !== 'clienti')) carte.incomplete.push(definitie.nume)
      continue
    }
    if (definitie.ajutor.some((tabel) => picate.has(tabel))) carte.incomplete.push(definitie.nume)
    carte.foi.push({
      nume: definitie.nume,
      coloane: coloane.map(([titlu, fel, , latime]) => ({ titlu, fel, latime: latime ?? LATIME[fel] })),
      randuri: randuri.map((rand) => coloane.map(([, , valoare]) => valoare(rand as never))),
    })
  }
  return carte
}
