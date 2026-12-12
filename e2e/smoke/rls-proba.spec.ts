import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

import { loadEnvConfig } from '@next/env'
import { expect, test } from '@playwright/test'

import { aziRo } from './demo'
import { DOSAR, clientPublic, fermaNoua, numara, operatorNou, probaFisiere, probaStergere, probaTabele, type Sesiune } from './rls-ajutoare'

/**
 * Proba drepturilor RLS, pe sesiuni reale (promptul 42, §1). Aceeași probă înainte și după migrările
 * `20261213100000` / `20261213110000`: drepturile trebuie să iasă identic.
 *
 *   RLS_PROBA=inainte npm run test:e2e:smoke -- rls-proba   → docs/redesign/rls-proba-inainte.json
 *   RLS_PROBA=dupa    npm run test:e2e:smoke -- rls-proba   → docs/redesign/rls-proba-dupa.json + comparația
 *   RLS_PROBA=umple   npm run test:e2e:smoke -- rls-proba   → o fermă demo nouă, umplută pentru `explain-42.sql`
 *
 * Creează două ferme demo din `/start` și un operator din link în prima („Scrie” pe Comenzi și Tratamente, „Citește” pe
 * Recoltări, „Nu” la rest). Citește și încearcă scrieri ca proprietarul A, operatorul A, proprietarul B și un vizitator
 * fără cont. Cheia publică, fără service role.
 *
 * Inserarea și modificarea nu pot salva nimic: pun `null` într-o coloană obligatorie. Postgres verifică întâi RLS (refuz
 * = `42501`) și abia apoi coloana (`23502` = RLS a lăsat să treacă). Se șterg doar rânduri și fișiere create de probă.
 * Se compară dreptul (tot / o parte / nimic), nu numărul, fiindcă fiecare rulare face ferme noi.
 */
const MOD = process.env.RLS_PROBA
test.skip(!['inainte', 'dupa', 'umple'].includes(MOD ?? ''), 'Pornește doar cu RLS_PROBA=inainte, dupa sau umple.')
test.describe.configure({ mode: 'serial' })

test('drepturile pe fiecare tabel, pe sesiuni reale', async ({ browser, baseURL }) => {
  test.skip(MOD !== 'inainte' && MOD !== 'dupa')
  test.setTimeout(900_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  const url = baseURL ?? 'http://localhost:3000'
  const a = await fermaNoua(browser, url)
  const b = await fermaNoua(browser, url)
  const operator = await operatorNou(browser, url, a)
  console.log(`[rls-proba] fermele demo: A ${a.tenantId}, B ${b.tenantId}`)
  const actori: Record<string, Sesiune> = {
    'proprietar A': a,
    'operator A': operator,
    'proprietar B': b,
    vizitator: { client: clientPublic(), userId: null },
  }

  const { drepturi, goale } = await probaTabele(a, b, actori)
  const stergere = await probaStergere(a, actori)
  const fisiere = await probaFisiere(a, actori)
  const rezultat = { rulat_la: new Date().toISOString(), ferme: { A: a.tenantId, B: b.tenantId }, fara_randuri_in_demo: goale, drepturi, stergere, fisiere }
  const iesire = join(DOSAR, `rls-proba-${MOD}.json`)
  mkdirSync(dirname(iesire), { recursive: true })
  writeFileSync(iesire, `${JSON.stringify(rezultat, null, 2)}\n`)
  console.log(`[rls-proba] scris ${iesire}`)

  if (MOD === 'dupa') {
    const caleInainte = join(DOSAR, 'rls-proba-inainte.json')
    expect(existsSync(caleInainte), 'lipsește rls-proba-inainte.json').toBe(true)
    const inainte = JSON.parse(readFileSync(caleInainte, 'utf8')) as typeof rezultat
    const diferente: string[] = []
    for (const parte of ['drepturi', 'stergere', 'fisiere'] as const) {
      for (const tabel of new Set([...Object.keys(inainte[parte]), ...Object.keys(rezultat[parte])])) {
        for (const actor of Object.keys(actori)) {
          const vechi = inainte[parte][tabel]?.[actor]
          const nou = rezultat[parte][tabel]?.[actor]
          if (vechi !== nou) diferente.push(`${parte} · ${tabel} · ${actor}:\n    înainte: ${vechi}\n    după:    ${nou}`)
        }
      }
    }
    console.log(diferente.length ? `[rls-proba] ${diferente.length} DIFERENȚE\n${diferente.join('\n')}` : '[rls-proba] zero diferențe')
    expect(diferente).toEqual([])
  }
})

test('o fermă demo umplută, pentru măsurătoare', async ({ browser, baseURL }) => {
  test.skip(MOD !== 'umple')
  test.setTimeout(300_000)
  loadEnvConfig(process.cwd(), false, { info: () => undefined, error: console.error })
  const f = await fermaNoua(browser, baseURL ?? 'http://localhost:3000')
  const tenant_id = f.tenantId
  const prima = async (tabel: string) => ((await f.client.from(tabel).select('id').eq('tenant_id', tenant_id).limit(1)).data?.[0] as { id: string }).id
  const [parcela_id, culegator_id, client_id] = [await prima('parcele'), await prima('culegatori'), await prima('clienti')]
  const N = 600
  const an = Number(aziRo().slice(0, 4))
  /** Zile răspândite în sezonul curent, de la 1 iunie, cinci rânduri pe zi. */
  const zi = (i: number) => new Date(Date.UTC(an, 5, 1 + Math.floor(i / 5))).toISOString().slice(0, 10)
  const randuri = (fa: (i: number) => Record<string, unknown>) => Array.from({ length: N }, (_, i) => ({ tenant_id, ...fa(i) }))
  const adauga = async (tabel: string, lista: Record<string, unknown>[], lot = 100) => {
    for (let i = 0; i < lista.length; i += lot) {
      const { error } = await f.client.from(tabel).insert(lista.slice(i, i + lot))
      expect(error, `${tabel}: ${error?.message}`).toBeNull()
    }
  }
  const m = `M42-${Date.now().toString(36)}`
  await adauga('recoltari', randuri((i) => ({ id_recoltare: `${m}-R${i}`, data: zi(i), parcela_id, culegator_id, kg_cal1: 5 + (i % 7), kg_cal2: i % 3, pret_lei_pe_kg_snapshot: 4 })))
  await adauga('vanzari', randuri((i) => ({ id_vanzare: `${m}-V${i}`, data: zi(i), client_id, cantitate_kg: 2 + (i % 5), pret_lei_kg: 30, status_plata: 'platit' })))
  await adauga('cheltuieli_diverse', randuri((i) => ({ id_cheltuiala: `${m}-C${i}`, data: zi(i), categorie: 'Altele', suma_lei: 10 + (i % 40) })))
  const { data: grup, error } = await f.client
    .from('capcane_montate')
    .insert({ tenant_id, parcela_id, tip_capcana: 'drosophila', nr_bucati: 5, data_montare: zi(0) })
    .select('id')
    .single()
  expect(error).toBeNull()
  // Loturi mici: triggerul recitește toate verificările grupului la fiecare rând; înainte de migrare, 100 odată depășesc
  // limita de timp a bazei.
  await adauga('capcane_verificari', randuri((i) => ({ capcana_montata_id: (grup as { id: string }).id, data_verificare: zi(i), nr_capturati: i % 4, capcana_nr: (i % 5) + 1 })), 10)
  const numere = await Promise.all(['recoltari', 'vanzari', 'cheltuieli_diverse', 'capcane_verificari'].map(async (t) => `${t} ${await numara(f.client, t, 'tenant_id', tenant_id)}`))
  console.log(`[rls-umple] ferma demo ${tenant_id}, proprietarul ${f.userId}: ${numere.join(', ')}`)
})
