import { NextResponse } from 'next/server'

import { captureApiError } from '@/lib/monitoring/report-error'
import { isProtectedDemoCleanupOwnerUserId } from '@/lib/auth/protected-account'
import { createServiceRoleClient } from '@/lib/supabase/admin'
import {
  DEMO_CLEANUP_MAX_PER_RUN,
  DEMO_CLEANUP_MAX_PICATE_LA_RAND,
  DEMO_CLEANUP_SAMPLE_EMAILS,
  demoCleanupMode,
  numaraProtejate,
  selecteazaDemoDeSters,
  semneFermaReala,
  type DemoDeSters,
} from '@/lib/tenant/demo-cleanup'
import {
  citesteEmailuri,
  citesteProtectii,
  citesteStareaFermei,
  citesteTenanti,
  stergeFermaDemo,
} from '@/lib/tenant/demo-cleanup-server'
import { listeazaFisiereFerma, numaraPeBucket, type FisierFerma, type NumarPeBucket } from '@/lib/tenant/fisiere-ferma'

export const runtime = 'nodejs'
/** Până la 150 de ferme șterse pe rulare, una câte una; ce nu încape în timp rămâne pentru noaptea următoare. */
export const maxDuration = 300

const ROUTE = '/api/cron/demo-tenant-cleanup'
/** Nu începe o fermă nouă după atât: restul rămâne pentru noaptea următoare, iar răspunsul ajunge întreg. */
const BUGET_MS = 240_000

function hasValidCronSecret(request: Request): boolean {
  const expected = process.env.CRON_SECRET
  if (!expected) return false
  const headerSecret = request.headers.get('x-cron-secret')
  const bearer = request.headers.get('authorization')
  const bearerSecret = bearer?.startsWith('Bearer ') ? bearer.slice(7) : null
  return headerSecret === expected || bearerSecret === expected
}

type SemnGasit = { tenantId: string; email: string; semne: string[] }

class TuraOpritaError extends Error {
  constructor(ultima: string) {
    super(
      `Curățarea demo-urilor s-a oprit: ${DEMO_CLEANUP_MAX_PICATE_LA_RAND} ferme picate la rând. ` +
        `Aceleași ferme vechi vor bloca și noaptea următoare. Ultima eroare: ${ultima}`,
    )
    this.name = 'TuraOpritaError'
  }
}

class FermaRealaError extends Error {
  constructor(readonly semn: SemnGasit) {
    super(`Semn de fermă reală la ${semn.tenantId}: ${semn.semne.join('; ')}`)
    this.name = 'FermaRealaError'
  }
}

/**
 * Reverifică o fermă; întoarce semnele de fermă reală (gol = se poate șterge) și operatorii din link legați doar de ea,
 * sau `null` dacă ferma nu mai există.
 */
async function reverifica(
  admin: ReturnType<typeof createServiceRoleClient>,
  candidat: DemoDeSters,
): Promise<{ semne: string[]; operatoriAscunsi: string[] } | null> {
  const stare = await citesteStareaFermei(admin, candidat, isProtectedDemoCleanupOwnerUserId)
  if (!stare.tenant) return null
  return { semne: semneFermaReala(candidat, stare, new Date()), operatoriAscunsi: stare.operatoriAscunsi ?? [] }
}

/**
 * Curățarea nocturnă a demo-urilor (04:00 UTC).
 * În producție șterge; cu `DEMO_CLEANUP_MODE=oprit` și în afara producției doar numără (`mod: "proba"`).
 * O fermă cu semn de fermă reală nu se atinge: e sărită și apare în `sariteFermaReala` (și în Sentry); celelalte
 * din lot se șterg. În probă, aceleași ferme apar la `semneFermaReala`.
 */
export async function GET(request: Request) {
  if (!hasValidCronSecret(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const inceput = Date.now()
  const faraTimp = () => Date.now() - inceput > BUGET_MS
  const mod = demoCleanupMode()
  const admin = createServiceRoleClient()

  try {
    const [tenanti, emailuri, protectii] = await Promise.all([
      citesteTenanti(admin),
      citesteEmailuri(admin),
      citesteProtectii(admin),
    ])
    const selectie = selecteazaDemoDeSters(tenanti, emailuri, new Date(), {
      ...protectii,
      esteProprietarProtejat: isProtectedDemoCleanupOwnerUserId,
    })
    const lot = selectie.deSters.slice(0, DEMO_CLEANUP_MAX_PER_RUN)
    const comun = {
      fermeDeSters: selectie.deSters.length,
      fermeInRulare: lot.length,
      limitaPeRulare: DEMO_CLEANUP_MAX_PER_RUN,
      protejate: numaraProtejate(selectie.protejate),
    }

    if (mod === 'proba') {
      // Doar fermele din lot: la toate candidatele ar trece de timpul funcției.
      const gasite: FisierFerma[] = []
      for (const candidat of lot) {
        if (faraTimp()) break
        gasite.push(...(await listeazaFisiereFerma(admin, candidat.tenantId)))
      }
      const semneFermaRealaGasite: SemnGasit[] = []
      let operatoriAscunsi = 0
      for (const candidat of lot) {
        if (faraTimp()) break
        const verificare = await reverifica(admin, candidat)
        if (!verificare) continue
        operatoriAscunsi += verificare.operatoriAscunsi.length
        if (verificare.semne.length > 0) {
          semneFermaRealaGasite.push({ tenantId: candidat.tenantId, email: candidat.email, semne: verificare.semne })
        }
      }
      const payload = {
        ok: true,
        mod: 'proba' as const,
        ...comun,
        fisiere: gasite.length,
        fisierePeBucket: numaraPeBucket(gasite),
        operatoriAscunsi,
        emailuriExemplu: selectie.deSters.slice(0, DEMO_CLEANUP_SAMPLE_EMAILS).map((candidat) => candidat.email),
        semneFermaReala: semneFermaRealaGasite,
      }
      console.info('[demo-tenant-cleanup] proba', JSON.stringify(payload))
      return NextResponse.json(payload)
    }

    // Mod `sterge`. Fiecare fermă se reverifică chiar înainte de ștergere (emailul proprietarului, membrii,
    // magazinul…). Una cu semn de fermă reală se sare (nu se atinge nimic din ea) și se raportează; restul lotului
    // se șterge.
    let fermeSterse = 0
    let fermeDisparute = 0
    let utilizatoriStersi = 0
    let operatoriStersi = 0
    let picateLaRand = 0
    let oprire: 'limita' | 'timp' | 'erori' | null = null
    const fisierePeBucket: NumarPeBucket = {}
    const erori: string[] = []
    const sariteFermaReala: SemnGasit[] = []

    // Toți candidații, cei mai vechi întâi: o fermă sărită sau picată nu ocupă un loc din limită.
    for (const candidat of selectie.deSters) {
      if (fermeSterse >= DEMO_CLEANUP_MAX_PER_RUN) {
        oprire = 'limita'
        break
      }
      if (faraTimp()) {
        oprire = 'timp'
        break
      }

      // O eroare la recitire (schema, baza) oprește toată tura cu 500, înaintea oricărei ștergeri din fermă.
      const verificare = await reverifica(admin, candidat)
      if (verificare === null) {
        fermeDisparute += 1
        continue
      }
      if (verificare.semne.length > 0) {
        // Sărită cu bună știință: nu intră în numărătoarea celor picate și nici nu o resetează.
        const semn = { tenantId: candidat.tenantId, email: candidat.email, semne: verificare.semne }
        sariteFermaReala.push(semn)
        captureApiError(new FermaRealaError(semn), { route: ROUTE, tenantId: candidat.tenantId, tags: { mod } })
        continue
      }

      const deFerma: NumarPeBucket = {}
      try {
        const rezultat = await stergeFermaDemo(admin, candidat, verificare.operatoriAscunsi, deFerma)
        picateLaRand = 0
        fermeSterse += 1
        operatoriStersi += rezultat.operatoriStersi
        if (rezultat.utilizatorSters) utilizatoriStersi += 1
        if (rezultat.avertismente.length > 0) {
          const message = `tenant ${candidat.tenantId}: ${rezultat.avertismente.join('; ')}`
          erori.push(message)
          captureApiError(new Error(message), { route: ROUTE, tenantId: candidat.tenantId, tags: { mod } })
        }
      } catch (error) {
        picateLaRand += 1
        const message = error instanceof Error ? error.message : 'unknown'
        erori.push(`tenant ${candidat.tenantId}: ${message}`)
        captureApiError(error, { route: ROUTE, tenantId: candidat.tenantId, tags: { mod } })
      } finally {
        for (const [bucket, n] of Object.entries(deFerma) as Array<[keyof NumarPeBucket, number]>) {
          fisierePeBucket[bucket] = (fisierePeBucket[bucket] ?? 0) + n
        }
      }

      if (picateLaRand >= DEMO_CLEANUP_MAX_PICATE_LA_RAND) {
        oprire = 'erori'
        captureApiError(new TuraOpritaError(erori[erori.length - 1] ?? 'necunoscută'), { route: ROUTE, tags: { mod } })
        break
      }
    }

    const payload = {
      ok: true,
      mod: 'sterge' as const,
      ...comun,
      fermeSterse,
      utilizatoriStersi,
      operatoriStersi,
      fisiereSterse: Object.values(fisierePeBucket).reduce((total, n) => total + n, 0),
      fisierePeBucket,
      oprire,
      opritDeTimp: oprire === 'timp',
      ramasePentruUrmatoareaRulare: Math.max(0, selectie.deSters.length - fermeSterse - fermeDisparute),
      sariteFermaReala,
      ...(erori.length > 0 ? { erori } : {}),
    }
    console.info('[demo-tenant-cleanup] sterge', JSON.stringify(payload))
    return NextResponse.json(payload)
  } catch (error) {
    captureApiError(error, { route: ROUTE, tags: { mod } })
    return NextResponse.json(
      { ok: false, mod, error: error instanceof Error ? error.message : 'Cleanup failed' },
      { status: 500 },
    )
  }
}
