'use client'

import { Bell } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { useQuery, useQueryClient } from '@tanstack/react-query'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { adaptiv, BottomSheet, kitFocus } from '@/components/kit'
import { NotificationPanel } from '@/components/notifications/NotificationPanel'
import { asculteazaNotificari, type NotificationRow } from '@/lib/notifications/canal'
import { unreadNotificationsQueryKey } from '@/lib/notifications/useUnreadCount'
import { cn } from '@/lib/utils'

/** Lista din clopoțel: una singură pentru amândouă clopoțelele montate (antet și bara laterală). */
const cheieLista = ['notifications', 'lista'] as const
type Lista = { notifications: NotificationRow[]; unreadCount: number }
const LISTA_GOALA: Lista = { notifications: [], unreadCount: 0 }

async function citesteLista(): Promise<Lista> {
  const r = await fetch('/api/notifications?limit=20&offset=0', { credentials: 'include' })
  const j = (await r.json()) as { ok?: boolean; notifications?: NotificationRow[]; unreadCount?: number }
  if (!j.ok || !j.notifications) throw new Error('Nu am putut citi notificările.')
  return { notifications: j.notifications, unreadCount: typeof j.unreadCount === 'number' ? j.unreadCount : 0 }
}

const MD = '(min-width: 768px)'
function urmaresteMd(laSchimbare: () => void) {
  const mq = window.matchMedia(MD)
  mq.addEventListener('change', laSchimbare)
  return () => mq.removeEventListener('change', laSchimbare)
}

async function patchNotifications(body: { notificationId: string } | { markAll: true }) {
  const res = await fetch('/api/notifications', {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(typeof window !== 'undefined' ? { Origin: window.location.origin } : {}),
    },
    body: JSON.stringify(body),
  })
  const j = (await res.json()) as { ok?: boolean; unreadCount?: number }
  return j
}

/**
 * Clopoțelul din antet (promptul 33, pe kit). Pe telefon deschide o foaie de jos (`BottomSheet`, titlul „Notificări” o
 * singură dată, în antetul foii); pe desktop, o fereastră mică sub clopoțel. Corpul e `NotificationPanel`.
 */
/**
 * `deschidere`: încotro se deschide fereastra pe desktop. Implicit spre stânga (clopoțelul din antet, la dreapta);
 * în bara laterală (promptul 34, §10), spre dreapta.
 */
export function NotificationBell({ deschidere = 'stanga' }: { deschidere?: 'stanga' | 'dreapta' } = {}) {
  const { userId } = useDashboardAuth()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const isMd = useSyncExternalStore(urmaresteMd, () => window.matchMedia(MD).matches, () => true)
  const panelRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)

  const listaQuery = useQuery({
    queryKey: cheieLista,
    queryFn: citesteLista,
    enabled: Boolean(userId),
    refetchOnMount: 'always',
    retry: false,
  })
  const { notifications, unreadCount } = listaQuery.data ?? LISTA_GOALA
  const loading = listaQuery.isFetching
  const schimba = (cum: (lista: Lista) => Lista) =>
    queryClient.setQueryData<Lista>(cheieLista, (lista) => cum(lista ?? LISTA_GOALA))

  useEffect(() => {
    if (!userId) return
    return asculteazaNotificari(userId, {
      laNoua: (row) => {
        // Ascultă amândouă clopoțelele: rândul deja pus nu se mai numără o dată.
        queryClient.setQueryData<Lista>(cheieLista, (lista = LISTA_GOALA) =>
          lista.notifications.some((p) => p.id === row.id)
            ? lista
            : { notifications: [row, ...lista.notifications].slice(0, 20), unreadCount: lista.unreadCount + 1 },
        )
      },
    })
  }, [userId, queryClient])

  useEffect(() => {
    if (!open || !isMd) return
    const onDown = (e: MouseEvent) => {
      if (panelRef.current?.contains(e.target as Node)) return
      if (btnRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, isMd])

  // Numărul de necitite e și în bara de jos / Mai mult (`useUnreadCount`): îl ținem la fel.
  const syncUnread = (count: number | undefined) => {
    if (typeof count !== 'number') return
    schimba((lista) => ({ ...lista, unreadCount: count }))
    queryClient.setQueryData(unreadNotificationsQueryKey, count)
  }

  const markRead = async (id: string) => {
    const j = await patchNotifications({ notificationId: id })
    syncUnread(j.unreadCount)
    schimba((lista) => ({ ...lista, notifications: lista.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }))
  }

  const markAll = async () => {
    const j = await patchNotifications({ markAll: true })
    syncUnread(j.unreadCount ?? 0)
    schimba((lista) => ({ ...lista, notifications: lista.notifications.map((n) => ({ ...n, read: true })) }))
  }

  const toggle = () => {
    setOpen((o) => !o)
    void listaQuery.refetch()
  }

  if (!userId) return null

  return (
    <>
      <div className="relative">
        <button
          ref={btnRef}
          type="button"
          onClick={toggle}
          className={cn(
            'relative flex size-touch items-center justify-center rounded-box border transition', adaptiv.iconita,
            'border-border bg-surface-muted text-fg hover:bg-surface',
            kitFocus,
          )}
          aria-label={unreadCount > 0 ? `Notificări, ${unreadCount} necitite` : 'Notificări'}
          aria-expanded={open}
        >
          <Bell className="size-5" strokeWidth={2} aria-hidden />
          {unreadCount > 0 ? (
            <span
              aria-hidden
              className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full border border-danger-border bg-danger-bg px-1 text-[13px] font-bold leading-none text-danger-text"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          ) : null}
        </button>

        {open && isMd ? (
          <div
            ref={panelRef}
            data-fereastra="Notificări"
            className={cn(
              'absolute top-full z-popover mt-2 flex max-h-[min(560px,80vh)] w-[400px] flex-col overflow-hidden rounded-card border border-border bg-surface p-3 shadow-2',
              deschidere === 'dreapta' ? 'left-0' : 'right-0',
            )}
          >
            <NotificationPanel
              notifications={notifications}
              loading={loading}
              onMarkAllRead={markAll}
              onMarkRead={markRead}
              onClose={() => setOpen(false)}
              cuTitlu
            />
          </div>
        ) : null}
      </div>

      {!isMd ? (
        <BottomSheet open={open} onOpenChange={setOpen} title="Notificări">
          <NotificationPanel
            notifications={notifications}
            loading={loading}
            onMarkAllRead={markAll}
            onMarkRead={markRead}
            onClose={() => setOpen(false)}
            onItemNavigate={() => setOpen(false)}
          />
        </BottomSheet>
      ) : null}
    </>
  )
}
