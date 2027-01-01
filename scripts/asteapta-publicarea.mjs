/**
 * Așteaptă ca publicarea în producție a commitului să fie gata (promptul 56, §2), din anunțurile Vercel din GitHub.
 * Scrie `ruleaza=true|false` în `GITHUB_OUTPUT` și o notă în rezumatul rulării. Cod 1: publicarea n-a ajuns.
 * Rulare: `GITHUB_REPOSITORY=<org/repo> GITHUB_SHA=<sha> node scripts/asteapta-publicarea.mjs` (token: `GH_TOKEN`).
 */
import { appendFileSync } from 'node:fs'

import { hotaraste } from './publicare-reguli.mjs'

const repo = process.env.GITHUB_REPOSITORY
const sha = process.env.GITHUB_SHA
const token = process.env.GH_TOKEN
const minute = Number(process.env.ASTEPTARE_MINUTE || 20)
if (!repo || !sha) {
  console.error('Lipsesc GITHUB_REPOSITORY și GITHUB_SHA.')
  process.exit(1)
}

async function gh(cale) {
  const raspuns = await fetch(`https://api.github.com/repos/${repo}/${cale}`, {
    headers: { accept: 'application/vnd.github+json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(30_000),
  })
  if (!raspuns.ok) throw new Error(`GitHub ${raspuns.status} la ${cale}`)
  return raspuns.json()
}

const continute = new Map([[sha, true]])
async function contine(altSha) {
  if (!continute.has(altSha)) {
    const { status } = await gh(`compare/${sha}...${altSha}`)
    continute.set(altSha, status === 'ahead' || status === 'identical')
  }
  return continute.get(altSha)
}

/** Stările deja hotărâte, ca să nu fie citite la fiecare verificare (limita de cereri a tokenului). */
const hotarate = new Map()
async function stareaPublicarii(id) {
  if (hotarate.has(id)) return hotarate.get(id)
  const stari = (await gh(`deployments/${id}/statuses?per_page=30`)).map((s) => s.state)
  // O publicare veche trece în „inactive” când vine alta: reușită rămâne.
  const stare = stari.includes('success') ? 'success' : ['failure', 'error', 'inactive'].includes(stari[0]) ? 'failure' : 'pending'
  if (stare !== 'pending') hotarate.set(id, stare)
  return stare
}

async function citestePublicari() {
  const lista = await gh('deployments?environment=Production&per_page=8')
  const publicari = []
  for (const publicare of lista) {
    publicari.push({ sha: publicare.sha, stare: await stareaPublicarii(publicare.id), contine: await contine(publicare.sha) })
  }
  return publicari
}

function incheie({ actiune, nota }) {
  if (nota) console.log(nota)
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `ruleaza=${actiune === 'ruleaza'}\n`)
  if (process.env.GITHUB_STEP_SUMMARY && nota) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${nota}\n`)
  if (actiune === 'sarita') console.log(`::warning::${nota}`)
  if (actiune === 'esec') console.log(`::error::${nota}`)
  process.exit(actiune === 'esec' ? 1 : 0)
}

const limita = Date.now() + minute * 60_000
for (;;) {
  const expirat = Date.now() >= limita
  try {
    const { sha: headMain } = await gh('commits/main')
    const hotarare = hotaraste({ sha, headMain, publicari: await citestePublicari(), expirat })
    if (hotarare.actiune !== 'asteapta') incheie(hotarare)
  } catch (eroare) {
    console.log(`Nu am putut citi publicările: ${eroare.message}`)
    if (expirat) incheie({ actiune: 'esec', nota: `Nu am putut afla de la GitHub dacă ${sha.slice(0, 8)} e publicat.` })
  }
  await new Promise((gata) => setTimeout(gata, 20_000))
}
