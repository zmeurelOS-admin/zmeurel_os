/**
 * Fișiere din Storage ale unor ferme care nu mai există în `tenants` (promptul 54, §1). DOAR CITEȘTE: numără pe bucket;
 * cu `--lista` scrie și drumurile. Nu șterge nimic și nu are opțiune de ștergere.
 *
 * Rulare (PowerShell, din rădăcina proiectului):
 *   $env:JITI_ALIAS = '{"@":"' + ($PWD.Path -replace '\\','/') + '/src"}'
 *   node --env-file=.env.local node_modules/jiti/lib/jiti-cli.mjs scripts/fisiere-ramase.ts
 */
import { createServiceRoleClient } from '../src/lib/supabase/admin'
import { esteTenantIdValid } from '../src/lib/tenant/demo-cleanup'
import { citesteTenanti } from '../src/lib/tenant/demo-cleanup-server'
import { BUCKETURI_FERMA, listeazaBucket } from '../src/lib/tenant/fisiere-ferma'

async function main() {
  const lista = process.argv.includes('--lista')
  const admin = createServiceRoleClient()
  const vii = new Set((await citesteTenanti(admin)).map((t) => t.id))
  let total = 0

  for (const { bucket, radacina } of BUCKETURI_FERMA) {
    const ferme: string[] = []
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await admin.storage.from(bucket).list(radacina.replace(/\/$/, ''), { limit: 1000, offset })
      if (error) throw error
      ferme.push(...(data ?? []).map((e) => e.name).filter((n) => esteTenantIdValid(n) && !vii.has(n)))
      if ((data ?? []).length < 1000) break
    }
    let numar = 0
    for (const ferma of ferme) {
      const fisiere = await listeazaBucket(admin, ferma, bucket)
      numar += fisiere.length
      if (lista) for (const f of fisiere) console.log(`${bucket}\t${f.path}`)
    }
    total += numar
    console.log(`${bucket}: ${numar} fișiere de la ${ferme.length} ferme care nu mai există`)
  }
  console.log(`Total: ${total}`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
