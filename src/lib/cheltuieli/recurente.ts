/**
 * Cheltuieli recurente (promptul 38-financiar, §3): o regulă (categorie, descriere, an, 12 sume pe lună) generează
 * câte o cheltuială obișnuită pe lună, pe ziua 1, legată de regulă (`regula_recurenta_id`, `is_auto_generated`).
 *
 * - „Sumă pe lună”: 12 valori, fiecare ≥ 0 (combustibil 700 × 5, 1.500, 2.500 …);
 * - „Sumă pe an”: împărțită pe luni cu totalul exact (1.000 → 83,33 × 11 + 83,37);
 * - cheia fiecărei luni e derivată din id-ul regulii, deci a doua salvare nu dublează nimic;
 * - fiecare lună rămâne editabilă: la modificarea regulii, lunile încă la suma planificată se actualizează, cele
 *   modificate (sau șterse) de mână rămân cum sunt.
 *
 * Funcții pure, testate.
 */
import { round2 } from '@/lib/format-ro'

export type ModRecurenta = 'lunar' | 'anual'

export const LUNI_SCURT = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'noi', 'dec'] as const
export const LUNI_LUNG = [
  'ianuarie',
  'februarie',
  'martie',
  'aprilie',
  'mai',
  'iunie',
  'iulie',
  'august',
  'septembrie',
  'octombrie',
  'noiembrie',
  'decembrie',
] as const

export interface RegulaRecurenta {
  id: string
  categorie: string
  descriere: string
  furnizor: string | null
  an: number
  mod: ModRecurenta
  /** 12 valori, ianuarie … decembrie. */
  valori_luni: number[]
  suma_anuala: number | null
}

/** Rândul generat, cum îl citește aplicația din `cheltuieli_diverse`. */
export interface RandRecurent {
  id: string
  client_sync_id: string | null
  data: string
  categorie: string | null
  descriere: string | null
  furnizor: string | null
  suma_lei: number | null
  regula_recurenta_id: string | null
}

const valoare = (value: unknown) => {
  const numar = Number(value)
  return Number.isFinite(numar) && numar > 0 ? round2(numar) : 0
}

/** Cele 12 valori curățate (lipsă, negativ sau text → 0). */
export function normalizeazaLuni(valori: readonly unknown[]): number[] {
  return Array.from({ length: 12 }, (_, index) => valoare(valori[index]))
}

/** Suma anuală împărțită pe luni, cu restul în decembrie: totalul iese exact. */
export function imparteAnual(suma: number): number[] {
  const total = valoare(suma)
  const luna = Math.floor((total / 12) * 100) / 100
  const ultima = round2(total - luna * 11)
  return [...Array.from({ length: 11 }, () => luna), ultima]
}

export function totalRegula(valori: readonly number[]): number {
  return round2(normalizeazaLuni(valori).reduce((suma, lei) => suma + lei, 0))
}

/** Câte luni au sumă (se generează doar acelea). */
export function luniCuSuma(valori: readonly number[]): number {
  return normalizeazaLuni(valori).filter((lei) => lei > 0).length
}

/** „La fel în lunile următoare”: copiază luna `index` peste lunile de după ea. */
export function copiazaInainte(valori: readonly number[], index: number): number[] {
  const luni = normalizeazaLuni(valori)
  return luni.map((lei, luna) => (luna > index ? luni[index] : lei))
}

/** Ziua cheltuielii generate: 1 a lunii (`luna` = 1 … 12). */
export const ziLuna = (an: number, luna: number) => `${an}-${String(luna).padStart(2, '0')}-01`

/**
 * Cheia (UUID) lunii, derivată din id-ul regulii: ultimele 8 cifre + luna (aceeași idee ca `idDerivat` din plan).
 * Aceeași la fiecare salvare, deci indexul unic pe `client_sync_id` oprește dublarea.
 */
export function cheieLuna(regulaId: string, luna: number): string {
  const coada = regulaId.slice(-8)
  const valoareCoada = (parseInt(coada, 16) + luna) % 0x100000000
  return `${regulaId.slice(0, -8)}${valoareCoada.toString(16).padStart(8, '0')}`
}

/** Luna (1 … 12) unui rând generat, după cheie sau, altfel, după dată. */
export function lunaRandului(regula: Pick<RegulaRecurenta, 'id' | 'an'>, rand: Pick<RandRecurent, 'client_sync_id' | 'data'>): number | null {
  for (let luna = 1; luna <= 12; luna += 1) {
    if (rand.client_sync_id && rand.client_sync_id === cheieLuna(regula.id, luna)) return luna
  }
  const match = /^(\d{4})-(\d{2})/.exec(String(rand.data ?? ''))
  if (!match || Number(match[1]) !== regula.an) return null
  return Number(match[2])
}

export interface LunaDeScris {
  luna: number
  client_sync_id: string
  data: string
  categorie: string
  descriere: string
  furnizor: string | null
  suma_lei: number
}

const textCurat = (value: string | null | undefined) => String(value ?? '').trim()

function lunaDeScris(regula: RegulaRecurenta, luna: number, suma: number): LunaDeScris {
  return {
    luna,
    client_sync_id: cheieLuna(regula.id, luna),
    data: ziLuna(regula.an, luna),
    categorie: regula.categorie,
    descriere: textCurat(regula.descriere),
    furnizor: textCurat(regula.furnizor) || null,
    suma_lei: suma,
  }
}

/** Lunile unei reguli noi: doar cele cu sumă. */
export function luniDeGenerat(regula: RegulaRecurenta): LunaDeScris[] {
  return normalizeazaLuni(regula.valori_luni)
    .map((suma, index) => ({ suma, luna: index + 1 }))
    .filter(({ suma }) => suma > 0)
    .map(({ suma, luna }) => lunaDeScris(regula, luna, suma))
}

/** Rândul e încă exact cum l-a generat regula veche (sumă, dată, categorie, descriere, furnizor). */
export function randNeatins(vechea: RegulaRecurenta, luna: number, rand: RandRecurent): boolean {
  const planificat = normalizeazaLuni(vechea.valori_luni)[luna - 1]
  return (
    Math.abs(valoare(rand.suma_lei) - planificat) < 0.005 &&
    String(rand.data).slice(0, 10) === ziLuna(vechea.an, luna) &&
    textCurat(rand.categorie) === textCurat(vechea.categorie) &&
    textCurat(rand.descriere) === textCurat(vechea.descriere) &&
    (textCurat(rand.furnizor) || null) === (textCurat(vechea.furnizor) || null)
  )
}

export interface ModificareRegula {
  /** Luni noi (sumă nouă > 0, înainte 0). */
  creeaza: LunaDeScris[]
  /** Rânduri neatinse care primesc valorile noi. */
  actualizeaza: Array<LunaDeScris & { id: string }>
  /** Rânduri neatinse a căror lună are acum suma 0. */
  sterge: string[]
  /** Luni modificate sau șterse de mână: rămân cum sunt. */
  deMana: number[]
}

/**
 * Ce se schimbă la modificarea regulii. Lunile modificate de mână (alt preț, altă zi, altă descriere) rămân; o lună
 * ștearsă de mână nu se recreează.
 */
export function modificareRegula(vechea: RegulaRecurenta, noua: RegulaRecurenta, randuri: readonly RandRecurent[]): ModificareRegula {
  const peLuna = new Map<number, RandRecurent>()
  for (const rand of randuri) {
    if (rand.regula_recurenta_id !== vechea.id) continue
    const luna = lunaRandului(vechea, rand)
    if (luna && !peLuna.has(luna)) peLuna.set(luna, rand)
  }
  const vechi = normalizeazaLuni(vechea.valori_luni)
  const noi = normalizeazaLuni(noua.valori_luni)
  const rezultat: ModificareRegula = { creeaza: [], actualizeaza: [], sterge: [], deMana: [] }
  for (let luna = 1; luna <= 12; luna += 1) {
    const rand = peLuna.get(luna)
    const sumaNoua = noi[luna - 1]
    if (!rand) {
      if (vechi[luna - 1] > 0 && noua.an === vechea.an) {
        rezultat.deMana.push(luna)
      } else if (sumaNoua > 0) {
        rezultat.creeaza.push(lunaDeScris(noua, luna, sumaNoua))
      }
      continue
    }
    if (!randNeatins(vechea, luna, rand)) {
      rezultat.deMana.push(luna)
      continue
    }
    if (sumaNoua > 0) rezultat.actualizeaza.push({ ...lunaDeScris(noua, luna, sumaNoua), id: rand.id })
    else rezultat.sterge.push(rand.id)
  }
  return rezultat
}

export interface StergereRegula {
  /** Rândurile generate încă neatinse: pleacă odată cu regula, după confirmare. */
  sterge: string[]
  /** Lunile modificate de mână: rămân, fără legătură cu regula. */
  raman: number
}

export function stergereRegula(regula: RegulaRecurenta, randuri: readonly RandRecurent[]): StergereRegula {
  const sterge: string[] = []
  let raman = 0
  for (const rand of randuri) {
    if (rand.regula_recurenta_id !== regula.id) continue
    const luna = lunaRandului(regula, rand)
    if (luna && randNeatins(regula, luna, rand)) sterge.push(rand.id)
    else raman += 1
  }
  return { sterge, raman }
}

/** „12 cheltuieli · 14.400 lei în 2026”. */
export function rezumatRegula(valori: readonly number[]): { luni: number; total: number } {
  return { luni: luniCuSuma(valori), total: totalRegula(valori) }
}

/** Valorile pe care le arată o regulă salvată (cea anuală se recalculează din suma anuală). */
export function valoriRegula(regula: Pick<RegulaRecurenta, 'mod' | 'valori_luni' | 'suma_anuala'>): number[] {
  if (regula.mod === 'anual' && regula.suma_anuala !== null && regula.suma_anuala !== undefined) {
    return imparteAnual(Number(regula.suma_anuala))
  }
  return normalizeazaLuni(regula.valori_luni)
}

/** „700 lei/lună în ian–mai, 1.500 în iun …” e prea lung pentru o listă; rezumatul scurt al regulii. */
export function descriereScurta(regula: Pick<RegulaRecurenta, 'mod' | 'valori_luni' | 'suma_anuala' | 'an'>): string {
  const valori = valoriRegula(regula)
  const luni = luniCuSuma(valori)
  if (regula.mod === 'anual') return `pe an, împărțit pe ${luni} ${luni === 1 ? 'lună' : 'luni'}`
  const distincte = new Set(valori.filter((lei) => lei > 0))
  if (distincte.size === 1) return `aceeași sumă în ${luni} ${luni === 1 ? 'lună' : 'luni'}`
  return `sume diferite în ${luni} luni`
}
