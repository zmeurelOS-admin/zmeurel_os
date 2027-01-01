'use client'

/**
 * Conținutul foii unei comenzi (promptul 35, §5): starea, acțiunile și JSX-ul, mutate neschimbate din `ComandaSheet`.
 * Îl folosesc foaia de pe telefon (`ComandaSheet`) și fișa din dreapta pe desktop (`ComandaFisa`).
 */

import { useRef, useState } from 'react'
import Link from '@/components/app/LinkLaCerere'
import {
  CalendarDays,
  Check,
  Flag,
  MessageCircle,
  Pencil,
  Phone,
  RotateCcw,
  Trash2,
  Truck,
  UserPlus,
  XCircle,
} from 'lucide-react'

import {
  BigInput,
  Button,
  CalendarPanel,
  Notice,
  PanouIncasare,
  Segments,
  StatusPill,
  SummaryList,
  SummaryRow,
  buttonVariants,
  kitTextAdaptiv as kitText,
  parseDecimal,
  type ActiuneFisa,
} from '@/components/kit'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { actiuniComanda, asezareDesktop, type CheieActiuneComanda } from '@/lib/comenzi/actiuni-fisa'
import { poateIncasa, poateRedeschide } from '@/lib/vanzari/incasari'
import { parseStocInsuficient } from '@/lib/comenzi/day-view'
import {
  comandaDayLabel,
  comandaDinMagazin,
  comandaKindLabel,
  comandaNota,
  comandaPlata,
  comandaStatus,
  phoneForLinks,
} from '@/lib/comenzi/display'
import {
  canSendOrderMessage,
  deliveryAnnouncementMessage,
  orderConfirmationMessage,
  whatsappMessageUrl,
} from '@/lib/comenzi/whatsapp-messages'
import { formatKg, formatLei, formatLeiKg, formatNumber, round2, weekdayDateRo } from '@/lib/format-ro'
import type { Comanda, ComandaPaymentStatus } from '@/lib/supabase/queries/comenzi'
import { toast } from '@/lib/ui/toast'
import { adaugaPlataVanzare } from '@/lib/supabase/queries/vanzari'
import { poateScrieClienti } from '@/lib/clienti/drept-scriere'
import { generateClientId } from '@/lib/offline/generateClientId'
import { comandaAreBaniNotati, comandaRestDeIncasat } from '@/lib/comenzi/display'
import { downloadVCard } from '@/lib/utils/downloadVCard'
import { hapticError, hapticSuccess } from '@/lib/utils/haptic'
import { esteFelFaraBani } from '@/lib/vanzari/fara-pret'
import { cn } from '@/lib/utils'
import { textEroare } from '@/lib/ui/text-eroare'

import { usePlataIncasata } from '@/components/registru/usePlataIncasata'
import { useComandaActions } from './useComandaActions'

export type SheetView = 'detalii' | 'muta' | 'livreaza' | 'sterge' | 'redeschide' | 'anuleaza' | 'incaseaza'

export interface ComandaFisaOptions {
  /** Foaia e deschisă (pe desktop: mereu). La fiecare deschidere sau altă comandă se pornește de la detalii. */
  activ: boolean
  /** După o acțiune care se încheie (livrare, mutare, ștergere): foaia se închide. */
  onClose: () => void
  /** Fișa de desktop: după o acțiune se întoarce la detalii în loc să se închidă. */
  inPanou?: boolean
  comanda: Comanda | null
  clientName: string
  /** Telefonul din fișa clientului, folosit când comanda nu are unul scris. */
  clientTelefon?: string | null
  todayIso: string
  canWrite: boolean
  canDelete: boolean
  /** Există coloana `prioritara` (altfel comutatorul nu apare). */
  hasPrioritara: boolean
  /** Pagina închide foaia, apoi deschide formularul (două ferestre suprapuse nu se deschid). */
  onEdit: (comanda: Comanda) => void
}

export const VIEW_TITLE: Record<Exclude<SheetView, 'detalii'>, string> = {
  muta: 'Pe ce zi o muți?',
  livreaza: 'Confirmi livrarea?',
  sterge: 'Ștergi comanda?',
  redeschide: 'Redeschizi comanda?',
  anuleaza: 'Anulezi comanda?',
  incaseaza: 'Încasează',
}

/** „Mâine · vin., 20 nov.”; pentru o zi fără nume relativ, data o singură dată. */
function livrareLabel(relative: string, date: string): string {
  return relative === date ? date : `${relative} · ${date}`
}

function errorText(cause: unknown, fallback: string): string {
  return textEroare(cause, fallback)
}

export function useComandaFisa({
  activ,
  onClose,
  inPanou = false,
  comanda,
  clientName,
  clientTelefon = null,
  todayIso,
  canWrite,
  canDelete,
  hasPrioritara,
  onEdit,
}: ComandaFisaOptions) {
  const actions = useComandaActions()
  const { farmName, memberRole, memberAccess } = useDashboardAuth()
  const [view, setView] = useState<SheetView>('detalii')
  // Cheia plății din panoul „Încasează” (promptul 37, §5): aceeași cât e deschis panoul, și la reîncercare.
  const plataIdRef = useRef<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [deliveredKg, setDeliveredKg] = useState('')
  const [payment, setPayment] = useState<ComandaPaymentStatus>('platit')
  // Metoda și documentul, pentru registru (promptul 43).
  const plataNota = usePlataIncasata(activ && comanda ? comanda.id : null)

  // La fiecare deschidere (sau altă comandă) foaia pornește de la detalii.
  const sessionKey = activ && comanda ? comanda.id : null
  const [seenKey, setSeenKey] = useState<string | null>(null)
  if (seenKey !== sessionKey) {
    setSeenKey(sessionKey)
    setView('detalii')
    setBusy(null)
    setError(null)
    setDeliveredKg(comanda ? formatNumber(comanda.cantitate_kg) : '')
    setPayment('platit')
  }

  if (!comanda) return null

  const status = comandaStatus(comanda, todayIso)
  const plata = comandaPlata(comanda)
  const kind = comandaKindLabel(comanda)
  const nota = comandaNota(comanda)
  // Telefonul de pe comandă, altfel cel din fișa clientului.
  const telefon = comanda.telefon?.trim() || clientTelefon?.trim() || ''
  const phone = phoneForLinks(telefon)
  const isOpen = comanda.status !== 'livrata' && comanda.status !== 'anulata'
  const inLivrare = comanda.status === 'in_livrare'
  const day = comanda.data_livrare?.slice(0, 10) || null
  const zeroPrice = esteFelFaraBani(comanda.order_kind)
  // Mesajele de dinainte: „am primit comanda” pentru una deschisă, „va fi livrată la adresa…” pentru una în livrare.
  const announceUrl =
    isOpen && canSendOrderMessage(comanda)
      ? whatsappMessageUrl(
          telefon,
          inLivrare ? deliveryAnnouncementMessage(comanda, clientName, farmName) : orderConfirmationMessage(comanda, clientName, farmName),
        )
      : null

  // Ce acțiuni are fișa: o singură sursă pentru foaia de telefon și capul fișei de pe desktop (promptul 36, §A1).
  const chei = actiuniComanda({
    status: comanda.status,
    canWrite,
    canDelete,
    hasPrioritara,
    areZi: Boolean(day),
    incasata: plata ? plata.incasata : null,
    areClientId: Boolean(comanda.client_id),
    areNume: Boolean(clientName),
    areTelefonComanda: Boolean(comanda.telefon?.trim()),
    areTelefon: Boolean(telefon),
    areMesaj: Boolean(announceUrl),
    poateIncasa: poateIncasa(canWrite, memberRole),
    poateRedeschide: poateRedeschide({ canWrite, memberRole, areBaniNotati: comandaAreBaniNotati(comanda) }),
    poateScrieClienti: poateScrieClienti(memberRole, memberAccess),
  })
  const are = (cheie: CheieActiuneComanda) => chei.includes(cheie)

  // În foaie, „închide” închide foaia; în fișa de desktop, fișa rămâne și se întoarce la detalii.
  const close = () => {
    if (inPanou) setView('detalii')
    onClose()
  }

  const run = async (key: string, work: () => Promise<void>) => {
    if (busy) return
    setBusy(key)
    setError(null)
    try {
      await work()
      hapticSuccess()
    } catch (cause) {
      hapticError()
      const stock = parseStocInsuficient(cause)
      setError(
        stock
          ? `Nu ajunge stocul: lipsesc ${formatKg(Math.max(0, round2(stock.necesarKg - stock.disponibilKg)))}. Notează recoltarea de azi sau mută comanda.`
          : errorText(cause, 'Nu s-a putut face. Verifică internetul și încearcă din nou.'),
      )
      setView('detalii')
    } finally {
      setBusy(null)
    }
  }

  const putInDelivery = () =>
    run('livrare', async () => {
      await actions.update(comanda.id, { status: 'in_livrare' })
      toast.success(`${clientName}: în Livrări`)
      close()
    })

  const takeOutOfDelivery = () =>
    run('scoate', async () => {
      await actions.update(comanda.id, { status: day ? 'programata' : 'noua' })
      toast.success('Scoasă din livrare')
      close()
    })

  const moveTo = (iso: string | null) =>
    run('muta', async () => {
      await actions.update(comanda.id, {
        data_livrare: iso,
        // O comandă fără dată nu poate fi prioritară.
        ...(iso === null && comanda.prioritara && hasPrioritara ? { prioritara: false } : {}),
      })
      toast.success(iso ? `Mutată pe ${weekdayDateRo(iso)}` : 'Mutată la „Fără dată”')
      close()
    })

  const togglePrioritara = () =>
    run('prioritara', async () => {
      await actions.update(comanda.id, { prioritara: !comanda.prioritara })
    })

  const parsedDeliveredKg = parseDecimal(deliveredKg)
  const deliveredValid =
    parsedDeliveredKg !== null && parsedDeliveredKg > 0 && parsedDeliveredKg <= round2(comanda.cantitate_kg)

  const confirmDeliver = () => {
    if (!deliveredValid || parsedDeliveredKg === null) return
    void run('livreaza', async () => {
      const result = await actions.deliver({
        comandaId: comanda.id,
        cantitateLivrataKg: parsedDeliveredKg,
        statusPlata: zeroPrice ? 'platit' : payment,
        metoda: !zeroPrice && payment === 'platit' ? plataNota.metoda : null,
      })
      if (!zeroPrice && payment === 'platit') await plataNota.dupaIncasare({ sursa: 'vanzare', sursaId: result.vanzare.id, data: result.vanzare.data_incasare ?? todayIso })
      toast.success(
        result.remainingOrder
          ? `Livrat ${formatKg(parsedDeliveredKg)}. Au rămas ${formatKg(result.remainingOrder.cantitate_kg)} într-o comandă nouă.`
          : 'Livrată. Vânzarea a fost creată.',
      )
      close()
    })
  }

  const confirmCancel = () =>
    run('anuleaza', async () => {
      await actions.update(comanda.id, { status: 'anulata' })
      toast.success('Comandă anulată')
      close()
    })

  const confirmReopen = () =>
    run('redeschide', async () => {
      await actions.reopen(comanda.id)
      toast.success('Comandă redeschisă')
      close()
    })

  const confirmDelete = () =>
    run('sterge', async () => {
      await actions.remove(comanda.id)
      toast.success('Comandă ștearsă')
      close()
    })

  const markPaid = () =>
    run('incasat', async () => {
      const vanzare = await actions.markPaid(comanda.id, plataNota.metoda)
      await plataNota.dupaIncasare({ sursa: 'vanzare', sursaId: vanzare.id, data: vanzare.data_incasare ?? todayIso })
      toast.success('Marcată ca încasată')
    })

  // „Încasează” pe desktop (promptul 37, §5): tot restul azi = `mark_comanda_incasata` (ca până acum); o parte sau
  // altă zi = o plată pe vânzarea comenzii (`adauga_plata_vanzare`), cu cheia plății păstrată la reîncercare.
  const restIncasare = comandaRestDeIncasat(comanda)
  const totalVanzare = comanda.linked_vanzare && comanda.linked_vanzare.cantitate_kg != null && comanda.linked_vanzare.pret_lei_kg != null
    ? round2(Number(comanda.linked_vanzare.cantitate_kg) * Number(comanda.linked_vanzare.pret_lei_kg))
    : Number(comanda.total) || 0
  const deschideIncasare = () => {
    plataIdRef.current = generateClientId()
    setError(null)
    setView('incaseaza')
  }
  const incaseaza = (plata: { sumaLei: number; dataIso: string; completeaza: boolean }) =>
    run('incasat', async () => {
      if (plata.completeaza && plata.dataIso === todayIso) {
        const vanzare = await actions.markPaid(comanda.id, plataNota.metoda)
        await plataNota.dupaIncasare({ sursa: 'vanzare', sursaId: vanzare.id, data: vanzare.data_incasare ?? todayIso })
      } else {
        if (!comanda.linked_vanzare_id) throw new Error('Comanda nu are vânzarea legată; reîncarcă pagina.')
        if (!plataIdRef.current) plataIdRef.current = generateClientId()
        try {
          await adaugaPlataVanzare({ vanzareId: comanda.linked_vanzare_id, sumaLei: plata.sumaLei, dataIso: plata.dataIso, plataId: plataIdRef.current, metoda: plataNota.metoda })
          await plataNota.dupaIncasare({ sursa: 'vanzare', sursaId: comanda.linked_vanzare_id, data: plata.dataIso })
        } finally {
          actions.refresh()
        }
      }
      plataIdRef.current = null
      toast.success(plata.completeaza ? 'Încasată toată' : `Încasat ${formatLei(plata.sumaLei)} · rest ${formatLei(round2(restIncasare - plata.sumaLei))}`)
      setView('detalii')
    })

  const saveClient = () =>
    run('client', async () => {
      await actions.saveClientForComanda(comanda.id, {
        nume_client: clientName,
        telefon: comanda.telefon,
        adresa: comanda.locatie_livrare,
      })
      toast.success('Client salvat')
    })

  const backToDetails = (
    <Button type="button" variant="neutral" size="touch-lg" className="w-full" onClick={() => setView('detalii')}>
      Înapoi
    </Button>
  )

  let content: React.ReactNode
  if (view === 'muta') {
    content = (
      <div className="space-y-4">
        <CalendarPanel value={day} onChange={(iso) => void moveTo(iso)} min={todayIso} />
        <Button
          type="button"
          variant="neutral"
          size="touch-lg"
          className="w-full"
          loading={busy === 'muta'}
          onClick={() => void moveTo(null)}
        >
          Fără dată
        </Button>
        {backToDetails}
      </div>
    )
  } else if (view === 'livreaza') {
    content = (
      <div className="space-y-4">
        <BigInput
          label="Cât ai livrat (kg)"
          value={deliveredKg}
          onChange={(event) => setDeliveredKg(event.target.value)}
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          unit="kg"
          error={
            deliveredKg.trim() !== '' && !deliveredValid
              ? `Scrie o cantitate între 0 și ${formatKg(comanda.cantitate_kg)}.`
              : undefined
          }
          hint={`Comanda are ${formatKg(comanda.cantitate_kg)}. Dacă livrezi mai puțin, restul rămâne într-o comandă nouă.`}
        />
        {zeroPrice ? null : (
          <Segments<ComandaPaymentStatus>
            aria-label="Plata"
            value={payment}
            onValueChange={setPayment}
            options={[
              { value: 'platit', label: 'Încasat' },
              { value: 'neplatit', label: 'Neîncasat' },
            ]}
          />
        )}
        {!zeroPrice && payment === 'platit' ? plataNota.campuri : null}
        <Button
          type="button"
          variant="primary"
          size="touch-lg"
          className="w-full"
          disabled={!deliveredValid}
          loading={busy === 'livreaza'}
          onClick={confirmDeliver}
        >
          <Check aria-hidden />
          Da, livrat
        </Button>
        {backToDetails}
      </div>
    )
  } else if (view === 'sterge' || view === 'redeschide' || view === 'anuleaza') {
    const confirm =
      view === 'sterge'
        ? {
            text: `Comanda pentru ${clientName} (${formatKg(comanda.cantitate_kg)}) se șterge de tot.`,
            label: 'Șterge comanda',
            onClick: confirmDelete,
          }
        : view === 'redeschide'
          ? {
              text: 'Redeschiderea anulează vânzarea legată de această comandă și pune kilogramele înapoi în stoc.',
              label: 'Redeschide',
              onClick: confirmReopen,
            }
          : {
              text: `Comanda pentru ${clientName} rămâne în listă, la „Anulate”, și nu mai apare pe zile.`,
              label: 'Anulează comanda',
              onClick: confirmCancel,
            }
    content = (
      <div className="space-y-4">
        <p className={cn('text-fg', kitText.base)}>{confirm.text}</p>
        <Button
          type="button"
          variant="danger"
          size="touch-lg"
          className="w-full"
          loading={busy === view}
          onClick={() => void confirm.onClick()}
        >
          {confirm.label}
        </Button>
        {backToDetails}
      </div>
    )
  }

  if (view === 'incaseaza') {
    content = (
      <PanouIncasare
        total={totalVanzare}
        primit={round2(Math.max(0, totalVanzare - restIncasare))}
        rest={restIncasare}
        aziIso={todayIso}
        eroare={error}
        ocupat={busy === 'incasat'}
        extra={plataNota.campuri}
        onRenunta={() => setView('detalii')}
        onIncaseaza={async (plata) => {
          await incaseaza(plata)
        }}
      />
    )
  }

  // Detaliile, pe bucăți: foaia le pune una sub alta (ca înainte), fișa de desktop le așază pe coloane.
  const info = (
    <>
        {error ? (
          <Notice tone="danger" title="Nu s-a putut face">
            {error}
          </Notice>
        ) : null}

        <div className="flex flex-wrap gap-1.5">
          {comanda.prioritara ? (
            <StatusPill tone="warning" icon={<Flag aria-hidden />}>
              Prioritară
            </StatusPill>
          ) : null}
          <StatusPill tone={status.tone}>{status.label}</StatusPill>
          {plata ? <StatusPill tone={plata.tone}>{plata.label}</StatusPill> : null}
          {kind ? <StatusPill tone="info">{kind}</StatusPill> : null}
          {comandaDinMagazin(comanda) ? <StatusPill tone="info">Din magazin</StatusPill> : null}
        </div>

        <SummaryList>
          <SummaryRow
            label="Cantitate"
            value={formatKg(comanda.cantitate_kg)}
            amount={zeroPrice ? undefined : formatLei(comanda.total)}
          />
          {zeroPrice ? null : <SummaryRow label="Preț" value={formatLeiKg(comanda.pret_per_kg)} />}
          <SummaryRow
            label="Livrare"
            value={day ? livrareLabel(comandaDayLabel(comanda, todayIso), weekdayDateRo(day)) : 'Fără dată'}
          />
          {telefon ? <SummaryRow label="Telefon" value={telefon} /> : null}
        </SummaryList>

        {/* Adresa și nota se citesc întregi, pe câte rânduri au nevoie. */}
        <dl className="space-y-3 px-1">
          <div>
            <dt className={cn('font-medium text-fg-muted', kitText.secondary)}>Adresă</dt>
            <dd className={cn('break-words font-semibold text-fg', kitText.base)}>
              {comanda.locatie_livrare?.trim() || 'Fără adresă'}
            </dd>
          </div>
          {nota ? (
            <div>
              <dt className={cn('font-medium text-fg-muted', kitText.secondary)}>Notă</dt>
              <dd className={cn('whitespace-pre-line break-words font-semibold text-fg', kitText.base)}>{nota}</dd>
            </div>
          ) : null}
        </dl>

    </>
  )
  const legaturiTelefon = (
    <>
        {phone ? (
          <div className="grid grid-cols-2 gap-2.5">
            <a href={`tel:${phone.tel}`} className={buttonVariants({ variant: 'neutral', size: 'touch' })}>
              <Phone aria-hidden />
              Sună
            </a>
            <a
              href={`https://wa.me/${phone.wa}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: 'neutral', size: 'touch' })}
            >
              <MessageCircle aria-hidden />
              WhatsApp
            </a>
          </div>
        ) : null}

    </>
  )
  const butoane = (
    <>
        {canWrite ? (
          <div className="flex flex-col gap-2.5">
            {are('pune_in_livrare') ? (
              <Button
                type="button"
                variant="primary"
                size="touch-lg"
                className="w-full"
                loading={busy === 'livrare'}
                onClick={() => void putInDelivery()}
              >
                <Truck aria-hidden />
                Pune în livrare
              </Button>
            ) : null}
            {are('vezi_livrari') ? (
              <Link href="/livrari" className={cn(buttonVariants({ variant: 'primary', size: 'touch-lg' }), 'w-full')}>
                <Truck aria-hidden />
                Vezi în Livrări
              </Link>
            ) : null}
            {are('incaseaza') ? plataNota.campuri : null}
            {are('incaseaza') ? (
              <Button
                type="button"
                variant="primary"
                size="touch-lg"
                className="w-full"
                loading={busy === 'incasat'}
                onClick={() => void markPaid()}
              >
                <Check aria-hidden />
                Marchează încasat
              </Button>
            ) : null}

            {are('editeaza') ? (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button type="button" variant="neutral" size="touch" onClick={() => onEdit(comanda)}>
                    <Pencil aria-hidden />
                    Editează
                  </Button>
                  <Button type="button" variant="neutral" size="touch" onClick={() => setView('muta')}>
                    <CalendarDays aria-hidden />
                    Mută
                  </Button>
                </div>
                <Button type="button" variant="neutral" size="touch" className="w-full" onClick={() => setView('livreaza')}>
                  <Check aria-hidden />
                  Am livrat-o deja
                </Button>
                {are('prioritara') ? (
                  <Button
                    type="button"
                    variant="neutral"
                    size="touch"
                    className="w-full"
                    loading={busy === 'prioritara'}
                    onClick={() => void togglePrioritara()}
                  >
                    <Flag aria-hidden />
                    {comanda.prioritara ? 'Scoate „Prioritară”' : 'Marchează prioritară'}
                  </Button>
                ) : null}
                {are('scoate_din_livrare') ? (
                  <Button
                    type="button"
                    variant="neutral"
                    size="touch"
                    className="w-full"
                    loading={busy === 'scoate'}
                    onClick={() => void takeOutOfDelivery()}
                  >
                    <RotateCcw aria-hidden />
                    Scoate din livrare
                  </Button>
                ) : null}
                <Button type="button" variant="quiet" size="touch" className="w-full" onClick={() => setView('anuleaza')}>
                  <XCircle aria-hidden />
                  Anulează comanda
                </Button>
              </>
            ) : null}

            {are('redeschide') ? (
              <Button type="button" variant="neutral" size="touch" className="w-full" onClick={() => setView('redeschide')}>
                <RotateCcw aria-hidden />
                Redeschide comanda
              </Button>
            ) : null}

            {are('salveaza_client') ? (
              <Button
                type="button"
                variant="neutral"
                size="touch"
                className="w-full"
                loading={busy === 'client'}
                onClick={() => void saveClient()}
              >
                <UserPlus aria-hidden />
                Salvează în Clienți
              </Button>
            ) : null}
            {are('whatsapp') && announceUrl ? (
              <a
                href={announceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ variant: 'quiet', size: 'touch' }), 'w-full')}
              >
                <MessageCircle aria-hidden />
                {inLivrare ? 'Anunță livrarea pe WhatsApp' : 'Confirmă comanda pe WhatsApp'}
              </a>
            ) : null}
            {are('contact') ? (
              <Button
                type="button"
                variant="quiet"
                size="touch"
                className="w-full"
                onClick={() => downloadVCard(clientName, telefon)}
              >
                Salvează contactul în telefon
              </Button>
            ) : null}

            {are('sterge') ? (
              <Button
                type="button"
                variant="quiet"
                size="touch"
                className="w-full text-danger-text"
                onClick={() => setView('sterge')}
              >
                <Trash2 aria-hidden />
                Șterge
              </Button>
            ) : null}
          </div>
        ) : null}
    </>
  )
  // Capul fișei de pe desktop: aceleași acțiuni, aceleași handler-e; rând compact + meniul „⋯”.
  const actiune: Record<CheieActiuneComanda, ActiuneFisa> = {
    pune_in_livrare: { cheie: 'pune_in_livrare', eticheta: 'Pune în livrare', icon: <Truck aria-hidden />, loading: busy === 'livrare', onClick: () => void putInDelivery() },
    vezi_livrari: { cheie: 'vezi_livrari', eticheta: 'Vezi în Livrări', icon: <Truck aria-hidden />, href: '/livrari' },
    // Pe desktop (promptul 37, §5): „Încasează” deschide panoul (tot restul sau o parte, cu data).
    incaseaza: { cheie: 'incaseaza', eticheta: 'Încasează', icon: <Check aria-hidden />, loading: busy === 'incasat', onClick: deschideIncasare },
    editeaza: { cheie: 'editeaza', eticheta: 'Editează', icon: <Pencil aria-hidden />, onClick: () => onEdit(comanda) },
    muta: { cheie: 'muta', eticheta: 'Mută', icon: <CalendarDays aria-hidden />, onClick: () => setView('muta') },
    am_livrat: { cheie: 'am_livrat', eticheta: 'Am livrat-o deja', icon: <Check aria-hidden />, onClick: () => setView('livreaza') },
    prioritara: {
      cheie: 'prioritara',
      eticheta: comanda.prioritara ? 'Scoate „Prioritară”' : 'Marchează prioritară',
      icon: <Flag aria-hidden />,
      loading: busy === 'prioritara',
      onClick: () => void togglePrioritara(),
    },
    scoate_din_livrare: { cheie: 'scoate_din_livrare', eticheta: 'Scoate din livrare', icon: <RotateCcw aria-hidden />, loading: busy === 'scoate', onClick: () => void takeOutOfDelivery() },
    anuleaza: { cheie: 'anuleaza', eticheta: 'Anulează comanda', icon: <XCircle aria-hidden />, pericol: true, onClick: () => setView('anuleaza') },
    redeschide: { cheie: 'redeschide', eticheta: 'Redeschide comanda', icon: <RotateCcw aria-hidden />, onClick: () => setView('redeschide') },
    salveaza_client: { cheie: 'salveaza_client', eticheta: 'Salvează în Clienți', icon: <UserPlus aria-hidden />, loading: busy === 'client', onClick: () => void saveClient() },
    whatsapp: { cheie: 'whatsapp', eticheta: 'WhatsApp', icon: <MessageCircle aria-hidden />, href: announceUrl ?? undefined, extern: true },
    contact: { cheie: 'contact', eticheta: 'Salvează contactul în telefon', onClick: () => downloadVCard(clientName, telefon) },
    sterge: { cheie: 'sterge', eticheta: 'Șterge', icon: <Trash2 aria-hidden />, pericol: true, onClick: () => setView('sterge') },
  }
  const asezare = asezareDesktop(chei, comanda.status)
  const actiuniDesktop = {
    principala: asezare.principala
      ? asezare.principala === 'am_livrat'
        ? { ...actiune.am_livrat, eticheta: 'Marchează livrată' }
        : actiune[asezare.principala]
      : null,
    // Fără mesaj pregătit, „WhatsApp” deschide conversația cu clientul (ca butonul de lângă „Sună” din foaie).
    rand: [
      ...asezare.rand.map((cheie) => actiune[cheie]),
      ...(!chei.includes('whatsapp') && canWrite && phone
        ? [{ cheie: 'whatsapp-chat', eticheta: 'WhatsApp', icon: <MessageCircle aria-hidden />, href: `https://wa.me/${phone.wa}`, extern: true }]
        : []),
    ],
    meniu: asezare.meniu.map((cheie) => actiune[cheie]),
  }

  if (view === 'detalii') {
    content = (
      <div className="space-y-4">
        {info}
        {legaturiTelefon}
        {butoane}
      </div>
    )
  }

  return {
    comanda,
    view,
    title: view === 'detalii' ? clientName : VIEW_TITLE[view],
    description: view === 'detalii' ? undefined : `${clientName} · ${formatKg(comanda.cantitate_kg)}`,
    content,
    info,
    legaturiTelefon,
    butoane,
    actiuniDesktop,
    error,
    status,
    plata,
    telefon,
  }
}
