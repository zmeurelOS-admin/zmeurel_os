'use client'

import Link from '@/components/app/LinkLaCerere'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Check, SlidersHorizontal } from 'lucide-react'

import { AppShell } from '@/components/app/AppShell'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { adaptiv, ActiuniFisa, AntetFisa, BaraUnelte, Button, CasetaFisa, CorpDesktop, FileDesktop, Notice, PastilaStare, RandLista, Segments, TitluLista, VedereListaDetaliu, kitFocus, kitTextAdaptiv as kitText } from '@/components/kit'
import { RandNotificare, type NotificareRand } from '@/components/notifications/RandNotificare'
import { IconBadge, ScreenBody, ScreenHeader } from '@/components/setari/SetariUi'
import { getNotificationHref } from '@/lib/notifications/navigation'
import { unreadNotificationsQueryKey } from '@/lib/notifications/useUnreadCount'
import { useIdDinUrl } from '@/lib/ui/useIdDinUrl'
import { useEsteDesktop } from '@/lib/ui/useEsteDesktop'
import { cn } from '@/lib/utils'
import { textEroare } from '@/lib/ui/text-eroare'

import { groupNotificationsByDay, notificationTimeLabel } from './group'

type Row = NotificareRand
type Filter = 'toate' | 'necitite'

const PAGE = 50

async function patchNotifications(body: { notificationId: string } | { markAll: true }) {
  const response = await fetch('/api/notifications', {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Origin: window.location.origin },
    body: JSON.stringify(body),
  })
  return (await response.json().catch(() => ({}))) as { ok?: boolean; unreadCount?: number }
}

export function NotificariPageClient() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { associationRole } = useDashboardAuth()
  const [filter, setFilter] = useState<Filter>('toate')
  const [items, setItems] = useState<Row[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [nextOffset, setNextOffset] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [markingAll, setMarkingAll] = useState(false)
  // Desktop (promptul 36, §A5): lista în stânga, notificarea aleasă întreagă în dreapta (`?id=`).
  const esteDesktop = useEsteDesktop()
  const [idAles, alegeId] = useIdDinUrl()

  const loadPage = useCallback(
    async (offset: number, append: boolean) => {
      const params = new URLSearchParams({
        limit: String(PAGE),
        offset: String(offset),
        unread_only: filter === 'necitite' ? 'true' : 'false',
      })
      const response = await fetch(`/api/notifications?${params}`, { credentials: 'include' })
      const json = (await response.json().catch(() => null)) as { ok?: boolean; notifications?: Row[]; unreadCount?: number } | null
      if (!response.ok || !json?.ok || !json.notifications) {
        throw new Error('Nu am putut încărca notificările. Verifică internetul și încearcă din nou.')
      }
      const batch = json.notifications
      setItems((previous) => (append ? [...previous, ...batch] : batch))
      if (typeof json.unreadCount === 'number') setUnreadCount(json.unreadCount)
      setHasMore(batch.length === PAGE)
      setNextOffset(offset + batch.length)
    },
    [filter],
  )

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    loadPage(0, false)
      .catch((cause: unknown) => {
        if (!cancelled) setError(textEroare(cause, 'Nu am putut încărca notificările.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [loadPage])

  const syncUnread = (count: number | undefined) => {
    if (typeof count === 'number') {
      setUnreadCount(count)
      queryClient.setQueryData(unreadNotificationsQueryKey, count)
    } else {
      void queryClient.invalidateQueries({ queryKey: unreadNotificationsQueryKey })
    }
  }

  const loadMore = async () => {
    if (!hasMore || loadingMore) return
    setLoadingMore(true)
    try {
      await loadPage(nextOffset, true)
    } catch (cause) {
      setError(textEroare(cause, 'Nu am putut încărca notificările.'))
    } finally {
      setLoadingMore(false)
    }
  }

  // Atingerea: marchează citit și duce unde ducea și înainte (aceeași destinație ca în clopoțel).
  const openRow = (row: Row) => {
    if (!row.read) {
      setItems((previous) => previous.map((item) => (item.id === row.id ? { ...item, read: true } : item)))
      setUnreadCount((count) => Math.max(0, count - 1))
      void patchNotifications({ notificationId: row.id }).then((json) => syncUnread(json.unreadCount))
    }
    const href = getNotificationHref(row, associationRole ?? null)
    if (href !== '/notificari') router.push(href)
  }

  // Pe desktop, alegerea unei notificări o arată în dreapta și o marchează citită; „Deschide” duce unde ducea.
  const marcheazaCitita = (row: Row) => {
    if (row.read) return
    setItems((previous) => previous.map((item) => (item.id === row.id ? { ...item, read: true } : item)))
    setUnreadCount((count) => Math.max(0, count - 1))
    void patchNotifications({ notificationId: row.id }).then((json) => syncUnread(json.unreadCount))
  }

  const markAll = async () => {
    setMarkingAll(true)
    try {
      const json = await patchNotifications({ markAll: true })
      setItems((previous) =>
        filter === 'necitite' ? [] : previous.map((item) => ({ ...item, read: true })),
      )
      setHasMore(false)
      syncUnread(json.unreadCount ?? 0)
    } finally {
      setMarkingAll(false)
    }
  }

  const sections = useMemo(() => groupNotificationsByDay(items), [items])
  const empty = !loading && !error && items.length === 0

  const settingsButton = (
    <Link
      href="/notificari/setari"
      aria-label="Ce notificări primești"
      className={cn(
        'flex size-touch items-center justify-center rounded-box border border-border-strong bg-surface text-fg active:bg-surface-muted', adaptiv.iconita,
        kitFocus,
      )}
    >
      <SlidersHorizontal className="size-[22px]" aria-hidden />
    </Link>
  )

  // Desktop (promptul 37, §3): filele în bara de unelte, lista + notificarea întreagă pe toată înălțimea.
  const corpDesktop = !esteDesktop ? null : (
    <CorpDesktop
      unelte={
        <BaraUnelte
          file={
            <FileDesktop<Filter>
              aria-label="Ce notificări arăt"
              value={filter}
              onValueChange={setFilter}
              options={[
                { value: 'toate', label: 'Toate' },
                { value: 'necitite', label: 'Necitite', count: unreadCount > 0 ? unreadCount : undefined },
              ]}
            />
          }
          dreapta={
            <>
              {hasMore ? (
                <Button type="button" variant="quiet" size="d" loading={loadingMore} onClick={() => void loadMore()}>
                  Arată mai vechi
                </Button>
              ) : null}
              {unreadCount > 0 && !loading ? (
                <Button type="button" variant="neutral" size="d" loading={markingAll} onClick={() => void markAll()}>
                  Marchează toate ca citite
                </Button>
              ) : null}
            </>
          }
        />
      }
    >
      {error ? (
        <div className="p-5">
          <Notice tone="danger" title={error} />
        </div>
      ) : loading ? (
        <div className="space-y-2 p-5" aria-busy="true" aria-label="Se încarcă notificările">
          <div className="h-14 animate-pulse rounded-box bg-surface-muted" />
          <div className="h-14 animate-pulse rounded-box bg-surface-muted" />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2.5 px-6 pt-14 text-center">
          <IconBadge tone="primary" className="size-16 rounded-card [&_svg]:size-8">
            <Check strokeWidth={2.4} />
          </IconBadge>
          <p className={cn('font-bold text-fg', kitText.card)}>Le-ai citit pe toate</p>
          <p className={cn('text-fg-muted', kitText.secondary)}>Când apare ceva nou, îl vezi aici și pe telefon.</p>
        </div>
      ) : (
        <VedereListaDetaliu<Row>
          etichetaLista="Notificările"
          elemente={items}
          cheie={(row) => row.id}
          idAles={idAles}
          onAlege={(id, { push }) => {
            alegeId(id, { push })
            const row = items.find((item) => item.id === id)
            if (row && push) marcheazaCitita(row)
          }}
          capLista={<TitluLista>{items.length} {items.length === 1 ? 'notificare' : 'notificări'}</TitluLista>}
          randeazaRand={(row) => (
            <RandLista
              nume={row.title}
              valoare={notificationTimeLabel(row.created_at)}
              detalii={row.body || '—'}
              stare={row.read ? null : <PastilaStare tone="info">nouă</PastilaStare>}
            />
          )}
          randeazaFisa={(row) => {
            const href = getNotificationHref(row, associationRole ?? null)
            return (
              <div className="space-y-3.5">
                <AntetFisa
                  titlu={row.title}
                  stare={row.read ? null : <PastilaStare tone="info">necitită</PastilaStare>}
                  context={`${groupNotificationsByDay([row])[0]?.title ?? ''} · ${notificationTimeLabel(row.created_at)}`}
                  actiuni={
                    <ActiuniFisa
                      principala={href !== '/notificari' ? { cheie: 'deschide', eticheta: 'Deschide', onClick: () => openRow(row) } : null}
                      rand={row.read ? [] : [{ cheie: 'citita', eticheta: 'Marchează citită', icon: <Check aria-hidden />, onClick: () => marcheazaCitita(row) }]}
                    />
                  }
                />
                <CasetaFisa className="max-w-2xl">
                  <p className="whitespace-pre-line break-words">{row.body || 'Fără alte detalii.'}</p>
                </CasetaFisa>
              </div>
            )
          }}
        />
      )}
    </CorpDesktop>
  )

  return (
    <AppShell
      desktop={esteDesktop ? 'plin' : undefined}
      header={
        <ScreenHeader
          title="Notificări"
          backHref="/mai-mult"
          right={settingsButton}
          desktop={{
            cifre: [{ cheie: 'necitite', valoare: unreadCount, eticheta: unreadCount === 1 ? 'necitită' : 'necitite' }],
            alte: (
              <Button asChild variant="neutral" size="d">
                <Link href="/notificari/setari">
                  <SlidersHorizontal aria-hidden />
                  Ce primești
                </Link>
              </Button>
            ),
          }}
        />
      }
    >
      {esteDesktop ? corpDesktop : (
      <ScreenBody className="space-y-2">
        <Segments<Filter>
          aria-label="Ce notificări arăt"
          value={filter}
          onValueChange={setFilter}
          panelId="lista-notificari"
          options={[
            { value: 'toate', label: 'Toate' },
            { value: 'necitite', label: 'Necitite', count: unreadCount > 0 ? unreadCount : undefined },
          ]}
        />

        <div id="lista-notificari" role="tabpanel" className="space-y-1.5 pt-1">
          {error ? <Notice tone="danger" title={error} /> : null}

          {loading ? (
            <div className="space-y-1.5" aria-busy="true" aria-label="Se încarcă notificările">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-[72px] animate-pulse rounded-box bg-surface-muted" />
              ))}
            </div>
          ) : null}

          {empty ? (
            <div className="flex flex-col items-center gap-2.5 px-6 pt-14 text-center">
              <IconBadge tone="primary" className="size-16 rounded-card [&_svg]:size-8">
                <Check strokeWidth={2.4} />
              </IconBadge>
              <p className={cn('font-bold text-fg', kitText.card)}>Le-ai citit pe toate</p>
              <p className={cn('text-fg-muted', kitText.secondary)}>Când apare ceva nou, îl vezi aici și pe telefon.</p>
            </div>
          ) : null}

          {!loading && !esteDesktop
            ? sections.map((section) => (
                <section key={section.title} className="space-y-1.5">
                  <h2 className={cn('pb-0.5 pt-2 font-bold text-fg-muted', kitText.secondary)}>{section.title}</h2>
                  {section.items.map((row) => (
                    <RandNotificare key={row.id} notificare={row} ora={notificationTimeLabel(row.created_at)} onOpen={openRow} />
                  ))}
                </section>
              ))
            : null}

          {!loading && hasMore ? (
            <Button type="button" variant="quiet" size="touch" className="w-full" loading={loadingMore} onClick={() => void loadMore()}>
              Arată mai vechi
            </Button>
          ) : null}
        </div>

        {unreadCount > 0 && !loading ? (
          <div className="sticky bottom-[calc(var(--app-nav-clearance)+12px)] bg-page pt-2 md:bottom-4">
            <Button type="button" variant="neutral" size="touch" className="w-full" loading={markingAll} onClick={() => void markAll()}>
              Marchează toate ca citite
            </Button>
          </div>
        ) : null}
      </ScreenBody>
      )}
    </AppShell>
  )
}
