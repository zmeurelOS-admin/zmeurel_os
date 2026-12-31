import { randomUUID } from 'node:crypto'

import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

import { ensureTenantForUser } from '@/lib/auth/ensure-tenant'
import { TEXT_PREA_MULTE_CONTURI, areLocContNou } from '@/lib/auth/limita-conturi'
import { checkRateLimit } from '@/lib/api/rate-limit'
import { apiError, validateSameOriginMutation } from '@/lib/api/route-security'
import { captureApiError } from '@/lib/monitoring/report-error'
import { createServiceRoleClient } from '@/lib/supabase/admin'
import { textEroareAuth } from '@/lib/ui/text-eroare'
import type { Database } from '@/types/supabase'
import { emailDemoNou } from '@/lib/auth/domenii-ascunse'

function buildGuestIdentity() {
  const token = randomUUID().replace(/-/g, '')
  return {
    email: emailDemoNou(token),
    password: `${randomUUID()}${randomUUID()}`,
    farmName: `tenant_demo_${token.slice(0, 8)}`,
  }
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

    if (!(await areLocContNou('demo', request.headers))) {
      return apiError(429, 'PREA_MULTE_CONTURI', TEXT_PREA_MULTE_CONTURI)
    }

    const guest = buildGuestIdentity()

    const admin = createServiceRoleClient()
    const { data, error } = await admin.auth.admin.createUser({
      email: guest.email,
      password: guest.password,
      email_confirm: true,
      user_metadata: {
        farm_name: guest.farmName,
        guest_mode: true,
      },
    })

    if (error) {
      return apiError(400, 'GUEST_SIGNUP_FAILED', textEroareAuth(error, 'Nu am putut porni demo-ul.'))
    }

    if (!data.user?.id) {
      return apiError(500, 'GUEST_SIGNUP_FAILED', 'Demo-ul nu a pornit până la capăt. Încearcă din nou.')
    }
    userId = data.user.id

    await ensureTenantForUser({
      supabase: admin,
      userId: data.user.id,
      fallbackFarmName: guest.farmName,
      isDemo: true,
    })

    const publicClient = createSupabaseClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
    const { data: sessionData, error: sessionError } = await publicClient.auth.signInWithPassword({
      email: guest.email,
      password: guest.password,
    })

    if (sessionError || !sessionData.session?.access_token || !sessionData.session.refresh_token) {
      return apiError(500, 'GUEST_SESSION_FAILED', textEroareAuth(sessionError, 'Nu am putut intra în demo.'))
    }

    return NextResponse.json({
      ok: true,
      email: guest.email,
      farmName: guest.farmName,
      accessToken: sessionData.session.access_token,
      refreshToken: sessionData.session.refresh_token,
    })
  } catch (error) {
    captureApiError(error, {
      route: '/api/auth/beta-guest',
      userId,
    })
    return apiError(500, 'INTERNAL_ERROR', 'Nu am putut porni demo-ul. Încearcă din nou.')
  }
}
