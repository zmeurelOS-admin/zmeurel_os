/**
 * Ce vede omul când ceva nu merge (promptul 53, §5): în română, ce s-a întâmplat și ce să facă. Mesajele brute ale
 * bazei, ale autentificării și ale browserului („duplicate key value…”, „Failed to fetch”, „JWT expired”) nu ajung pe
 * ecran; cele scrise de aplicație, da.
 */

const FARA_INTERNET = /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet|err_network/i
const SESIUNE = /jwt|session missing|session_not_found|refresh token|not authenticated|unauthorized|neautentificat|user from sub claim/i
const FARA_DREPT = /row-level security|permission denied/i
/** Urme de mesaj tehnic sau în engleză. Un text cu diacritice e sigur al aplicației. */
const TEHNIC =
  /\b(the|is|was|not|cannot|could|must|should|violates|constraint|relation|column|duplicate|invalid input|null value|function|unexpected|failed|error|missing|required|timeout|timed out|too many|password|request|undefined|schema|json|unknown)\b|[a-z]+_[a-z]+|\bPGRST\d|TypeError/i

export const TEXT_FARA_INTERNET = 'Nu ai internet acum. Încearcă din nou când revine.'
export const TEXT_SESIUNE = 'Ai fost scos din cont. Deschide altă filă, intră din nou în cont, apoi întoarce-te aici și încearcă din nou.'
export const TEXT_FARA_DREPT = 'Nu ai drept să schimbi asta. Cere-i proprietarului fermei accesul.'

function mesajSiCod(cauza: unknown): { mesaj: string; cod: string } {
  if (typeof cauza === 'string') return { mesaj: cauza, cod: '' }
  if (typeof cauza !== 'object' || cauza === null) return { mesaj: '', cod: '' }
  const { message, code, userMessage } = cauza as { message?: unknown; code?: unknown; userMessage?: unknown }
  const mesaj = typeof userMessage === 'string' && userMessage ? userMessage : typeof message === 'string' ? message : ''
  return { mesaj: mesaj.trim(), cod: typeof code === 'string' ? code : '' }
}

/**
 * Mesajul unei erori, oricum ar veni ea. Clientul Supabase aruncă obiecte simple (`{ message, code }`), nu `Error`:
 * `String(eroare)` ar da „[object Object]”, iar „fără internet” s-ar pierde.
 */
export function mesajBrut(cauza: unknown): string {
  return mesajSiCod(cauza).mesaj
}

/** Mesajul browserului când cererea nu a plecat sau răspunsul nu s-a mai întors. */
export function esteFaraInternet(mesaj: string): boolean {
  return FARA_INTERNET.test(mesaj)
}

/** Mesaj în engleză sau cu termeni ai bazei: nu se arată. */
export function esteTehnic(mesaj: string): boolean {
  return !/[ăâîșțĂÂÎȘȚ]/.test(mesaj) && TEHNIC.test(mesaj)
}

/** `rezerva` = ce nu s-a făcut („Clientul nu s-a salvat.”); „Încearcă din nou.” se adaugă dacă lipsește. */
export function textEroare(cauza: unknown, rezerva: string): string {
  const { mesaj, cod } = mesajSiCod(cauza)
  if (FARA_INTERNET.test(mesaj)) return TEXT_FARA_INTERNET
  if (/[ăâîșțĂÂÎȘȚ]/.test(mesaj)) return mesaj
  if (cod === 'PGRST301' || cod === 'PGRST303' || SESIUNE.test(mesaj)) return TEXT_SESIUNE
  if (cod === '42501' || FARA_DREPT.test(mesaj)) return TEXT_FARA_DREPT
  if (mesaj && !esteTehnic(mesaj)) return mesaj
  return /ncearcă/.test(rezerva) ? rezerva : `${rezerva.replace(/[.\s]*$/, '.')} Încearcă din nou.`
}

/** Mesajele de la autentificare, după codul Supabase (în engleză la sursă). */
export function textEroareAuth(cauza: unknown, rezerva: string): string {
  const { mesaj, cod } = mesajSiCod(cauza)
  if (FARA_INTERNET.test(mesaj)) return TEXT_FARA_INTERNET
  if (cod === 'invalid_credentials' || /invalid login credentials/i.test(mesaj)) return 'Email sau parolă greșite.'
  if (cod === 'same_password' || /different from the old/i.test(mesaj)) return 'E parola pe care o ai deja. Scrie alta.'
  if (cod === 'weak_password' || /password should be/i.test(mesaj)) return 'Parola e prea ușor de ghicit. Alege una de cel puțin 8 caractere, cu litere și cifre.'
  if (/^over_.*rate_limit$/.test(cod) || /rate limit|only request this after|too many/i.test(mesaj)) return 'Prea multe încercări. Așteaptă câteva minute și încearcă din nou.'
  if (cod === 'email_address_invalid' || cod === 'validation_failed' || /invalid format|unable to validate email/i.test(mesaj)) return 'Emailul nu e scris corect.'
  if (cod === 'email_exists' || cod === 'user_already_exists' || /already (been )?registered/i.test(mesaj)) return 'Există deja un cont cu acest email. Intră cu el sau cere o parolă nouă.'
  if (cod === 'otp_expired' || cod === 'session_not_found' || /session missing|expired/i.test(mesaj)) return 'Linkul a expirat sau a fost deja folosit. Cere altul.'
  return textEroare(/[ăâîșț]/i.test(mesaj) ? mesaj : '', rezerva)
}
