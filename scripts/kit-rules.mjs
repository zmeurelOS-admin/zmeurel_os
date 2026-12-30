import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Regulile kitului de componente (docs/redesign/tokens.md, CLAUDE.md).
 * Folderele modulelor refăcute se adaugă pe listă pe rând.
 */
export const KIT_RULE_DIRS = [
  'src/components/kit',
  'src/app/(dashboard)/admin/kit',
  // Recoltări (modul pilot)
  'src/app/(dashboard)/recoltari',
  'src/components/recoltari',
  // Comenzi
  'src/app/(dashboard)/comenzi',
  'src/components/comenzi',
  'src/lib/comenzi',
  // Livrări
  'src/app/(dashboard)/livrari',
  'src/components/livrari',
  'src/lib/livrari',
  // Acasă pe telefon (grila de desktop din `components/dashboard` nu e refăcută)
  'src/components/acasa',
  // Clienți, Culegători și secțiunile noi din Setări
  'src/app/(dashboard)/clienti',
  'src/components/clienti',
  'src/lib/clienti',
  'src/app/(dashboard)/culegatori',
  'src/components/culegatori',
  'src/lib/culegatori',
  'src/components/setari',
  // Cheltuieli + Investiții (o pagină, două file) și Vânzări
  'src/app/(dashboard)/cheltuieli',
  'src/app/(dashboard)/investitii',
  'src/components/cheltuieli',
  'src/lib/financial',
  'src/lib/bonuri',
  'src/app/(dashboard)/vanzari',
  'src/components/vanzari',
  'src/lib/vanzari',
  // Mai mult, Notificări, Setări (ecranele; `src/components/setari` e deja mai sus)
  'src/app/(dashboard)/mai-mult',
  'src/app/(dashboard)/notificari',
  'src/components/notifications',
  'src/app/(dashboard)/settings',
  // Invitația de instalare din platformă (promptul 34, §4).
  'src/components/pwa',
  'src/lib/pwa',
  // Logica din spatele ecranelor refăcute: Recoltări, Setări (profilul fermei, exportul) și Acasă pe telefon.
  // `src/lib/notifications/config.ts` rămâne afară: culorile hex din config merg în notificările push, nu în CSS.
  // Clopoțelul și foaia lui sunt pe kit din promptul 33 (`src/components/notifications`, mai jos).
  'src/lib/recoltari',
  'src/lib/setari',
  'src/lib/dashboard',
  // Tratamente (stropiri, fertirigare, pauza)
  'src/app/(dashboard)/tratamente',
  'src/components/tratamente',
  'src/lib/tratamente',
  // Magazia (promptul 28): pagina stă sub src/app/(dashboard)/tratamente/magazie.
  'src/components/magazie',
  'src/lib/magazie',
  // Factura din poză (promptul 45).
  'src/components/propuneri',
  'src/lib/propuneri',
  'src/app/(dashboard)/propuneri',
  'src/components/factura',
  'src/lib/factura',
  // Capcanele (promptul 29): tab-ul din Tratamente, fișa grupului (sub src/app/(dashboard)/tratamente/capcane), logica.
  'src/components/capcane',
  'src/lib/capcane',
  // Planul pe stadii (promptul 30): tab-ul Plan, „Planul întreg” (sub src/app/(dashboard)/tratamente/plan), logica.
  'src/components/plan',
  'src/lib/plan',
  // Analizele la fructe (promptul 26): tab-ul din Tratamente, raportul public `/a/[token]`, logica.
  'src/components/analize',
  'src/lib/analize',
  'src/app/a',
  // Stocuri, Produse, Rapoarte (prompt 19)
  'src/app/(dashboard)/stocuri',
  'src/components/stocuri',
  'src/lib/stocuri',
  'src/app/(dashboard)/produse',
  'src/components/produse',
  'src/lib/produse',
  'src/app/(dashboard)/rapoarte',
  'src/components/rapoarte',
  'src/lib/rapoarte',
  // Registrul de încasări și plăți (prompt 43): metoda și documentul din formulare, ecranul registrului.
  'src/components/registru',
  // Parcele și Lucrări (prompt 20; fostele Activități agricole)
  'src/app/(dashboard)/parcele',
  'src/components/parcele',
  'src/lib/parcele',
  'src/app/(dashboard)/lucrari',
  'src/components/lucrari',
  'src/lib/lucrari',
  // Echipa și Actele fermei (prompt 21; ecranele stau în `src/app/(dashboard)/settings`, deja pe listă)
  'src/components/echipa',
  'src/lib/echipa',
  'src/components/acte',
  'src/lib/acte',
  // Acceptarea invitației de operator și pagina operatorului din link dezactivat (prompt 23)
  'src/app/invite',
  'src/app/acces-oprit',
  // Bannerul cu actele lipsă (Actele fermei, prompt 21).
  'src/components/legal-docs',
  // Prima pagină, /start (cu ecranul de așteptare din demo), Login și paginile de parolă, „Planul tău” (prompt 31).
  // `src/components/auth` rămâne afară: sigla Google are culorile ei.
  'src/components/landing',
  // Lansarea beta (promptul 50)
  'src/components/legal',
  'src/components/masurare',
  'src/app/termeni',
  'src/app/confidentialitate',
  'src/app/(dashboard)/admin/lansare',
  'src/components/admin/lansare',
  'src/lib/lansare',
  'src/components/monitoring',
  'src/components/marketing',
  'src/lib/marketing',
  'src/app/(onboarding)/start',
  'src/app/(auth)',
  'src/app/(dashboard)/planuri',
  // Material săditor pe desktop (prompt 36, §A5): doar fișa nouă de desktop; pagina de telefon nu e refăcută.
  'src/components/vanzari-butasi/desktop',
]

/**
 * Fișiere vechi dintr-un folder deja verificat, folosite încă de un modul nerefăcut.
 * Se scot de aici când modulul respectiv e refăcut.
 */
export const KIT_RULE_PENDING_FILES = [
  // Produse: formularele vechi cu poze și blocul de asociație, nefolosite până la magazinul nou (prompt 19).
  'src/components/produse/AddProdusDialog.tsx',
  'src/components/produse/EditProdusDialog.tsx',
  'src/components/produse/ProductAssociationOfferBlock.tsx',
  'src/components/produse/ProdusFormSummary.tsx',
  // Confirmarea veche de ștergere, folosită încă de Material săditor (nerefăcut).
  'src/components/parcele/DeleteConfirmDialog.tsx',
  // Notificările (promptul 33): clopoțelul și foaia sunt pe kit; bannerul push și toast-urile rămân de refăcut.
  'src/components/notifications/PushPermissionBanner.tsx',
  'src/components/notifications/NotificationToastProvider.tsx',
]

/**
 * Densitatea de desktop (promptul 37, §1). „Fișierele de desktop pure” = `src/components/kit/desktop/**` și orice
 * fișier cu „Desktop” în nume: doar ele (plus lista de mai jos) folosesc clasele `text-d-*` / `h-d-*` / `w-d-*` /
 * `size-d-*` / `rounded-d*`, iar în ele nu se folosesc componentele de telefon.
 */
export const KIT_DESKTOP_DIR = 'src/components/kit/desktop/'

/**
 * Fișiere mixte (telefon + desktop în același fișier) care au voie la clasele de desktop. Ramura de desktop se
 * randează doar cu `useEsteDesktop()` sau sub `lg:`; telefonul nu primește nimic din ele.
 */
export const KIT_DESKTOP_MIXED_FILES = [
  // Antetul ecranelor: pe desktop randează `AntetPagina` (butonul paginii, `useAddAction`).
  'src/components/app/PageHeader.tsx',
  // Bara laterală: clasele de desktop doar sub `lg:` (între 768 și 1023 px rămâne cea de azi).
  'src/components/layout/Sidebar.tsx',
  // Butonul unic: definește mărimile `d` / `d-icon`.
  'src/components/ui/button.tsx',
]

/**
 * Fișiere de desktop pure încă neconvertite la densitatea nouă (folosesc componente de telefon). Se scot de aici pe
 * rând, în §3 al promptului 37.
 */
export const KIT_DESKTOP_PENDING_FILES = [
  // Componentele vechi de desktop ale Asociației (rămâne doar cu carcasa nouă, decizia 14 din promptul 36).
  'src/components/ui/desktop/DesktopInspectorPanel.tsx',
  'src/components/ui/desktop/DesktopSplitPane.tsx',
  'src/components/ui/desktop/DesktopToolbar.tsx',
  // Se convertesc în §2 / §3.
]

/** Componentele de telefon care nu se mai folosesc în fișierele de desktop. */
const COMPONENTE_TELEFON = [
  'BigInput',
  'BigTextarea',
  'ListRow',
  'StatTile',
  'StatHero',
  'ActionCard',
  'Tile',
  'TileGroup',
  'Segments',
  'FilterPills',
  'SummaryRow',
  'SummaryList',
]

/** Minimul de pe desktop: 12 px text ajutător, 32 px ținte de clic. */
const MIN_TEXT_PX_DESKTOP = 12
const MIN_TINTA_PX_DESKTOP = 32

const CLASA_DESKTOP = /(?<![\w-])(?:[\w-]+:)*(?:text-d-(?:titlu|fisa|cifra|baza|secundar|eticheta)|(?:min-)?h-d-(?:control|principal|fila|antet|unelte)|size-d-(?:control|principal|icon)|w-d-(?:lista|panou)|rounded-d(?:-caseta)?)(?![\w-])/g

export function esteFisierDesktopPur(filePath) {
  const nume = filePath.split('/').pop() ?? ''
  return filePath.startsWith(KIT_DESKTOP_DIR) || /Desktop/.test(nume)
}

export function areVoieClaseDesktop(filePath) {
  return esteFisierDesktopPur(filePath) || KIT_DESKTOP_MIXED_FILES.includes(filePath)
}

/** Regulile de desktop pentru un fișier (pur, testat). */
export function scanDesktopFileContent({ filePath, content }) {
  const findings = []
  const seen = new Set()

  if (!areVoieClaseDesktop(filePath)) {
    for (const match of content.matchAll(CLASA_DESKTOP)) {
      pushFinding(
        findings,
        seen,
        filePath,
        content,
        match.index,
        'd-only',
        `Clasă de desktop (${match[0]}) într-un fișier care nu e de desktop. Pune-o într-o componentă din kit/desktop sau adaugă fișierul în KIT_DESKTOP_MIXED_FILES, cu motiv.`,
      )
    }
    return findings
  }

  if (!esteFisierDesktopPur(filePath)) return findings

  for (const nume of COMPONENTE_TELEFON) {
    for (const match of content.matchAll(new RegExp(`<${nume}(?![\\w])`, 'g'))) {
      pushFinding(findings, seen, filePath, content, match.index, 'd-fara-telefon', `<${nume}> e o componentă de telefon. Pe desktop folosește echivalentul din kit/desktop (docs/redesign/tokens.md, „Desktop”).`)
    }
  }
  for (const match of content.matchAll(/size=["'{]+(touch|touch-lg|icon-touch)["'}]+/g)) {
    pushFinding(findings, seen, filePath, content, match.index, 'd-fara-telefon', `Mărimea de telefon „${match[1]}” pe desktop. Folosește size="d" / "d-icon".`)
  }
  for (const match of content.matchAll(/(?<![\w-])text-\[(\d*\.?\d+)px\]/g)) {
    if (Number(match[1]) < MIN_TEXT_PX_DESKTOP) {
      pushFinding(findings, seen, filePath, content, match.index, 'd-text-min', `Text sub ${MIN_TEXT_PX_DESKTOP} px pe desktop (${match[1]}px).`)
    }
  }
  // Ținte de clic: în eticheta unui <button>, o înălțime / mărime numerică sub 32 px (fără `data-tinta-mica`).
  for (const match of content.matchAll(/<button\b[^>]*>/g)) {
    const eticheta = match[0]
    if (eticheta.includes('data-tinta-mica')) continue
    for (const clasa of eticheta.matchAll(/(?<=[\s"'`{])(?:h|size)-(?:(\d+(?:\.\d+)?)|\[(\d+)px\])(?![\w.-])/g)) {
      const px = clasa[1] !== undefined ? Number(clasa[1]) * 4 : Number(clasa[2])
      if (px < MIN_TINTA_PX_DESKTOP) {
        pushFinding(findings, seen, filePath, content, match.index + (clasa.index ?? 0), 'd-tinta-min', `Țintă de clic de ${px} px pe desktop; minimum ${MIN_TINTA_PX_DESKTOP} px (sau \`data-tinta-mica\`, cu motiv).`)
      }
    }
  }
  return findings
}

const TEXT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.css'])
const EXCLUDED_PATH_PATTERNS = [/\/__tests__\//, /\.test\.[cm]?[jt]sx?$/]

/** Sub 13 px nu se scrie nimic. */
const MIN_TEXT_PX = 13
const MIN_TEXT_REM = MIN_TEXT_PX / 16
/** De la 40 în sus începe scara de straturi (z-bar, z-nav, z-fab, …). */
const MIN_LAYER_Z = 40

const SIMPLE_RULES = [
  {
    rule: 'hex',
    regex: /(?<![&\w])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g,
    message: 'Culoare hex scrisă direct. Folosește clasele de tokeni (bg-surface, text-fg, …).',
  },
  {
    rule: 'dark-variant',
    regex: /(?<![\w-])dark:/g,
    message: 'Varianta `dark:` nu se folosește în kit: tokenii au deja valoare de noapte.',
  },
  {
    rule: 'legacy-token',
    regex: /--(?:agri-|text-primary(?![\w])|surface-card|status-|soft-)/g,
    message: 'Token vechi (alias). Folosește setul canonic din docs/redesign/tokens.md.',
  },
  {
    rule: 'text-xs',
    regex: /(?<![\w-])text-xs(?![\w-])/g,
    message: '`text-xs` are 12 px. Minimum 13 px (text-[13px]), doar pentru text ajutător.',
  },
  {
    rule: 'z-arbitrary',
    regex: /(?<![\w-])-?z-\[/g,
    message: 'z-index scris direct. Folosește clasele de strat (z-bar, z-nav, z-fab, z-overlay, z-modal, z-popover, z-toast).',
  },
  {
    rule: 'z-style',
    regex: /\bzIndex\b/g,
    message: '`zIndex` în `style`. Folosește clasele de strat.',
  },
]

function getLineNumber(content, index) {
  let line = 1
  for (let i = 0; i < index; i += 1) {
    if (content.charCodeAt(i) === 10) line += 1
  }
  return line
}

function getLinePreview(content, index) {
  const start = content.lastIndexOf('\n', index - 1) + 1
  const endIndex = content.indexOf('\n', index)
  const end = endIndex === -1 ? content.length : endIndex
  return content.slice(start, end).trim().slice(0, 160)
}

function pushFinding(findings, seen, filePath, content, index, rule, message) {
  const line = getLineNumber(content, index)
  const preview = getLinePreview(content, index)
  const key = `${filePath}:${line}:${rule}`
  if (seen.has(key)) return
  seen.add(key)
  findings.push({ filePath, line, rule, message, preview })
}

/** Funcție pură: primește textul unui fișier și întoarce abaterile. */
export function scanKitFileContent({ filePath, content }) {
  const findings = []
  const seen = new Set()

  for (const { rule, regex, message } of SIMPLE_RULES) {
    for (const match of content.matchAll(regex)) {
      pushFinding(findings, seen, filePath, content, match.index, rule, message)
    }
  }

  for (const match of content.matchAll(/(?<![\w-])text-\[(\d*\.?\d+)(px|rem|em)\]/g)) {
    const value = Number(match[1])
    const tooSmall = match[2] === 'px' ? value < MIN_TEXT_PX : value < MIN_TEXT_REM
    if (tooSmall) {
      pushFinding(
        findings,
        seen,
        filePath,
        content,
        match.index,
        'text-under-13',
        `Text sub ${MIN_TEXT_PX} px (${match[1]}${match[2]}). Scara: 26 / 22 / 19 / 17 / 15 / 13.`,
      )
    }
  }

  for (const match of content.matchAll(/(?<![\w-])-?z-(\d+)(?![\w-])/g)) {
    if (Number(match[1]) >= MIN_LAYER_Z) {
      pushFinding(
        findings,
        seen,
        filePath,
        content,
        match.index,
        'z-numeric',
        `z-${match[1]} e în zona scării de straturi. Folosește clasele de strat (z-bar, z-nav, z-fab, …).`,
      )
    }
  }

  return findings.sort((a, b) => a.line - b.line)
}

function normalizePath(value) {
  return value.split(path.sep).join('/')
}

function isRelevantFilePath(filePath) {
  if (!TEXT_EXTENSIONS.has(path.extname(filePath))) return false
  return !EXCLUDED_PATH_PATTERNS.some((pattern) => pattern.test(filePath))
}

async function listFiles(rootDir, relativeDir) {
  let entries
  try {
    entries = await fs.readdir(path.join(rootDir, relativeDir), { withFileTypes: true })
  } catch {
    return []
  }
  const files = []
  for (const entry of entries) {
    const relativePath = normalizePath(path.join(relativeDir, entry.name))
    if (entry.isDirectory()) {
      files.push(...(await listFiles(rootDir, relativePath)))
    } else if (entry.isFile() && isRelevantFilePath(relativePath)) {
      files.push(relativePath)
    }
  }
  return files
}

export async function runKitRules({ rootDir, dirs = KIT_RULE_DIRS } = {}) {
  const root = rootDir ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const scannedFiles = []
  const findings = []

  const pending = new Set(KIT_RULE_PENDING_FILES)

  for (const dir of dirs) {
    for (const filePath of await listFiles(root, dir)) {
      if (pending.has(filePath)) continue
      const content = await fs.readFile(path.join(root, filePath), 'utf8')
      scannedFiles.push(filePath)
      findings.push(...scanKitFileContent({ filePath, content }))
    }
  }

  // Regulile de desktop (promptul 37): `d-only` pe tot `src/`, restul în fișierele de desktop.
  const pendingDesktop = new Set(KIT_DESKTOP_PENDING_FILES)
  for (const filePath of await listFiles(root, 'src')) {
    if (filePath.endsWith('.css')) continue
    const content = await fs.readFile(path.join(root, filePath), 'utf8')
    const gasite = scanDesktopFileContent({ filePath, content })
    findings.push(...(pendingDesktop.has(filePath) ? gasite.filter((finding) => finding.rule === 'd-only') : gasite))
  }

  return { rootDir: root, dirs, scannedFiles, findings }
}
