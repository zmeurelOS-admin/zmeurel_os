import webpush from 'web-push'

import { asociatiaActiva } from '@/lib/asociatie/activa'
import { getAssociationRoleForUserId } from '@/lib/association/resolve-association-role-server'
import { APP_URL, DEFAULT_APP_URL } from '@/lib/brand'
import { sanitizeForLog, toSafeErrorContext } from '@/lib/logging/redaction'
import { getSupabaseAdmin } from '@/lib/supabase/admin'
import { shouldSendWebPushForType } from '@/lib/notifications/config'
import { getNotificationHref } from '@/lib/notifications/navigation'

/**
 * Subiectul VAPID: contactul trimis serviciilor de push = adresa platformei (promptul 36: `APP_URL`, nu o adresă de
 * email inventată). `web-push` cere `https:` (sau `mailto:`), iar Apple refuză `localhost`: pe local sau pe o adresă
 * `http:` rămâne `https://caietulfermei.ro`. Abonamentele existente țin de cheia publică VAPID
 * (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`), nu de subiect, deci merg mai departe. `VAPID_SUBJECT` din mediu are întâietate.
 */
export function subiectVapid(appUrl: string = APP_URL): string {
  try {
    const url = new URL(appUrl)
    if (url.protocol === 'https:' && url.hostname !== 'localhost') return url.origin
  } catch {
    // adresă invalidă: cea implicită
  }
  return DEFAULT_APP_URL
}

const DEFAULT_VAPID_SUBJECT = subiectVapid()

let vapidConfigured = false

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT?.trim() || DEFAULT_VAPID_SUBJECT
  if (!pub?.trim() || !priv?.trim()) {
    return false
  }
  webpush.setVapidDetails(subject, pub.trim(), priv.trim())
  vapidConfigured = true
  return true
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyAdmin = any

export type PushSendResult = {
  attempted: number
  sent: number
  deleted: number
  failed: number
  skippedReason: 'not_configured' | 'list_failed' | 'no_subscriptions' | 'disabled_by_policy' | null
}

/**
 * Butoanele din notificare (Android: cel mult două). Vin din `notifications.data.push_actions`, pus doar de cod
 * (ex. mementoul analizelor): `url` deschide aplicația acolo, `post` cheamă o rută API cu cookie-ul sesiunii
 * (`public/push-handlers.js`). Doar căi relative din aplicație; orice altceva se ignoră.
 */
export type PushAction = { action: string; title: string; url?: string; post?: string }

export function pushActionsDinDate(data: Record<string, unknown> | null | undefined): PushAction[] {
  const raw = data?.push_actions
  if (!Array.isArray(raw)) return []
  const relativ = (value: unknown) => (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : undefined)
  const actions: PushAction[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const { action, title, url, post } = item as Record<string, unknown>
    if (typeof action !== 'string' || typeof title !== 'string' || !action || !title) continue
    const entry: PushAction = { action, title, url: relativ(url), post: relativ(post) }
    if (!entry.url && !entry.post) continue
    actions.push(entry)
    if (actions.length === 2) break
  }
  return actions
}

function buildPushPayload(input: {
  title: string
  body: string
  icon?: string
  url: string
  notificationId: string
  tag: string
  actions?: PushAction[]
}): string {
  return JSON.stringify({
    title: input.title,
    body: input.body,
    icon: input.icon,
    url: input.url,
    notificationId: input.notificationId,
    tag: input.tag,
    actions: input.actions ?? [],
  })
}

export async function sendPushToUser(
  userId: string,
  title: string,
  body: string,
  data?: {
    notificationId?: string
    type?: string
    urlPath?: string
    icon?: string
    notificationData?: Record<string, unknown> | null
    /**
     * Politica unificată: orice apel real către `web-push.sendNotification` trece prin
     * `shouldSendWebPushForType(type, notificationData)`. `bypassPolicy` e un flag intern, NU se
     * citește niciodată din JSON-ul unui request — îl setează doar `/api/push/test`
     * pentru fluxul diagnostic.
     */
    bypassPolicy?: boolean
  },
): Promise<PushSendResult> {
  const type = data?.type ?? 'system'
  if (!data?.bypassPolicy && !shouldSendWebPushForType(type, data?.notificationData ?? null)) {
    return { attempted: 0, sent: 0, deleted: 0, failed: 0, skippedReason: 'disabled_by_policy' }
  }

  if (!ensureVapidConfigured()) {
    console.warn('[push] VAPID keys missing; skipping push send')
    return { attempted: 0, sent: 0, deleted: 0, failed: 0, skippedReason: 'not_configured' }
  }

  try {
    const admin = getSupabaseAdmin() as AnyAdmin
    const { data: subs, error } = await admin.from('push_subscriptions').select('*').eq('user_id', userId)

    if (error) {
      console.error(
        '[push] list subscriptions failed',
        sanitizeForLog({
          userId,
          error: toSafeErrorContext(error),
        }),
      )
      return { attempted: 0, sent: 0, deleted: 0, failed: 0, skippedReason: 'list_failed' }
    }

    const rows = (subs ?? []) as Array<{
      id: string
      endpoint: string
      keys_p256dh: string
      keys_auth: string
    }>

    if (rows.length === 0) {
      return { attempted: 0, sent: 0, deleted: 0, failed: 0, skippedReason: 'no_subscriptions' }
    }

    const role = await getAssociationRoleForUserId(userId)
    const urlPath =
      data?.urlPath ??
      getNotificationHref({ type, data: null }, role)

    const payload = buildPushPayload({
      title,
      body: body.length > 120 ? `${body.slice(0, 117)}...` : body,
      icon: data?.icon,
      url: urlPath,
      notificationId: data?.notificationId ?? '',
      tag: data?.notificationId ?? `caiet-${type}`,
      actions: pushActionsDinDate(data?.notificationData ?? null),
    })

    const settled = await Promise.all(
      rows.map(async (row) => {
        const subscription = {
          endpoint: row.endpoint,
          keys: {
            p256dh: row.keys_p256dh,
            auth: row.keys_auth,
          },
        }

        try {
          await webpush.sendNotification(subscription, payload, {
            TTL: 3600,
            urgency: 'high',
          })
          return { sent: 1, deleted: 0, failed: 0 }
        } catch (e: unknown) {
          const status = (e as { statusCode?: number })?.statusCode
          if (status === 410 || status === 404) {
            const { error: delErr } = await admin.from('push_subscriptions').delete().eq('id', row.id)
            if (delErr) {
              console.error(
                '[push] delete stale subscription failed',
                sanitizeForLog({
                  subscriptionId: row.id,
                  error: toSafeErrorContext(delErr),
                }),
              )
            }
            return { sent: 0, deleted: 1, failed: 1 }
          } else if (status === 401) {
            console.error(
              '[push] send unauthorized',
              sanitizeForLog({
                subscriptionId: row.id,
                status,
                error: toSafeErrorContext(e),
              }),
            )
            return { sent: 0, deleted: 0, failed: 1 }
          } else {
            console.warn(
              '[push] send failed',
              sanitizeForLog({
                subscriptionId: row.id,
                status,
                error: toSafeErrorContext(e),
              }),
            )
            return { sent: 0, deleted: 0, failed: 1 }
          }
        }
      }),
    )
    const summary: PushSendResult = {
      attempted: rows.length,
      sent: 0,
      deleted: 0,
      failed: 0,
      skippedReason: null,
    }
    for (const item of settled) {
      summary.sent += item.sent
      summary.deleted += item.deleted
      summary.failed += item.failed
    }
    console.info('[push] send summary', sanitizeForLog({ userId, ...summary }))
    return summary
  } catch (e) {
    console.warn(
      '[push] sendPushToUser failed',
      sanitizeForLog({
        userId,
        error: toSafeErrorContext(e),
      }),
    )
    return { attempted: 0, sent: 0, deleted: 0, failed: 0, skippedReason: 'list_failed' }
  }
}

export async function sendPushToAssociationAdmins(
  title: string,
  body: string,
  data?: { notificationId?: string; type?: string },
): Promise<void> {
  if (!asociatiaActiva()) return // Asociația pe pauză (promptul 47).
  if (!ensureVapidConfigured()) return

  try {
    const admin = getSupabaseAdmin() as AnyAdmin
    const { data: members, error } = await admin
      .from('association_members')
      .select('user_id')
      .in('role', ['admin', 'moderator'])

    if (error) {
      console.error(
        '[push] association admins lookup failed',
        sanitizeForLog({
          error: toSafeErrorContext(error),
        }),
      )
      return
    }

    const rows = (members ?? []) as { user_id: string }[]
    const ids = [...new Set(rows.map((m) => m.user_id).filter((id): id is string => id.length > 0))]
    await Promise.all(ids.map((uid) => sendPushToUser(uid, title, body, data)))
  } catch (e) {
    console.warn(
      '[push] sendPushToAssociationAdmins failed',
      sanitizeForLog({
        error: toSafeErrorContext(e),
      }),
    )
  }
}

/**
 * După crearea înregistrării `notifications` — best-effort, nu aruncă.
 * Pornește trimiterea fără s-o aștepte; promisiunea întoarsă se poate aștepta (cronuri).
 */
export function fireWebPushForNotification(input: {
  userId: string
  notificationId: string | null
  type: string
  title: string
  body?: string | null
  /** URL path relativ (ex. `/comenzi`) — deja calculat la insert. */
  urlPath?: string
  icon?: string
  notificationData?: Record<string, unknown> | null
}): Promise<void> {
  const { userId, notificationId, type, title, body, urlPath, icon, notificationData } = input
  if (!notificationId) return Promise.resolve()
  if (!shouldSendWebPushForType(type, notificationData ?? null)) return Promise.resolve()

  return sendPushToUser(userId, title, body?.trim() || ' ', {
    notificationId,
    type,
    urlPath,
    icon,
    notificationData,
  }).then(
    () => undefined,
    () => undefined,
  )
}
