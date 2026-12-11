/**
 * Fișa de desktop a unei aplicări de tratament (promptul 39, §1): ce intră în grilă și în tabelul produselor, din
 * datele pe care pagina le are deja (rândul din jurnal, parcelele, ieșirile și stocul magaziei, stadiile, catalogul,
 * echipa). Funcții pure; componenta doar le așază.
 */
import { formatCantitateStoc } from '@/lib/magazie/unitati'
import { eticheta, textRepetare, type LiniePlan } from '@/lib/plan/model'
import { stadiuLaData, type StadiuRand } from '@/lib/plan/stadii'
import { normalizeStadiu } from '@/lib/parcele/stadii-canonic'
import { stadiuPentruPlan } from '@/lib/parcele/lastari'

import { formatDoza, type UnitateProdus } from './doze'
import { produseLot, textParcele, type RandJurnal } from './jurnal'
import { ETICHETA_TIP, type AplicareProdusRow, type AplicareRow } from './model'
import { zileText, ziCuDataRo, ZiCuDataRo, ziuaRo } from './zile'

export interface ElementGrilaFisa {
  cheie: string
  eticheta: string
  valoare: string
  lat?: 2 | 3
  /** Textul întreg, când valoarea e scurtată. */
  titlu?: string
}

export interface RandProdusFisa {
  cheie: string
  produs: string
  doza: string
  cantitate: string
  /** „−110 g · rămân 0,89 kg”; „—” fără magazie. */
  magazie: string
  /** „a 2-a din 3 pe sezon” (din catalog și aplicările sezonului); `null` fără maxim pe etichetă. */
  sezon: string | null
}

export interface ParcelaFisa {
  id: string
  suprafata_m2?: number | null
  cultura?: string | null
  tip_fruct?: string | null
}

export interface IesireFisa {
  aplicare_produs_id: string
  produs_id: string
  cantitate: number
  unitate: string | null
}

export interface StocFisa {
  produs_id: string
  stoc: number
  unitate: string | null
}

export interface CatalogFisa {
  nr_max_aplicari_per_sezon: number | null
  interval_min_aplicari_zile: number | null
}

export interface CineFisa {
  /** Utilizatorul curent. */
  userId: string | null
  esteOperator: boolean
  /** Proprietarul fermei (pentru operator, din carcasă). */
  ownerUserId: string | null
  /** Proprietarul: numele oamenilor din Echipa, după `user_id`. */
  numeMembri: ReadonlyMap<string, string>
}

export interface IntrareFisaAplicare {
  rand: RandJurnal
  numeParcele: ReadonlyMap<string, string>
  parcele: readonly ParcelaFisa[]
  iesiri: readonly IesireFisa[]
  /** `null` = fără magazie (fără migrare). */
  stoc: readonly StocFisa[] | null
  /** Toate aplicările citite (pentru „a N-a din M pe sezon”). */
  aplicari: readonly AplicareRow[]
  catalog: ReadonlyMap<string, CatalogFisa>
  stadii: readonly StadiuRand[]
  cine: CineFisa
  /** Liniile planurilor, după id (pentru caseta „Din plan”). */
  liniiPlan?: ReadonlyMap<string, { linie: LiniePlan; plan: { nume: string; cultura_tip: string } }>
}

export interface FisaAplicare {
  titlu: string
  /** „din planul …”, „Importat din Activități”. */
  context: string | null
  grila: ElementGrilaFisa[]
  produse: RandProdusFisa[]
  /** Linia planului, dacă aplicarea vine din plan. */
  dinPlan: { plan: string; stadiu: string; scop: string | null; repetare: string | null } | null
  nota: string | null
}

/** Metodele salvate pe aplicare (`metoda_aplicare`, aceleași ca la `tipDinAplicare`). */
const METODE: Record<string, string> = {
  foliar: 'Foliar (stropire)',
  fertirigare: 'Fertirigare',
  fertilizare_baza: 'Fertilizare de bază',
  granulat_sol: 'Granulat la sol',
}

const numar = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

const formatNumar = (value: number, zecimale = 0) => new Intl.NumberFormat('ro-RO', { maximumFractionDigits: zecimale }).format(value)

const numeProdus = (produs: Pick<AplicareProdusRow, 'produs_nume_snapshot' | 'produs_nume_manual'>) =>
  produs.produs_nume_snapshot?.trim() || produs.produs_nume_manual?.trim() || 'Produs'

/** Produsele unei aplicări; aplicările vechi țin produsul în antet. */
function produseAplicare(aplicare: AplicareRow): AplicareProdusRow[] {
  if (aplicare.produse.length > 0) return [...aplicare.produse].sort((a, b) => a.ordine - b.ordine)
  if (!aplicare.produs && !aplicare.produs_nume_manual) return []
  return [
    {
      id: aplicare.id,
      ordine: 1,
      produs_id: aplicare.produs_id,
      produs_nume_manual: aplicare.produs_nume_manual,
      produs_nume_snapshot: aplicare.produs?.nume_comercial ?? aplicare.produs_nume_manual ?? 'Produs',
      substanta_activa_snapshot: null,
      tip_snapshot: aplicare.produs?.tip ?? null,
      frac_irac_snapshot: aplicare.produs?.frac_irac ?? null,
      phi_zile_snapshot: aplicare.produs?.phi_zile ?? null,
      doza_ml_per_hl: aplicare.doza_ml_per_hl,
      doza_l_per_ha: aplicare.doza_l_per_ha,
      cantitate_totala: null,
      unitate_cantitate: null,
      cantitate_text: null,
    },
  ]
}

const unitateMica = (unitate: string | null | undefined): UnitateProdus => (unitate === 'g' || unitate === 'kg' ? 'g' : 'ml')

/** Doza scrisă pe produs: „100 ml / 100 l”, „1 kg / ha”, „2 g/pl”; „—” fără doză. */
export function textDoza(produs: AplicareProdusRow): string {
  const hl = numar(produs.doza_ml_per_hl)
  if (hl !== null && hl > 0) return formatDoza(hl, 'hl', unitateMica(produs.unitate_cantitate))
  const ha = numar(produs.doza_l_per_ha)
  if (ha !== null && ha > 0) return formatDoza(ha, 'ha', unitateMica(produs.unitate_cantitate))
  const g = numar(produs.doza_g_per_planta)
  if (g !== null && g > 0) return `${formatNumar(g, 2)} g/pl`
  return '—'
}

/**
 * Apa la ha (decizia 8): volumul soluției nu se salvează pe aplicare; îl deduc doar din doza la 100 l și cantitatea
 * folosită (`cantitate / doză × 100` = litri), împărțit la suprafața parcelelor. Altfel `null`.
 */
export function apaLaHa(aplicari: readonly AplicareRow[], parcele: readonly ParcelaFisa[]): number | null {
  const suprafete = new Map(parcele.map((parcela) => [parcela.id, Math.max(0, numar(parcela.suprafata_m2) ?? 0) / 10_000]))
  let litri = 0
  let ha = 0
  for (const aplicare of aplicari) {
    const suprafata = suprafete.get(aplicare.parcela_id) ?? 0
    if (!(suprafata > 0)) continue
    const produs = produseAplicare(aplicare).find((item) => {
      const doza = numar(item.doza_ml_per_hl)
      const cantitate = numar(item.cantitate_totala)
      return doza !== null && doza > 0 && cantitate !== null && cantitate > 0 && (item.unitate_cantitate === 'ml' || item.unitate_cantitate === 'g')
    })
    if (!produs) continue
    litri += (Number(produs.cantitate_totala) / Number(produs.doza_ml_per_hl)) * 100
    ha += suprafata
  }
  if (!(ha > 0) || !(litri > 0)) return null
  return Math.round(litri / ha)
}

/** Stadiul la aplicare: cel notat pe aplicare, altfel stadiul parcelei din ziua aplicării (ca „Plan nou din anul trecut”). */
export function stadiuAplicare(
  aplicari: readonly AplicareRow[],
  zi: string | null,
  stadii: readonly StadiuRand[],
  parcele: readonly ParcelaFisa[],
): string | null {
  const cultura = new Map(parcele.map((parcela) => [parcela.id, parcela.cultura ?? parcela.tip_fruct ?? null]))
  const texte: string[] = []
  for (const aplicare of aplicari) {
    const culturaTip = cultura.get(aplicare.parcela_id) ?? null
    const notat = aplicare.stadiu_la_aplicare ? stadiuPentruPlan(normalizeStadiu(aplicare.stadiu_la_aplicare), null, null) : null
    const cohort = aplicare.cohort_la_aplicare === 'floricane' || aplicare.cohort_la_aplicare === 'primocane' ? aplicare.cohort_la_aplicare : null
    const cod = notat ?? (zi && aplicare.status === 'aplicata' ? stadiuLaData(stadii, aplicare.parcela_id, zi) : null)
    if (!cod) continue
    const text = eticheta(cod, culturaTip, notat ? cohort : null)
    if (!texte.includes(text)) texte.push(text)
  }
  return texte.length > 0 ? texte.join(' · ') : null
}

/** Cine a notat: „Tu”; proprietarul vede numele din Echipa; operatorul „Proprietarul” / „Un coleg” (decizia 4). */
export function cineANotat(createdBy: string | null | undefined, cine: CineFisa): string | null {
  if (!createdBy) return null
  if (cine.userId && createdBy === cine.userId) return 'Tu'
  if (cine.esteOperator) return cine.ownerUserId && createdBy === cine.ownerUserId ? 'Proprietarul' : 'Un coleg'
  return cine.numeMembri.get(createdBy) ?? 'Un om din echipă'
}

const cheieProdus = (produs: Pick<AplicareProdusRow, 'produs_id' | 'produs_nume_snapshot' | 'produs_nume_manual'>) =>
  produs.produs_id ? `id:${produs.produs_id}` : `nume:${numeProdus(produs).toLocaleLowerCase('ro-RO')}`

/**
 * „a N-a din M pe sezon”: aplicările făcute ale produsului pe parcelele lotului, în anul aplicării, până la ea
 * inclusiv (aceeași regulă ca avertizarea „maximum pe sezon” din formular). Pe mai multe parcele: cea cu cele mai multe.
 */
export function textSezon(
  produs: Pick<AplicareProdusRow, 'produs_id' | 'produs_nume_snapshot' | 'produs_nume_manual'>,
  lot: readonly AplicareRow[],
  zi: string | null,
  aplicari: readonly AplicareRow[],
  catalog: ReadonlyMap<string, CatalogFisa>,
): string | null {
  const max = produs.produs_id ? numar(catalog.get(produs.produs_id)?.nr_max_aplicari_per_sezon) : null
  if (max === null || max <= 0 || !zi) return null
  const an = zi.slice(0, 4)
  const cheie = cheieProdus(produs)
  let cele = 0
  for (const parcelaId of new Set(lot.map((aplicare) => aplicare.parcela_id))) {
    const zile = new Set<string>()
    for (const aplicare of aplicari) {
      if (aplicare.parcela_id !== parcelaId || aplicare.status !== 'aplicata') continue
      const ziua = ziuaRo(aplicare.data_aplicata)
      if (!ziua || ziua.slice(0, 4) !== an || ziua > zi) continue
      if (produseAplicare(aplicare).some((item) => cheieProdus(item) === cheie)) zile.add(ziua)
    }
    cele = Math.max(cele, zile.size)
  }
  if (cele === 0) return `maximum ${max} pe sezon`
  return `a ${cele}-a din ${max} pe sezon`
}

export function fisaAplicare(intrare: IntrareFisaAplicare): FisaAplicare {
  const { rand } = intrare
  const lot = rand.aplicari
  const prima = lot[0] ?? null
  const titlu = `${ETICHETA_TIP[rand.tip]}${rand.zi ? ` · ${ZiCuDataRo(rand.zi)}` : ''}`

  // Produsele: aceleași chei și aceeași ordine ca `produseLot` (cantitatea afișată în jurnal).
  const cantitati = produseLot(lot, rand.tip)
  const peProdus = new Map<string, { produs: AplicareProdusRow; randuri: AplicareProdusRow[] }>()
  for (const aplicare of lot) {
    for (const produs of produseAplicare(aplicare)) {
      const cheie = `${produs.ordine}:${numeProdus(produs).toLocaleLowerCase('ro-RO')}`
      const curent = peProdus.get(cheie)
      if (curent) curent.randuri.push(produs)
      else peProdus.set(cheie, { produs, randuri: [produs] })
    }
  }
  const stocPeProdus = new Map((intrare.stoc ?? []).map((item) => [item.produs_id, item]))
  const produse: RandProdusFisa[] = rand.importat
    ? rand.produse.map((produs, index) => ({ cheie: `${index}`, produs: produs.nume, doza: '—', cantitate: produs.cantitate ?? '—', magazie: '—', sezon: null }))
    : [...peProdus.entries()].map(([cheie, { produs, randuri }], index) => {
        const iduri = new Set(randuri.map((item) => item.id))
        const iesiri = intrare.iesiri.filter((iesire) => iduri.has(iesire.aplicare_produs_id))
        const scos = iesiri.reduce((suma, iesire) => suma + (Number(iesire.cantitate) || 0), 0)
        const stoc = produs.produs_id ? stocPeProdus.get(produs.produs_id) : undefined
        const parti: string[] = []
        if (scos > 0) parti.push(formatCantitateStoc(-scos, iesiri[0]?.unitate ?? null))
        if (stoc && intrare.stoc) parti.push(`rămân ${formatCantitateStoc(stoc.stoc, stoc.unitate)}`)
        return {
          cheie,
          produs: numeProdus(produs),
          doza: textDoza(produs),
          cantitate: cantitati[index]?.cantitate ?? '—',
          magazie: rand.stare === 'planificat' && stoc ? `în stoc ${formatCantitateStoc(stoc.stoc, stoc.unitate)}` : parti.join(' · ') || '—',
          sezon: textSezon(produs, lot, rand.stare === 'facut' ? rand.zi : null, intrare.aplicari, intrare.catalog),
        }
      })

  const metoda = prima?.metoda_aplicare ? (METODE[prima.metoda_aplicare] ?? prima.metoda_aplicare) : null
  const apa = rand.tip === 'stropire' ? apaLaHa(lot, intrare.parcele) : null
  const stadiu = stadiuAplicare(lot, rand.zi, intrare.stadii, intrare.parcele)
  const parceleText = textParcele(rand.parcelaIds, intrare.numeParcele)
  const pauza = rand.pauza
    ? `${zileText(rand.pauza.zile)}${rand.pauza.produs ? ` (${rand.pauza.produs})` : ''}${rand.pauza.panaLa ? ` · până ${ziCuDataRo(rand.pauza.panaLa)}` : ''}`
    : 'Fără pauză'
  const cine = cineANotat(prima?.created_by, intrare.cine)

  const grila: ElementGrilaFisa[] = [
    { cheie: 'data', eticheta: rand.stare === 'planificat' ? 'Planificat pe' : 'Făcut pe', valoare: rand.zi ? ZiCuDataRo(rand.zi) : 'Fără dată' },
    { cheie: 'tip', eticheta: 'Tipul', valoare: ETICHETA_TIP[rand.tip] },
    { cheie: 'metoda', eticheta: 'Metoda', valoare: metoda ?? '—' },
    { cheie: 'parcele', eticheta: rand.parcelaIds.length > 1 ? 'Parcelele' : 'Parcela', valoare: parceleText, lat: rand.parcelaIds.length > 2 ? 2 : undefined, titlu: parceleText },
    { cheie: 'stadiu', eticheta: 'Stadiul', valoare: stadiu ?? '—' },
    { cheie: 'apa', eticheta: 'Apa la ha', valoare: apa !== null ? `~${formatNumar(apa)} l/ha` : '—' },
    { cheie: 'pauza', eticheta: 'Pauza până la cules', valoare: pauza, lat: rand.pauza?.panaLa ? 2 : undefined },
    { cheie: 'cine', eticheta: 'Cine', valoare: cine ?? '—' },
  ]
  if (prima?.scop?.trim()) grila.push({ cheie: 'scop', eticheta: 'Scopul', valoare: prima.scop.trim() })

  const linie = prima?.plan_linie_id ? intrare.liniiPlan?.get(prima.plan_linie_id) : undefined
  const dinPlan = linie
    ? {
        plan: linie.plan.nume,
        stadiu: eticheta(linie.linie.stadiu, linie.plan.cultura_tip, linie.linie.cohort),
        scop: linie.linie.scop,
        repetare: textRepetare(linie.linie.repetare),
      }
    : null

  const note = [...new Set(lot.map((aplicare) => aplicare.observatii?.trim()).filter((nota): nota is string => Boolean(nota)))]

  return {
    titlu,
    context: rand.importat ? 'Importat din Activități' : dinPlan ? `din planul ${dinPlan.plan}` : prima?.plan_linie_id ? 'din plan' : null,
    grila,
    produse,
    dinPlan,
    nota: note.length > 0 ? note.join(' · ') : null,
  }
}
