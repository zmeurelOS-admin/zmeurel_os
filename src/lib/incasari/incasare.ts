/**
 * „Încasează” (promptul 37, §5): o plată (tot restul sau o parte) la o comandă deja livrată sau încă nelivrată.
 * Aceleași reguli ca RPC-urile `adauga_plata_butasi` / `adauga_plata_vanzare`: suma > 0, cel mult restul, rotunjită
 * la bani. Pur, testat.
 */

const round2 = (value: number) => Math.round(value * 100) / 100

/** „250”, „250,5”, „1.250,50”, „1 250” → număr; altceva → `null`. */
export function parseSumaLei(text: string): number | null {
  const curat = text.replace(/\s|lei/gi, '').trim()
  if (!curat) return null
  // „1.250,50” (punct pentru mii, virgulă pentru zecimale) sau „1250.5”.
  const normalizat = curat.includes(',') ? curat.replace(/\./g, '').replace(',', '.') : curat
  if (!/^\d+(\.\d{1,2})?$/.test(normalizat)) return null
  const valoare = Number(normalizat)
  return Number.isFinite(valoare) ? round2(valoare) : null
}

export type RezultatIncasare =
  | { ok: true; suma: number; restDupa: number; completeaza: boolean }
  | { ok: false; mesaj: string }

/** Validarea sumei din panoul „Încasează”, față de restul comenzii. */
export function valideazaIncasare(sumaText: string, rest: number): RezultatIncasare {
  const restRotunjit = round2(Math.max(0, rest))
  if (restRotunjit <= 0) return { ok: false, mesaj: 'Comanda e încasată deja.' }
  const suma = parseSumaLei(sumaText)
  if (suma === null) return { ok: false, mesaj: 'Scrie suma în lei (ex. 250 sau 250,50).' }
  if (suma <= 0) return { ok: false, mesaj: 'Suma trebuie să fie mai mare decât 0.' }
  if (suma > restRotunjit) return { ok: false, mesaj: `Suma depășește restul de ${formatLeiScurt(restRotunjit)}.` }
  const restDupa = round2(restRotunjit - suma)
  return { ok: true, suma, restDupa, completeaza: restDupa === 0 }
}

/** Ce rămâne după o plată (cel puțin 0). */
export function restDupaPlata(total: number, primit: number, suma: number): number {
  return round2(Math.max(0, round2(total) - Math.min(round2(total), Math.max(0, round2(primit))) - Math.max(0, round2(suma))))
}

export function formatLeiScurt(lei: number): string {
  return `${lei.toLocaleString('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} lei`
}
