/**
 * Cheile aplicației din `localStorage` / `sessionStorage` (promptul 36, §B3).
 *
 * Numele noi încep cu `caiet` (`caiet_…`, `caiet:…`, `caiet-…`). Până la promptul 36 aceleași chei începeau cu
 * `zmeurel`. La prima citire, dacă cheia nouă lipsește și cea veche există, valoarea se copiază sub numele nou și cheia
 * veche se șterge (o singură dată). Cheia veche se deduce din cea nouă cu o singură regulă (`cheieVeche`), deci merge
 * și pentru cheile cu sufix (`caiet:primii-pasi-ascuns:<utilizator>`).
 *
 * Nimic de aici nu aruncă: fără `window` (pe server), cu stocarea blocată (Safari privat, setări) sau plină, citirea
 * întoarce ce se poate (sau `null`), iar scrierea / ștergerea nu fac nimic.
 *
 * Excepție: cheile magazinului `comanda.zmeurel.ro` (`src/app/comanda/`, `src/lib/shop/useNotificationPrompt.ts`)
 * rămân cum sunt.
 */

export type TipStocare = 'local' | 'session'

const PREFIX_NOU = /^caiet([_:-])/
/** Prefixul de dinainte de promptul 36 (excepție în `scripts/check-brand.mjs`). */
const PREFIX_VECHI = 'zmeurel'

/** Numele de dinainte de promptul 36 al unei chei noi; `null` dacă cheia nu începe cu `caiet_` / `caiet:` / `caiet-`. */
export function cheieVeche(cheie: string): string | null {
  return PREFIX_NOU.test(cheie) ? cheie.replace(PREFIX_NOU, `${PREFIX_VECHI}$1`) : null
}

function stocare(tip: TipStocare): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return tip === 'session' ? window.sessionStorage : window.localStorage
  } catch {
    return null
  }
}

function citesteSigur(store: Storage, cheie: string): string | null {
  try {
    return store.getItem(cheie)
  } catch {
    return null
  }
}

/**
 * Valoarea cheii noi; dacă lipsește, preia (o singură dată) valoarea cheii vechi: o scrie sub numele nou și o șterge
 * pe cea veche. Dacă scrierea nu reușește (stocare plină), întoarce totuși valoarea veche și lasă cheia veche pe loc,
 * ca să nu se piardă nimic.
 */
export function citesteCheie(cheie: string, tip: TipStocare = 'local'): string | null {
  const store = stocare(tip)
  if (!store) return null
  const valoare = citesteSigur(store, cheie)
  if (valoare !== null) return valoare
  const veche = cheieVeche(cheie)
  if (!veche) return null
  const valoareVeche = citesteSigur(store, veche)
  if (valoareVeche === null) return null
  try {
    store.setItem(cheie, valoareVeche)
  } catch {
    return valoareVeche
  }
  try {
    store.removeItem(veche)
  } catch {
    // Cheia veche rămâne; data viitoare câștigă cea nouă.
  }
  return valoareVeche
}

/** Scrie cheia nouă și o șterge pe cea veche, dacă a rămas. `false` dacă stocarea a refuzat (blocată, plină). */
export function scrieCheie(cheie: string, valoare: string, tip: TipStocare = 'local'): boolean {
  const store = stocare(tip)
  if (!store) return false
  try {
    store.setItem(cheie, valoare)
  } catch {
    return false
  }
  const veche = cheieVeche(cheie)
  if (veche) {
    try {
      store.removeItem(veche)
    } catch {
      // nimic
    }
  }
  return true
}

/** Șterge cheia nouă și pe cea veche. */
export function stergeCheie(cheie: string, tip: TipStocare = 'local'): void {
  const store = stocare(tip)
  if (!store) return
  for (const nume of [cheie, cheieVeche(cheie)]) {
    if (!nume) continue
    try {
      store.removeItem(nume)
    } catch {
      // nimic
    }
  }
}
