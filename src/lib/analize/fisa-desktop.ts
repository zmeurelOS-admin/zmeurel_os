/**
 * Fișa de desktop a unei analize (promptul 39, §1): grila, substanțele, etapele și tratamentele dinainte, din
 * `AnalizaRow` (are deja substanțele) și din `tratamenteInaintePrelevare`. Funcții pure; aceleași texte ca foaia de
 * pe telefon.
 */
import { dataScurtaAnaliza, textParceleAnaliza } from './lista'
import { ETICHETA_PRELEVAT, ETICHETA_STATUS, depasesteLimita, type AnalizaRow, type SubstantaAnaliza } from './model'

export interface ElementGrilaAnaliza {
  cheie: string
  eticheta: string
  valoare: string
  lat?: 2 | 3
  ton?: 'avertizare' | 'pericol' | 'succes'
}

export interface RandSubstanta {
  cheie: string
  substanta: string
  gasit: string
  lmr: string
  /** `peste` = peste LMR; `nedetectat` = fără valoare. */
  stare: 'sub' | 'peste' | 'nedetectat'
}

export interface PasAnaliza {
  cheie: string
  cand: string
  ce: string
  viitor: boolean
}

const mgKg = (valoare: number | null) => (valoare === null ? '—' : `${valoare.toLocaleString('ro-RO', { maximumFractionDigits: 4 })} mg/kg`)

function textPrelevare(analiza: AnalizaRow): string {
  return (
    [analiza.pv_numar ? `PV nr. ${analiza.pv_numar}` : null, analiza.prelevat_de ? `de ${ETICHETA_PRELEVAT[analiza.prelevat_de] === 'Eu' ? 'tine' : ETICHETA_PRELEVAT[analiza.prelevat_de]}` : null]
      .filter(Boolean)
      .join(' · ') || 'fără PV notat'
  )
}

function textBuletin(analiza: AnalizaRow, azi: string): string {
  return [analiza.buletin_numar ? `nr. ${analiza.buletin_numar}` : null, analiza.buletin_data ? `din ${dataScurtaAnaliza(analiza.buletin_data, azi)}` : null].filter(Boolean).join(' ') || 'nenotat'
}

export function grilaAnaliza(analiza: AnalizaRow, numeParcele: ReadonlyMap<string, string>, azi: string): ElementGrilaAnaliza[] {
  const laLaborator = analiza.status === 'la_laborator'
  const elemente: ElementGrilaAnaliza[] = [
    { cheie: 'prelevata', eticheta: 'Prelevată', valoare: `${dataScurtaAnaliza(analiza.data_prelevare, azi)} · ${textPrelevare(analiza)}` },
    { cheie: 'laborator', eticheta: 'Laboratorul', valoare: analiza.laborator ?? 'nenotat' },
    { cheie: 'predata', eticheta: 'Predată', valoare: analiza.data_predare ? dataScurtaAnaliza(analiza.data_predare, azi) : '—' },
    { cheie: 'parcele', eticheta: analiza.parcele.length === 1 ? 'Parcela' : 'Parcelele', valoare: textParceleAnaliza(analiza.parcele, numeParcele) || '—' },
    {
      cheie: 'rezultat',
      eticheta: 'Rezultatul',
      valoare: laLaborator ? 'în așteptare' : ETICHETA_STATUS[analiza.status],
      ton: analiza.status === 'conform' ? 'succes' : analiza.status === 'neconform' ? 'pericol' : undefined,
    },
    { cheie: 'buletin', eticheta: 'Buletinul', valoare: laLaborator ? '—' : textBuletin(analiza, azi) },
    {
      cheie: 'raport',
      eticheta: 'Raportul public',
      valoare: analiza.status === 'conform' ? (analiza.public_activ ? 'activ' : 'oprit') : analiza.status === 'neconform' ? 'nu, neconform' : '—',
    },
  ]
  if (!laLaborator && analiza.ce_s_a_analizat?.trim()) {
    elemente.push({ cheie: 'ce', eticheta: 'Ce s-a analizat', valoare: analiza.ce_s_a_analizat.trim(), lat: 2 })
  }
  return elemente
}

export function randuriSubstante(substante: readonly SubstantaAnaliza[]): RandSubstanta[] {
  return substante
    .slice()
    .sort((a, b) => a.ordine - b.ordine)
    .map((substanta, index) => ({
      cheie: substanta.id ?? `${index}-${substanta.substanta}`,
      substanta: substanta.substanta,
      gasit: substanta.valoare_mg_kg === null ? 'nedetectat' : mgKg(substanta.valoare_mg_kg),
      lmr: mgKg(substanta.lmr_mg_kg),
      stare: substanta.valoare_mg_kg === null ? 'nedetectat' : depasesteLimita(substanta) ? 'peste' : 'sub',
    }))
}

/** Prelevată → predată → rezultat (aceleași trei etape ca foaia). */
export function pasiAnaliza(analiza: AnalizaRow, azi: string): PasAnaliza[] {
  const laLaborator = analiza.status === 'la_laborator'
  return [
    { cheie: 'prelevata', cand: dataScurtaAnaliza(analiza.data_prelevare, azi), ce: `Prelevată · ${textPrelevare(analiza)}`, viitor: false },
    {
      cheie: 'predata',
      cand: analiza.data_predare ? dataScurtaAnaliza(analiza.data_predare, azi) : '—',
      ce: `Predată · ${analiza.laborator ?? 'laboratorul nenotat'}`,
      viitor: !(analiza.data_predare || analiza.laborator),
    },
    {
      cheie: 'rezultat',
      cand: analiza.buletin_data ? dataScurtaAnaliza(analiza.buletin_data, azi) : '—',
      ce: laLaborator ? 'Rezultat · în așteptare' : `Rezultat: ${analiza.status === 'conform' ? 'conform' : 'neconform'} · buletin ${textBuletin(analiza, azi)}`,
      viitor: laLaborator,
    },
  ]
}
