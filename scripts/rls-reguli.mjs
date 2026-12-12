/**
 * Regulile învelirii politicilor RLS (promptul 42, §1). Pure: le folosesc generatorul (`rls-inveleste.mjs`) și testele.
 *
 * O funcție care nu depinde de rândul curent, scrisă `(select f())`, rulează o dată pe interogare, nu pe fiecare rând.
 */

/** Funcțiile al căror rezultat depinde doar de sesiune: se învelesc mereu. */
export const FUNCTII_DE_SESIUNE = ['auth.uid', 'current_tenant_id', 'is_superadmin', 'operator_can_read', 'operator_can_write']

/** Funcțiile din politici care citesc o coloană a rândului: rămân neînvelite. */
export const FUNCTII_PE_RAND = [
  'is_tenant_owner', // primește tenant_id al rândului
  'profil_campuri_protejate_neschimbate', // compară valorile rândului nou
  'storage.foldername', // citește calea fișierului
  'length',
  'jsonb_typeof',
  'jsonb_array_length',
]

const NUME = String.raw`(?:auth\.uid|(?:public\.)?(?:current_tenant_id|is_superadmin|operator_can_read|operator_can_write))`
const UID_INVELIT = String.raw`\(\s*select\s+auth\.uid\(\)(?:\s+as\s+\w+)?\s*\)`
/** Argumentele admise: niciunul, un text constant sau `auth.uid()`, învelit ori nu. */
const ARGUMENTE = String.raw`\(\s*(?:'[a-z_]+'(?:::text)?|auth\.uid\(\)|${UID_INVELIT})?\s*\)`
const APEL = `${NUME}${ARGUMENTE}`

/** Pune `(select …)` în jurul fiecărui apel de sesiune care nu îl are deja. Restul textului rămâne literă cu literă. */
export function inveleste(expresie) {
  if (expresie == null) return expresie
  const cautare = new RegExp(String.raw`(\(\s*select\s+)?(?<![\w.])(${APEL})`, 'gi')
  return expresie.replace(cautare, (tot, invelit, apel) => (invelit ? tot : `(select ${apel})`))
}

/** Inversul: scoate `(select …)` din jurul apelurilor de sesiune, în orice formă (a noastră sau a bazei, cu `AS nume`). */
export function dezveleste(expresie) {
  if (expresie == null) return expresie
  return expresie
    .replace(new RegExp(UID_INVELIT, 'gi'), 'auth.uid()')
    .replace(new RegExp(String.raw`\(\s*select\s+(${APEL})(?:\s+as\s+\w+)?\s*\)`, 'gi'), '$1')
}

/** Scoate doar învelișul pus de `inveleste` (`(select f())`, fără `AS`): trebuie să rămână exact textul dinainte. */
export function scoateInvelisulNou(expresie) {
  if (expresie == null) return expresie
  return expresie.replace(new RegExp(String.raw`\(select (${APEL})\)`, 'gi'), '$1')
}

/** Numele funcțiilor de sesiune chemate fără `(select …)`, cu orice argumente. Listă goală = în regulă. */
export function apeluriNeinvelite(expresie) {
  if (!expresie) return []
  const ramase = expresie
    .replace(new RegExp(UID_INVELIT, 'gi'), ' ')
    .replace(new RegExp(String.raw`\(\s*select\s+${NUME}\(\s*(?:'[a-z_]+'(?:::text)?)?\s*\)(?:\s+as\s+\w+)?\s*\)`, 'gi'), ' ')
  return [...ramase.matchAll(new RegExp(String.raw`(?<![\w.])(${NUME})\s*\(`, 'gi'))].map((m) => m[1].toLowerCase().replace(/^public\./, ''))
}

const CUVINTE_SQL = new Set(['and', 'or', 'not', 'in', 'exists', 'select', 'from', 'where', 'any', 'all', 'array', 'is', 'as', 'limit', 'coalesce', 'trim', 'on', 'join'])

/** Funcțiile chemate în expresie care nu sunt pe niciuna dintre liste: generatorul se oprește la ele. */
export function functiiNecunoscute(expresie) {
  if (!expresie) return []
  const fara = expresie.replace(/'(?:[^']|'')*'/g, "''")
  const cunoscute = new Set([...FUNCTII_DE_SESIUNE, ...FUNCTII_PE_RAND])
  return [...fara.matchAll(/(?<![\w.])([a-z_][\w.]*)\s*\(/gi)]
    .map((m) => m[1].toLowerCase().replace(/^public\./, ''))
    .filter((nume) => !cunoscute.has(nume) && !CUVINTE_SQL.has(nume))
}

/**
 * Instrucțiunile `create policy` / `alter policy` dintr-o migrare, fără comentarii. Ține cont de textele între
 * ghilimele, apostrofuri și `$…$`, ca un `;` din ele să nu taie instrucțiunea.
 */
export function politiciDinSql(sql) {
  const curat = sql.replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--.*$/gm, '')
  return [...curat.matchAll(/\b(create|alter)\s+policy\b(?:"(?:[^"]|"")*"|'(?:[^']|'')*'|[^;"'])*/gi)].map((m) => m[0].trim())
}
