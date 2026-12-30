/** Calculele paginii `/admin/lansare` (promptul 50): filtre, sume și procente. Pur, testat. */
import { shiftIso } from '@/lib/format-ro'
import type { Database } from '@/types/supabase'

type Functii = Database['public']['Functions']
export type RandPalnie = Functii['lansare_palnie']['Returns'][number]
export type ContNou = Functii['lansare_conturi']['Returns'][number]
export type RandFormular = Functii['lansare_formulare']['Returns'][number]
export type RandFeedback = Functii['lansare_feedback']['Returns'][number]
export type RandEroare = Functii['lansare_erori']['Returns'][number]

/** Valoarea din listă pentru „fără campanie” (în bază e text gol, iar în adresă gol înseamnă „toate”). */
export const FARA = '(fara)'
export const ZILE_IMPLICITE = 30

export interface Filtre {
  de: string
  pana: string
  campanie: string
  reclama: string
  /** Arată și conturile de test (`@example.test`, excluse din analytics) și campaniile `test-…`. */
  cuTest: boolean
  /** „Unde se opresc”: în demo, nu în conturile reale. */
  demo: boolean
}

type Parametri = Record<string, string | string[] | undefined>
const unul = (valoare: string | string[] | undefined) => (Array.isArray(valoare) ? valoare[0] : valoare) ?? ''
const esteZi = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(`${text}T12:00:00Z`))

export function citesteFiltre(parametri: Parametri, azi: string): Filtre {
  let pana = unul(parametri.pana)
  let de = unul(parametri.de)
  if (!esteZi(pana)) pana = azi
  if (!esteZi(de)) de = shiftIso(pana, 1 - ZILE_IMPLICITE)
  if (de > pana) [de, pana] = [pana, de]
  return {
    de,
    pana,
    campanie: unul(parametri.campanie).slice(0, 100),
    reclama: unul(parametri.reclama).slice(0, 100),
    cuTest: unul(parametri.test) === '1',
    demo: unul(parametri.demo) === '1',
  }
}

const sePotriveste = (valoare: string, ales: string) => !ales || (ales === FARA ? !valoare : valoare === ales)

export function filtreaza<T extends { campanie: string; continut: string }>(randuri: readonly T[], filtre: Filtre): T[] {
  return randuri.filter((rand) => sePotriveste(rand.campanie, filtre.campanie) && sePotriveste(rand.continut, filtre.reclama))
}

/** Valorile din listele „Campania” și „Reclama”. */
export function optiuni(randuri: readonly RandPalnie[], cheie: 'campanie' | 'continut'): string[] {
  return [...new Set(randuri.map((rand) => rand[cheie] || FARA))].sort((a, b) => a.localeCompare(b, 'ro'))
}

const CIFRE = [
  'vizitatori',
  'demo_deschis',
  'demo_pornit',
  'inregistrare_inceputa',
  'conturi',
  'ferma_numita',
  'prima_inregistrare',
  'revenit_2_7',
  'pot_2_7',
  'revenit_dupa_7',
  'pot_dupa_7',
] as const
export type TotalPalnie = Record<(typeof CIFRE)[number], number>

export function totalPalnie(randuri: readonly RandPalnie[]): TotalPalnie {
  const total = Object.fromEntries(CIFRE.map((cheie) => [cheie, 0])) as TotalPalnie
  for (const rand of randuri) for (const cheie of CIFRE) total[cheie] += rand[cheie]
  return total
}

export function procent(n: number, din: number): number | null {
  return din > 0 ? Math.round((n / din) * 100) : null
}

export interface PasPalnie {
  cheie: string
  eticheta: string
  n: number
  /** Față de ce se face procentul; `null` = pasul n-are procent. */
  din: number | null
  dinCe?: string
}

/**
 * Cât numărarea cere acord, vizitatorii sunt doar cei care au acceptat, iar conturile sunt toate: un procent între ele
 * ar minți, deci „Cont creat” rămâne fără.
 */
export function pasiPalnie(t: TotalPalnie, cereAcord: boolean): PasPalnie[] {
  const dinVizitatori = (cheie: keyof TotalPalnie, eticheta: string): PasPalnie => ({
    cheie,
    eticheta,
    n: t[cheie],
    din: t.vizitatori,
    dinCe: 'din vizitatori',
  })
  const dinConturi = (cheie: keyof TotalPalnie, eticheta: string): PasPalnie => ({
    cheie,
    eticheta,
    n: t[cheie],
    din: t.conturi,
    dinCe: 'din conturi',
  })
  return [
    { cheie: 'vizitatori', eticheta: 'Vizitatori', n: t.vizitatori, din: null },
    dinVizitatori('demo_deschis', 'Au deschis demo-ul'),
    dinVizitatori('demo_pornit', 'Au pornit demo-ul'),
    dinVizitatori('inregistrare_inceputa', 'Au început înregistrarea'),
    cereAcord
      ? { cheie: 'conturi', eticheta: 'Cont creat', n: t.conturi, din: null }
      : { cheie: 'conturi', eticheta: 'Cont creat', n: t.conturi, din: t.vizitatori, dinCe: 'din vizitatori' },
    dinConturi('ferma_numita', 'Au dat un nume fermei'),
    dinConturi('prima_inregistrare', 'Au notat ceva real'),
    { cheie: 'revenit_2_7', eticheta: 'Au revenit în zilele 2–7', n: t.revenit_2_7, din: t.pot_2_7, dinCe: 'care au avut timp' },
    { cheie: 'revenit_dupa_7', eticheta: 'Au revenit după 7 zile', n: t.revenit_dupa_7, din: t.pot_dupa_7, dinCe: 'care au avut timp' },
  ]
}

export function etichetaSursa(sursa: string): string {
  if (sursa === '(necunoscută)') return 'sursă necunoscută'
  return sursa || 'direct, fără campanie'
}

const NUME_FORMULAR: Record<string, string> = {
  recoltari: 'Recoltare',
  comenzi: 'Comandă',
  clienti: 'Client',
  culegatori: 'Culegător',
  parcele: 'Parcelă',
  produse: 'Produs',
  vanzari: 'Vânzare rapidă',
  tratamente: 'Tratament',
  activitati: 'Lucrare',
  analize: 'Analiză',
  echipa: 'Invitație în echipă',
  cheltuieli_recurente: 'Cheltuială',
  cheltuieli: 'Cheltuială',
  investitii: 'Investiție',
  ajustare_stoc: 'Ajustare de stoc',
  pierdere_stoc: 'Pierdere de stoc',
  capcane_montare: 'Capcane: montare',
  capcane_verificare: 'Capcane: verificare',
  factura_din_poza: 'Factură din poză',
  magazie_am_cumparat: 'Magazie: am cumpărat',
  magazie_am_numarat: 'Magazie: am numărat',
  plan_nou: 'Plan nou',
  plan_linie: 'Intervenție în plan',
}

export const numeFormular = (cheie: string) => NUME_FORMULAR[cheie] ?? cheie

/** Pașii la care s-au oprit deschiderile nesalvate, de la cel mai des. */
export function opriri(valoare: RandFormular['opriri']): Array<[string, number]> {
  if (!valoare || typeof valoare !== 'object' || Array.isArray(valoare)) return []
  return Object.entries(valoare)
    .map(([pas, n]): [string, number] => [pas, Number(n) || 0])
    .sort((a, b) => b[1] - a[1])
}

/** „3 ian., 14:05”, în ora României (serverul e pe UTC). */
export function ziSiOra(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('ro-RO', { timeZone: 'Europe/Bucharest', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
