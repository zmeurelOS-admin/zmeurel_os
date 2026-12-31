import { NextResponse } from 'next/server'

import { ensureTenantForUser, normalizeFarmName } from '@/lib/auth/ensure-tenant'
import { TEXT_PREA_MULTE_CONTURI, areLocContNou } from '@/lib/auth/limita-conturi'
import { checkRateLimit } from '@/lib/api/rate-limit'
import { apiError, validateSameOriginMutation } from '@/lib/api/route-security'
import { captureApiError } from '@/lib/monitoring/report-error'
import { createServiceRoleClient } from '@/lib/supabase/admin'
import { textEroareAuth } from '@/lib/ui/text-eroare'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function readString(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

export const runtime = 'nodejs'

export async function POST(request: Request) {
  let userId: string | null = null

  try {
    const invalidOriginResponse = validateSameOriginMutation(request)
    if (invalidOriginResponse) {
      return invalidOriginResponse
    }

    const ip = request.headers.get('x-forwarded-for') || 'unknown'
    if (!checkRateLimit(ip, 5, 60_000)) {
      return NextResponse.json({ error: 'Prea multe încercări. Așteaptă un minut și încearcă din nou.' }, { status: 429 })
    }

    const body = (await request.json().catch(() => null)) as {
      email?: unknown
      password?: unknown
      farmName?: unknown
    } | null

    const email = readString(body?.email).toLowerCase()
    const password = typeof body?.password === 'string' ? body.password : ''
    const farmNameInput = readString(body?.farmName)

    if (!EMAIL_REGEX.test(email)) {
      return apiError(400, 'INVALID_EMAIL', 'Emailul nu e scris corect.')
    }

    if (password.length < 8) {
      return apiError(400, 'INVALID_PASSWORD', 'Parola are cel puțin 8 caractere.')
    }

    if (farmNameInput.length === 1) {
      return apiError(400, 'INVALID_FARM_NAME', 'Numele fermei are cel puțin 2 litere sau rămâne gol.')
    }

    if (!(await areLocContNou('cont', request.headers))) {
      return apiError(429, 'PREA_MULTE_CONTURI', TEXT_PREA_MULTE_CONTURI)
    }

    const farmName = normalizeFarmName(farmNameInput)
    const admin = createServiceRoleClient()
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        farm_name: farmName,
      },
    })

    if (error) {
      if (error.code === 'email_exists' || /already (been )?registered/i.test(error.message ?? '')) {
        return apiError(409, 'EMAIL_ALREADY_REGISTERED', 'Există deja un cont cu acest email. Intră cu el sau cere o parolă nouă.')
      }

      captureApiError(error, { route: '/api/auth/beta-signup', tags: { cod: error.code ?? null } })
      return apiError(400, 'SIGNUP_FAILED', textEroareAuth(error, 'Nu am putut face contul.'))
    }

    if (!data.user?.id) {
      return apiError(500, 'SIGNUP_FAILED', 'Contul nu s-a făcut până la capăt. Încearcă din nou.')
    }
    userId = data.user.id

    await ensureTenantForUser({
      supabase: admin,
      userId: data.user.id,
      fallbackFarmName: farmName,
    })

    return NextResponse.json({
      ok: true,
    })
  } catch (error) {
    captureApiError(error, {
      route: '/api/auth/beta-signup',
      userId,
    })
    return apiError(500, 'INTERNAL_ERROR', 'Nu am putut face contul. Încearcă din nou.')
  }
}
