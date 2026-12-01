/**
 * Sezonul de butași (promptul 37, §4). Fructele și butașii au sezoane opuse: sezonul de butași „N–N+1” începe
 * toamna, la intrarea fermei în extrasezon, și ține până la începutul următorului. Sezoanele sunt lipite unul de
 * altul, fără goluri: o comandă de vară intră în sezonul care urmează (se livrează toamna).
 *
 * - Începutul sezonului din anul N: 1 octombrie N, sau mai devreme, dacă fermierul a apăsat „Da, începem” în Acasă
 *   (`tenant_settings.extrasezon_inceput_la`) înainte de 1 octombrie în anul N. Un „Da, începem” apăsat mai târziu
 *   nu împinge sezonul: comenzile de butași vin deja din toamnă (ferma lui Andrei a apăsat pe 21 noiembrie 2026, cu
 *   comenzi din 17 noiembrie, care trebuie să fie în 2026–2027 — prototipul aprobat). Baza ține doar ultima
 *   confirmare, deci anii trecuți merg pe 1 octombrie. Fermele care n-au apăsat niciodată (și demo-urile) merg pe
 *   1 octombrie.
 * - O comandă intră în sezon după `data_comanda` (altfel `created_at`), nu după data livrării: o livrare amânată nu
 *   mută comanda dintr-un sezon în altul.
 *
 * Funcții pure; zilele sunt text ISO (`2026-11-17`).
 */

export const ZIUA_IMPLICITA_SEZON = '10-01'

export interface ComandaSezon {
  data_comanda: string | null
  created_at?: string | null
  status: string
  total_lei: number | string | null
  avans_suma: number | string | null
}

export interface SezonButasi {
  /** Anul în care începe sezonul (2026 pentru „2026–2027”). */
  an: number
  eticheta: string
}

/** „toate” = fără filtru de sezon; „trecute” = doar ce a rămas din sezoanele trecute. */
export type AlegereSezon = number | 'toate' | 'trecute'

const zi = (value: string | null | undefined) => String(value ?? '').slice(0, 10)

export function etichetaSezon(an: number): string {
  return `${an}–${an + 1}`
}

/** Ziua în care începe sezonul de butași din anul `an`: 1 octombrie sau „Da, începem”, dacă a fost mai devreme. */
export function inceputSezonButasi(an: number, extrasezonInceputLa: string | null | undefined): string {
  const implicit = `${an}-${ZIUA_IMPLICITA_SEZON}`
  const confirmat = zi(extrasezonInceputLa)
  if (confirmat.startsWith(`${an}-`) && confirmat < implicit) return confirmat
  return implicit
}

/** Anul sezonului în care cade ziua `ziIso`. */
export function anSezonPentruZi(ziIso: string, extrasezonInceputLa: string | null | undefined): number {
  const an = Number(ziIso.slice(0, 4))
  return ziIso >= inceputSezonButasi(an, extrasezonInceputLa) ? an : an - 1
}

export function sezonPentruZi(ziIso: string, extrasezonInceputLa: string | null | undefined): SezonButasi {
  const an = anSezonPentruZi(ziIso, extrasezonInceputLa)
  return { an, eticheta: etichetaSezon(an) }
}

/** Ziua după care o comandă intră într-un sezon: `data_comanda`, altfel `created_at`. `null` fără niciuna. */
export function ziuaComenzii(comanda: Pick<ComandaSezon, 'data_comanda' | 'created_at'>): string | null {
  const ziua = zi(comanda.data_comanda) || zi(comanda.created_at)
  return /^\d{4}-\d{2}-\d{2}$/.test(ziua) ? ziua : null
}

/** Anul sezonului comenzii; `null` pentru o comandă fără dată (se arată în orice sezon, ca să nu se piardă). */
export function anSezonComanda(comanda: Pick<ComandaSezon, 'data_comanda' | 'created_at'>, extrasezonInceputLa: string | null | undefined): number | null {
  const ziua = ziuaComenzii(comanda)
  return ziua ? anSezonPentruZi(ziua, extrasezonInceputLa) : null
}

/** Restul de încasat al comenzii (total − avans, cel puțin 0; 0 la anulate). */
export function restComandaSezon(comanda: Pick<ComandaSezon, 'status' | 'total_lei' | 'avans_suma'>): number {
  if (comanda.status === 'anulata') return 0
  return Math.max(0, Math.round((Number(comanda.total_lei || 0) - Number(comanda.avans_suma || 0)) * 100) / 100)
}

/** A rămas ceva de făcut la comandă: nelivrată (și neanulată) sau cu bani de încasat. */
export function areCevaRamas(comanda: Pick<ComandaSezon, 'status' | 'total_lei' | 'avans_suma'>): boolean {
  if (comanda.status === 'anulata') return false
  return comanda.status !== 'livrata' || restComandaSezon(comanda) > 0
}

/**
 * Comenzile alegerii de sezon. Un an = comenzile din acel sezon (plus cele fără dată, la sezonul curent);
 * „trecute” = cele rămase (nelivrate sau neîncasate) din sezoanele dinaintea celui curent; „toate” = toate.
 */
export function comenziInSezon<T extends ComandaSezon>(
  comenzi: readonly T[],
  alegere: AlegereSezon,
  sezonCurent: number,
  extrasezonInceputLa: string | null | undefined,
): T[] {
  if (alegere === 'toate') return [...comenzi]
  if (alegere === 'trecute') {
    return comenzi.filter((comanda) => {
      const an = anSezonComanda(comanda, extrasezonInceputLa)
      return an !== null && an < sezonCurent && areCevaRamas(comanda)
    })
  }
  return comenzi.filter((comanda) => {
    const an = anSezonComanda(comanda, extrasezonInceputLa)
    return an === null ? alegere === sezonCurent : an === alegere
  })
}

export interface RamasDinTrecut {
  /** Comenzi cu ceva rămas (nelivrate sau neîncasate). */
  comenzi: number
  /** Din ele, nelivrate. */
  nelivrate: number
  deIncasatLei: number
  ids: string[]
}

/** Ce a rămas din sezoanele dinaintea celui curent: comenzi nelivrate (neanulate) sau bani neîncasați. */
export function ramasDinSezoaneleTrecute<T extends ComandaSezon & { id: string }>(
  comenzi: readonly T[],
  sezonCurent: number,
  extrasezonInceputLa: string | null | undefined,
): RamasDinTrecut {
  const ramase = comenziInSezon(comenzi, 'trecute', sezonCurent, extrasezonInceputLa)
  return {
    comenzi: ramase.length,
    nelivrate: ramase.filter((comanda) => comanda.status !== 'livrata').length,
    deIncasatLei: Math.round(ramase.reduce((suma, comanda) => suma + restComandaSezon(comanda), 0) * 100) / 100,
    ids: ramase.map((comanda) => comanda.id),
  }
}

/** Textul rândului „Din sezonul trecut…”; `null` când nu a rămas nimic (rândul nu apare). */
export function textDinSezonulTrecut(ramas: RamasDinTrecut, formatLei: (lei: number) => string): string | null {
  if (ramas.comenzi === 0) return null
  const comenzi = `${ramas.comenzi} ${ramas.comenzi === 1 ? 'comandă' : 'comenzi'}`
  const parti = [comenzi]
  if (ramas.deIncasatLei > 0) parti.push(`${formatLei(ramas.deIncasatLei)} de încasat`)
  else if (ramas.nelivrate > 0) parti[0] = `${comenzi} ${ramas.nelivrate === 1 ? 'nelivrată' : 'nelivrate'}`
  return `Din sezonul trecut: ${parti.join(' · ')}`
}

/** Sezoanele din selector: cel curent și cele cu comenzi, cele mai noi întâi. */
export function sezoaneDisponibile(
  comenzi: ReadonlyArray<Pick<ComandaSezon, 'data_comanda' | 'created_at'>>,
  sezonCurent: number,
  extrasezonInceputLa: string | null | undefined,
): SezonButasi[] {
  const ani = new Set<number>([sezonCurent])
  for (const comanda of comenzi) {
    const an = anSezonComanda(comanda, extrasezonInceputLa)
    if (an !== null && an <= sezonCurent) ani.add(an)
  }
  return [...ani].sort((a, b) => b - a).map((an) => ({ an, eticheta: etichetaSezon(an) }))
}

/** Valoarea din adresă (`?sezon=2025` / `toate` / `trecute`); lipsă sau greșită = sezonul curent. */
export function alegereSezonDinAdresa(valoare: string | null | undefined, sezonCurent: number): AlegereSezon {
  if (valoare === 'toate' || valoare === 'trecute') return valoare
  const an = Number(valoare)
  return Number.isInteger(an) && an > 2000 && an <= sezonCurent ? an : sezonCurent
}

export interface SumarSezonButasi {
  sezon: SezonButasi
  /** Comenzi neanulate în sezonul curent. */
  comenzi: number
  livrate: number
  /** Valoarea comenzilor neanulate din sezon. */
  valoareLei: number
  incasatLei: number
  deIncasatLei: number
  /** De încasat din sezoanele dinainte. */
  ramasTrecutLei: number
}

/** Caseta „Material săditor · sezonul …” din Bani și rapoarte (promptul 37, §4). Pur, testat. */
export function sumarSezonButasi<T extends ComandaSezon & { id: string }>(
  comenzi: readonly T[],
  aziIso: string,
  extrasezonInceputLa: string | null | undefined,
): SumarSezonButasi {
  const sezon = sezonPentruZi(aziIso, extrasezonInceputLa)
  const dinSezon = comenziInSezon(comenzi, sezon.an, sezon.an, extrasezonInceputLa).filter((comanda) => comanda.status !== 'anulata')
  const bani = (valoare: number) => Math.round(valoare * 100) / 100
  const valoare = bani(dinSezon.reduce((suma, comanda) => suma + Number(comanda.total_lei || 0), 0))
  const deIncasat = bani(dinSezon.reduce((suma, comanda) => suma + restComandaSezon(comanda), 0))
  return {
    sezon,
    comenzi: dinSezon.length,
    livrate: dinSezon.filter((comanda) => comanda.status === 'livrata').length,
    valoareLei: valoare,
    incasatLei: bani(valoare - deIncasat),
    deIncasatLei: deIncasat,
    ramasTrecutLei: ramasDinSezoaneleTrecute(comenzi, sezon.an, extrasezonInceputLa).deIncasatLei,
  }
}
