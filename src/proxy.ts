import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

import { asociatiaActiva } from '@/lib/asociatie/activa'
import { APP_URL } from '@/lib/brand'
import { buildLoginUrl } from '@/lib/auth/redirects'
import {
  firstAllowedRoute,
  getAccessForPath,
  isOperatorHardBlockedPath,
  isPathAllowedForAccess,
  normalizeFarmMemberAccess,
  resolveFarmMemberAccess,
} from '@/lib/farm-members/access'
import { ANTET, antetNivelModul, stripProxyOwnedHeaders } from '@/lib/auth/proxy-headers'
import { isHiddenOperatorEmail } from '@/lib/farm-members/operator-link'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { destinatieRedirect, flagRedirectActiv } from '@/lib/redirect-domeniu'
import { getNonOperatorTenantIdOrNull, getTenantIdByUserIdOrNull } from '@/lib/tenant/get-tenant'
import { esteEmailDemo } from '@/lib/auth/domenii-ascunse'
import type { Database } from '@/types/supabase'
import { DOMENIU_MAGAZIN_IMPLICIT, esteHostExtrasezon } from '@/app/comanda/magazin'

function clearStaleSupabaseAuthCookies(request: NextRequest, response: NextResponse) {
  const authCookieRegex = /^sb-.*-auth-token(?:\.\d+)?$/
  const codeVerifierRegex = /^sb-.*-auth-token-code-verifier$/

  request.cookies.getAll().forEach(({ name }) => {
    if (!authCookieRegex.test(name) && !codeVerifierRegex.test(name)) {
      return
    }

    request.cookies.delete(name)
    response.cookies.delete(name)
  })
}

/** Copiază pe `target` cookie-urile puse de Supabase (sesiune reîmprospătată, cookie-uri șterse). */
function withSessionCookies<T extends NextResponse>(target: T, source: NextResponse | null): T {
  source?.cookies.getAll().forEach((cookie) => target.cookies.set(cookie))
  return target
}

function redirectTo(request: NextRequest, pathname: string, cookieSource: NextResponse | null = null) {
  const redirectUrl = request.nextUrl.clone()
  redirectUrl.pathname = pathname
  redirectUrl.search = ''
  return withSessionCookies(NextResponse.redirect(redirectUrl), cookieSource)
}

function redirectToLogin(request: NextRequest, cookieSource: NextResponse | null = null) {
  const next = `${request.nextUrl.pathname}${request.nextUrl.search}`
  return withSessionCookies(NextResponse.redirect(new URL(buildLoginUrl({ next }), request.url)), cookieSource)
}

const SHOP_DOMAIN = (process.env.SHOP_DOMAIN?.trim() || DOMENIU_MAGAZIN_IMPLICIT).toLowerCase()

function normalizeHost(host: string | null): string {
  return (host ?? '').split(':')[0]?.toLowerCase() ?? ''
}

function isPublicShopHost(request: NextRequest): boolean {
  return normalizeHost(request.headers.get('host')) === SHOP_DOMAIN
}

/** Document routes with no session, tenant, or auth cookie handling in proxy. */
function isPurePublicNoAuthBypassRoute(pathname: string, request: NextRequest): boolean {
  if (isPublicShopHost(request)) return true

  return (
    pathname === '/' ||
    pathname === '/comanda' ||
    pathname.startsWith('/comanda/') ||
    // Raportul public al unei analize la fructe: fără sesiune și fără cookie-uri de autentificare.
    pathname.startsWith('/a/')
  )
}

export async function proxy(request: NextRequest) {
  // Adresele vechi (domeniul de dinainte → APP_URL, `redirect-domeniu.ts`), doar cu REDIRECT_OLD_DOMAIN=1. Primul pas: fără sesiune, fără bază.
  const redirectDomeniu = destinatieRedirect({
    host: request.headers.get('host'),
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    activ: flagRedirectActiv(),
    appUrl: APP_URL,
  })
  if (redirectDomeniu) return NextResponse.redirect(redirectDomeniu, 308)

  // Asociația pe pauză (promptul 47): API-ul ei răspunde 404 înainte de sesiune, ca un vizitator fără cont să nu
  // primească redirecționare la login. Fiecare rută are și garda ei (`raspunsAsociatieOprita`).
  if (!asociatiaActiva() && request.nextUrl.pathname.startsWith('/api/association')) {
    return NextResponse.json({ ok: false, success: false, error: 'Nu există.' }, { status: 404 })
  }

  const requestHeaders = new Headers(request.headers)
  stripProxyOwnedHeaders(requestHeaders)
  const { pathname } = request.nextUrl

  const isAuthCallbackRoute =
    pathname === '/auth/callback' ||
    pathname === '/auth/callback/'

  // Pagina afacerii (promptul 51): `/` de pe domeniile ei o arată direct, fără redirecționare și fără sesiune. Doar
  // domeniul magazinului e public cu totul; pe celelalte restul adreselor se poartă ca pe platformă.
  if (pathname === '/' && esteHostExtrasezon(request.headers.get('host'))) {
    const rewriteUrl = request.nextUrl.clone()
    rewriteUrl.pathname = '/comanda'
    return NextResponse.rewrite(rewriteUrl, {
      request: {
        headers: requestHeaders,
      },
    })
  }

  if (isPurePublicNoAuthBypassRoute(pathname, request)) {
    // Raportul public nu primește cookie-urile sesiunii (pagina nu știe cine o deschide).
    if (pathname.startsWith('/a/')) requestHeaders.delete('cookie')
    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    })
  }

  let supabaseResponse = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({
            request: {
              headers: requestHeaders,
            },
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  /**
   * Răspunsul care merge mai departe spre pagină: creat abia acum, cu antetele finale (Next le copiază la creare,
   * deci ce se pune după `NextResponse.next()` nu mai ajunge la layout), plus cookie-urile sesiunii.
   * Cookie-urile reîmprospătate merg și în cererea spre pagină (`request.cookies.set` scrie în `request.headers`).
   */
  const continueRequest = () => {
    const cookieHeader = request.headers.get('cookie')
    if (cookieHeader) requestHeaders.set('cookie', cookieHeader)
    else requestHeaders.delete('cookie')
    return withSessionCookies(NextResponse.next({ request: { headers: requestHeaders } }), supabaseResponse)
  }

  const isApiRoute = pathname.startsWith('/api/')
  const isStaticPublicFile = /\.(?:js|map|svg|png|jpg|jpeg|gif|webp|ico)$/i.test(pathname)
  const isPublicAssetRoute =
    pathname === '/manifest.webmanifest' ||
    pathname === '/manifest.json' ||
    pathname === '/sw.js' ||
    pathname === '/apple-icon' ||
    pathname === '/push-handlers.js' ||
    pathname === '/service-worker.js' ||
    pathname === '/favicon.ico' ||
    (pathname.startsWith('/workbox-') && pathname.endsWith('.js')) ||
    pathname.startsWith('/icons/') ||
    isStaticPublicFile

  // Public routes that should NOT require authentication
  const isPublicRoute =
    pathname === '/' ||
    pathname === '/start' ||
    pathname === '/login' ||
    pathname === '/acces-oprit' ||
    pathname === '/register' ||
    pathname === '/termeni' ||
    pathname === '/confidentialitate' ||
    pathname.startsWith('/auth/') ||
    pathname.startsWith('/invite/') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/update-password') ||
    pathname === '/comanda' ||
    pathname.startsWith('/comanda/') ||
    pathname.startsWith('/a/') ||
    pathname.startsWith('/livrator/') ||
    pathname.startsWith('/magazin') ||
    pathname.startsWith('/api/shop') ||
    pathname.startsWith('/api/livrator/') ||
    pathname === '/api/invite/accept' ||
    pathname === '/api/auth/beta-signup' ||
    pathname === '/api/auth/beta-guest' ||
    pathname === '/api/masurare' ||
    pathname === '/api/erori-client' ||
    pathname === '/api/integrations/google/sync-now' ||
    pathname.startsWith('/api/cron/') ||
    pathname === '/api/share/contact' ||
    isPublicAssetRoute

  // Never touch auth cookies on callback routes; PKCE exchange depends on code_verifier.
  if (isAuthCallbackRoute) {
    return continueRequest()
  }

  // Get the current user session
  let user = null
  let authErrorCode: string | null = null

  try {
    const {
      data: { user: currentUser },
      error,
    } = await supabase.auth.getUser()

    user = currentUser
    authErrorCode = (error as { code?: string } | null)?.code ?? null
  } catch (error) {
    authErrorCode = (error as { code?: string } | null)?.code ?? null
  }

  if (authErrorCode === 'refresh_token_not_found') {
    clearStaleSupabaseAuthCookies(request, supabaseResponse)
    user = null
  }

  // If user is NOT authenticated
  if (!user) {
    // Allow access to public routes
    if (isPublicRoute) {
      return continueRequest()
    }

    // Redirect to login for protected routes
    return redirectToLogin(request, supabaseResponse)
  }

  // Landing is always visible, even for authenticated users.
  if (pathname === '/') {
    return continueRequest()
  }

  const needsTenantGuard =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/reset-password-request' ||
    pathname === '/start' ||
    (!isPublicRoute && !isApiRoute)

  if (!needsTenantGuard) {
    return continueRequest()
  }

  let tenantId: string | null = null
  let operatorMember:
    | {
        tenant_id: string
        role: string
        modules_access: unknown
      }
    | null = null
  let operatorAccess = normalizeFarmMemberAccess(null)
  let operatorFirstRoute = '/comenzi'
  // true doar când query-ul admin farm_members de mai jos a rulat fără eroare
  // (miss definitiv = user-ul nu e operator). Pe eroare rămâne false și forțează
  // fallback la rezolvarea completă, care re-verifică operator.
  let operatorLookupSucceeded = false

  // Promptul 54, §3: ferma proprie se citește odată cu apartenența de operator, ca să nu fie două drumuri la rând.
  // Apartenența de operator câștigă oricum (și pentru cine are și ferma lui), iar rezultatul de aici contează doar
  // când citirea `farm_members` a reușit și n-a găsit nimic. Eroarea se ține, nu se aruncă.
  const fermaProprie = (async () => getNonOperatorTenantIdOrNull(supabase, user.id))().then(
    (id) => ({ id, eroare: null as unknown }),
    (eroare: unknown) => ({ id: null, eroare: eroare ?? new Error('unknown') }),
  )

  // Sursă unică pentru apartenența de operator: un singur query farm_members
  // (service-role) per request. Rulează înaintea rezolvării de tenant, astfel
  // încât operatorii să nu mai interogheze farm_members și prin
  // getTenantIdByUserIdOrNull() (al doilea query redundant, semnalat în audit).
  // RLS „member can read own row" (user_id = auth.uid()) garantează că și
  // clientul de sesiune ar returna exact același rând, deci rezultatul
  // autorizării rămâne identic.
  try {
    const admin = getSupabaseAdmin()
    const { data: member, error: memberError } = await admin
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .from('farm_members' as any)
      .select('tenant_id, role, modules_access')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .eq('role', 'operator')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()

    const farmMember = member as unknown as { tenant_id?: string; role?: string; modules_access?: unknown } | null
    if (!memberError) {
      operatorLookupSucceeded = true
    }
    if (!memberError && farmMember?.tenant_id) {
      operatorMember = {
        tenant_id: farmMember.tenant_id,
        role: farmMember.role ?? 'operator',
        modules_access: farmMember.modules_access,
      }
      operatorAccess = resolveFarmMemberAccess(operatorMember.modules_access, { legacyFallback: true })
      operatorFirstRoute = firstAllowedRoute(operatorAccess)
    }
  } catch (error) {
    console.error('[proxy] farm member lookup failed', {
      pathname,
      userId: user.id,
      message: error instanceof Error ? error.message : 'unknown',
    })
  }

  // Operatorul din link (cont ascuns) fără apartenență activă (dezactivat): nu are fermă proprie și nu-și poate face
  // una; nu ajunge pe /start, ci pe pagina care îi spune să ceară un link nou.
  if (!operatorMember && operatorLookupSucceeded && isHiddenOperatorEmail(user.email)) {
    return redirectTo(request, '/acces-oprit', supabaseResponse)
  }

  if (operatorMember) {
    // Operator: tenant-ul e cel din apartenența deja rezolvată mai sus.
    // Nu mai apelăm getTenantIdByUserIdOrNull() — ar reinteroga farm_members.
    tenantId = operatorMember.tenant_id
  } else {
    // Non-operator: dacă query-ul admin farm_members a reușit (miss confirmat),
    // folosim ferma proprie / din profil citită deja — un singur query farm_members per request.
    // Dacă query-ul admin a eșuat, folosim fallback-ul complet care re-verifică
    // operator, ca să păstrăm comportamentul dinainte de optimizare.
    try {
      if (operatorLookupSucceeded) {
        const proprie = await fermaProprie
        if (proprie.eroare) throw proprie.eroare
        tenantId = proprie.id
      } else {
        tenantId = await getTenantIdByUserIdOrNull(supabase, user.id)
      }
    } catch (error) {
      console.error('[proxy] tenant lookup failed', {
        pathname,
        userId: user.id,
        message: error instanceof Error ? error.message : 'unknown',
      })
      return continueRequest()
    }
  }

  requestHeaders.set(ANTET.userId, user.id)
  if (user.email) {
    requestHeaders.set(ANTET.userEmail, user.email)
  } else {
    requestHeaders.delete(ANTET.userEmail)
  }

  if (tenantId) {
    requestHeaders.set(ANTET.tenantId, tenantId)
  } else {
    requestHeaders.delete(ANTET.tenantId)
  }

  // Din demo la cont (promptul 50): cu sesiunea demo, formularul de cont nou se deschide, nu trimite înapoi în demo.
  const demoSpreContNou =
    !operatorMember &&
    esteEmailDemo(user.email) &&
    (pathname === '/register' || (pathname === '/login' && request.nextUrl.searchParams.get('mode') === 'register'))
  if (demoSpreContNou) return continueRequest()

  if (pathname === '/login' || pathname === '/register' || pathname === '/reset-password-request') {
    return redirectTo(request, operatorMember ? operatorFirstRoute : tenantId ? '/dashboard' : '/start', supabaseResponse)
  }

  if (pathname === '/start') {
    return operatorMember ? redirectTo(request, operatorFirstRoute, supabaseResponse) : continueRequest()
  }

  if (!tenantId && !isPublicRoute && !isApiRoute) {
    return redirectTo(request, '/start', supabaseResponse)
  }

  if (operatorMember) {
    requestHeaders.set(ANTET.memberRole, 'operator')
    requestHeaders.set(ANTET.memberModules, operatorAccess.map((item) => `${item.module}:${item.level}`).join(','))

    const pathAccess = getAccessForPath(pathname, operatorAccess)
    if (pathAccess) {
      requestHeaders.set(ANTET.accessModule, pathAccess.module)
      requestHeaders.set(ANTET.accessLevel, pathAccess.level)
      requestHeaders.set(antetNivelModul(pathAccess.module), pathAccess.level)
    } else {
      requestHeaders.delete(ANTET.accessModule)
      requestHeaders.delete(ANTET.accessLevel)
    }

    if (
      isOperatorHardBlockedPath(pathname) ||
      (!isPublicRoute && !isApiRoute && !isPathAllowedForAccess(pathname, operatorAccess))
    ) {
      return redirectTo(request, operatorFirstRoute, supabaseResponse)
    }
  } else {
    requestHeaders.delete(ANTET.memberRole)
    requestHeaders.delete(ANTET.memberModules)
    requestHeaders.delete(ANTET.accessModule)
    requestHeaders.delete(ANTET.accessLevel)
  }

  // User is authenticated, allow access to protected routes
  return continueRequest()
}

/**
 * Matcher static, definit aici — Next.js 16 folosește `proxy.ts` (nu `middleware.ts`).
 * Nu re-exporta `config` din alt fișier; trebuie să fie analizabil la build.
 */
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - manifest + service worker assets
     * - icons directory
     * - public files (images, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico|apple-icon|manifest\\.webmanifest|manifest\\.json|sw\\.js|push-handlers\\.js|service-worker\\.js|workbox-.*\\.js|icons/.*|.*\\.(?:js|map|svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
