'use client'

import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { MessageCircle, Phone, ShoppingBasket } from 'lucide-react'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { BigInput, Button, Notice, PanouIncasare, StatusPill, SummaryList, SummaryRow, Tile, TileGroup, buttonVariants, kitTextAdaptiv as kitText, parseDecimal, type ActiuneFisa } from '@/components/kit'
import { phoneForLinks } from '@/lib/comenzi/display'
import { capitalizeRo, formatKg, formatLei, formatLeiKg, shortDateRo, weekdayDateRo } from '@/lib/format-ro'
import { usePlataIncasata } from '@/components/registru/usePlataIncasata'
import { generateClientId } from '@/lib/offline/generateClientId'
import { queryKeys } from '@/lib/query-keys'
import { adaugaPlataVanzare, corecteazaPretVanzare, setVanzareStatusPlata } from '@/lib/supabase/queries/vanzari'
import { AvertismentPret } from '@/components/comenzi/AvertismentPret'
import { pretAcceptat, textSigur } from '@/lib/bani/pret-verificare'
import { usePraguriPret } from '@/lib/pret-standard'
import { useSchemaFeatures } from '@/lib/schema-features'
import { ETICHETA_FEL_FARA_BANI, esteFelFaraBani } from '@/lib/vanzari/fara-pret'
import { toast } from '@/lib/ui/toast'
import { aplicaPlata, poateIncasa } from '@/lib/vanzari/incasari'
import type { VanzareRow } from '@/lib/vanzari/view'
import { cn } from '@/lib/utils'
import { textEroare } from '@/lib/ui/text-eroare'

type SheetView = 'detalii' | 'parte' | 'incaseaza' | 'pret'

/** Vânzările care depind de o plată: registrul, comenzile (statusul plății) și Acasă. */
const PAYMENT_INVALIDATED = [queryKeys.vanzari, queryKeys.comenzi, queryKeys.dashboard] as const

function errorText(cause: unknown, fallback: string): string {
  return textEroare(cause, fallback)
}

/**
 * Conținutul foii unei vânzări (promptul 35, §8): starea, încasarea și plata parțială, mutate neschimbate din
 * `VanzariPageClient`. Îl folosesc foaia de pe telefon și fișa din dreapta pe desktop.
 */
export function useVanzareFisa({
  activ,
  vanzare: opened,
  todayIso,
  canWrite,
  vanzariPlataPartiala,
  onClose,
  inPanou = false,
}: {
  activ: boolean
  vanzare: VanzareRow | null
  todayIso: string | null
  canWrite: boolean
  vanzariPlataPartiala: boolean
  onClose: () => void
  /** Fișa de desktop: după o acțiune rămâne deschisă, la detalii. */
  inPanou?: boolean
}) {
  const router = useRouter()
  const queryClient = useQueryClient()
  // „Încasează” doar la proprietar (promptul 38, §H): operatorul vede plata, nu o schimbă.
  const { memberRole } = useDashboardAuth()
  const incasare = poateIncasa(canWrite, memberRole)
  const [sheetView, setSheetView] = useState<SheetView>('detalii')
  const [parteText, setParteText] = useState('')
  // Cheia plății: una pe deschiderea „Cât a dat acum”, păstrată la reîncercare (nu se adună de două ori).
  const plataIdRef = useRef<string | null>(null)
  const [busy, setBusy] = useState<'incasat' | 'neincasat' | 'parte' | 'pret' | null>(null)
  // „Pune prețul” (promptul 38-financiar, §1): doar proprietarul, după migrarea 20261212100000.
  const { pretObligatoriu } = useSchemaFeatures()
  const poatePunePret = memberRole !== 'operator' && pretObligatoriu
  const praguri = usePraguriPret()
  const [pretText, setPretText] = useState('')
  const [pretConfirmat, setPretConfirmat] = useState<number | null>(null)
  // „Ai primit banii?” (promptul 41): fără răspuns propus, fiindcă hotărăște dacă vânzarea intră la venituri.
  const [pretPrimit, setPretPrimit] = useState<'da' | 'nu' | null>(null)
  const [sheetError, setSheetError] = useState<string | null>(null)


  // La fiecare deschidere (sau altă vânzare) foaia pornește de la detalii.
  const sessionKey = activ && opened ? opened.id : null
  const [seenKey, setSeenKey] = useState<string | null>(null)
  if (seenKey !== sessionKey) {
    setSeenKey(sessionKey)
    setSheetView('detalii')
    setParteText('')
    setPretText('')
    setPretConfirmat(null)
    setPretPrimit(null)
    setSheetError(null)
  }
  const close = () => {
    if (inPanou) setSheetView('detalii')
    onCloseExtern()
  }
  const onCloseExtern = onClose
  // Metoda și documentul, pentru registru (promptul 43).
  const nota = usePlataIncasata(sessionKey)
  const refreshPayments = () => {
    for (const queryKey of PAYMENT_INVALIDATED) void queryClient.invalidateQueries({ queryKey })
  }

  const markStatus = async (row: VanzareRow, status: 'platit' | 'restanta') => {
    if (busy || !todayIso) return
    setBusy(status === 'platit' ? 'incasat' : 'neincasat')
    setSheetError(null)
    try {
      await setVanzareStatusPlata(row.id, status, todayIso, status === 'platit' ? nota.metoda : null)
      if (status === 'platit') await nota.dupaIncasare({ sursa: 'vanzare', sursaId: row.id, data: todayIso })
      toast.success(status === 'platit' ? `Încasat: ${formatLei(row.total)}` : 'Trecută ca neîncasată')
      close()
    } catch (cause) {
      setSheetError(errorText(cause, 'Nu s-a salvat. Verifică internetul și încearcă din nou.'))
    } finally {
      refreshPayments()
      setBusy(null)
    }
  }

  const parteLei = parseDecimal(parteText)
  const plataNoua = opened && parteLei !== null && todayIso ? aplicaPlata(opened, parteLei, todayIso) : null
  const parteValid = plataNoua !== null && plataNoua.ok

  const savePartial = async () => {
    if (busy || !opened || !parteValid || parteLei === null || !todayIso || !plataNoua?.ok) return
    if (!plataIdRef.current) plataIdRef.current = generateClientId()
    setBusy('parte')
    setSheetError(null)
    try {
      await adaugaPlataVanzare({ vanzareId: opened.id, sumaLei: parteLei, dataIso: todayIso, plataId: plataIdRef.current, metoda: nota.metoda })
      await nota.dupaIncasare({ sursa: 'vanzare', sursaId: opened.id, data: todayIso })
      plataIdRef.current = null
      toast.success(
        plataNoua.completeaza
          ? `Încasat tot: ${formatLei(opened.total)}`
          : `A dat ${formatLei(parteLei)} · rest ${formatLei(plataNoua.rest)}`,
      )
      if (plataNoua.completeaza) close()
      else setSheetView('detalii')
    } catch (cause) {
      setSheetError(errorText(cause, 'Nu s-a salvat. Verifică internetul și încearcă din nou.'))
    } finally {
      refreshPayments()
      setBusy(null)
    }
  }

  // Desktop (promptul 37, §5): „Încasează” = tot restul sau o parte, cu data, în același panou ca la comenzi.
  const deschideIncasare = () => {
    plataIdRef.current = generateClientId()
    setSheetError(null)
    setSheetView('incaseaza')
  }
  const incaseazaDesktop = async (row: VanzareRow, plata: { sumaLei: number; dataIso: string; completeaza: boolean }) => {
    if (busy) return
    if (plata.completeaza && plata.dataIso === todayIso && row.primit === 0) {
      await markStatus(row, 'platit')
      return
    }
    if (!vanzariPlataPartiala) {
      if (!plata.completeaza) {
        setSheetError('Plățile pe bucăți se activează după actualizarea bazei de date. Deocamdată se poate încasa doar tot.')
        return
      }
      setBusy('incasat')
      setSheetError(null)
      try {
        await setVanzareStatusPlata(row.id, 'platit', plata.dataIso, nota.metoda)
        await nota.dupaIncasare({ sursa: 'vanzare', sursaId: row.id, data: plata.dataIso })
        toast.success(`Încasat: ${formatLei(row.total)}`)
        setSheetView('detalii')
      } catch (cause) {
        setSheetError(errorText(cause, 'Nu s-a salvat. Verifică internetul și încearcă din nou.'))
      } finally {
        refreshPayments()
        setBusy(null)
      }
      return
    }
    if (!plataIdRef.current) plataIdRef.current = generateClientId()
    setBusy('parte')
    setSheetError(null)
    try {
      await adaugaPlataVanzare({ vanzareId: row.id, sumaLei: plata.sumaLei, dataIso: plata.dataIso, plataId: plataIdRef.current, metoda: nota.metoda })
      await nota.dupaIncasare({ sursa: 'vanzare', sursaId: row.id, data: plata.dataIso })
      plataIdRef.current = null
      toast.success(plata.completeaza ? `Încasat tot: ${formatLei(row.total)}` : `A dat ${formatLei(plata.sumaLei)} · rest ${formatLei(Math.max(0, row.rest - plata.sumaLei))}`)
      setSheetView('detalii')
    } catch (cause) {
      setSheetError(errorText(cause, 'Nu s-a salvat. Verifică internetul și încearcă din nou.'))
    } finally {
      refreshPayments()
      setBusy(null)
    }
  }

  const pretNou = parseDecimal(pretText)
  const pretNouValid = pretNou !== null && pretNou > 0
  const pretNouOk = pretNouValid && pretAcceptat(pretNou, praguri, pretConfirmat)
  const avertismentPretNou = pretNouValid ? textSigur(pretNou, praguri) : null

  const deschidePret = () => {
    setSheetError(null)
    setPretText(String(praguri.standard || ''))
    setPretConfirmat(null)
    setPretPrimit(null)
    setSheetView('pret')
  }
  const punePretul = async (row: VanzareRow) => {
    if (busy || !pretNouOk || pretNou === null || pretPrimit === null) return
    const primit = pretPrimit === 'da'
    setBusy('pret')
    setSheetError(null)
    try {
      await corecteazaPretVanzare(row.id, pretNou, primit, todayIso ?? undefined, nota.metoda)
      if (primit) await nota.dupaIncasare({ sursa: 'vanzare', sursaId: row.id, data: todayIso ?? row.data })
      toast.success(
        `Preț pus: ${formatLeiKg(pretNou)} · ${formatLei((Number(row.cantitate_kg) || 0) * pretNou)} · ${primit ? 'încasat' : 'neîncasat'}`,
      )
      setSheetView('detalii')
    } catch (cause) {
      setSheetError(errorText(cause, 'Nu s-a salvat. Verifică internetul și încearcă din nou.'))
    } finally {
      refreshPayments()
      void queryClient.invalidateQueries({ queryKey: ['rapoarte'] })
      setBusy(null)
    }
  }

  const phone = opened ? phoneForLinks(opened.telefon) : null

  if (!opened) return null

  const title = sheetView === 'parte' ? 'Cât a dat acum?' : sheetView === 'pret' ? 'Pune prețul' : (opened?.clientNume ?? 'Vânzare')
  const description = opened
            ? sheetView === 'parte'
              ? `${opened.clientNume} · total ${formatLei(opened.total)}`
              : `${capitalizeRo(weekdayDateRo(opened.data))} · ${opened.rapida ? 'vânzare rapidă' : opened.comanda_id ? 'din comanda livrată' : 'vânzare directă'}`
            : undefined
  const kgOpened = Number(opened.cantitate_kg) || 0
  // Avansul notat înainte (la 0 lei, `primit` iese 0): rămâne cum e, orice s-ar răspunde.
  const avansNotat = opened.incasata ? 0 : Math.max(0, Number(opened.suma_incasata_partial_lei ?? 0) || 0)
  const content = (
          sheetView === 'pret' ? (
            <form
              className="space-y-4"
              noValidate
              onSubmit={(event) => {
                event.preventDefault()
                void punePretul(opened)
              }}
            >
              {sheetError ? (
                <Notice tone="danger" title="Nu s-a salvat">
                  {sheetError}
                </Notice>
              ) : null}
              <BigInput
                label="Preț (lei pe kilogram)"
                inputMode="decimal"
                autoComplete="off"
                enterKeyHint="done"
                value={pretText}
                onChange={(event) => setPretText(event.target.value)}
                unit="lei/kg"
                error={pretText.trim() !== '' && !pretNouValid ? 'Scrie prețul cu cifre, de exemplu 30.' : undefined}
                hint={`${formatKg(kgOpened)}${esteFelFaraBani(opened.orderKind) ? ` · acum „${ETICHETA_FEL_FARA_BANI[opened.orderKind]}”, devine vânzare` : ''}`}
              />
              <AvertismentPret text={avertismentPretNou} confirmat={pretNouOk} onConfirma={() => setPretConfirmat(pretNou)} />
              <div className="space-y-2">
                <p id="pret-primit" className={cn('font-semibold text-fg', kitText.secondary)}>
                  Ai primit banii?
                </p>
                <TileGroup
                  type="single"
                  columns={2}
                  value={pretPrimit}
                  onValueChange={(value) => setPretPrimit(value === 'da' || value === 'nu' ? value : null)}
                  aria-labelledby="pret-primit"
                >
                  <Tile size="sm" value="da" title="Da" />
                  <Tile size="sm" value="nu" title="Nu" />
                </TileGroup>
                {pretPrimit === 'da' ? nota.doarMetoda : null}
                {avansNotat > 0 ? (
                  <p className={cn('text-fg-muted', kitText.helper)}>A dat deja {formatLei(avansNotat)}. „Da” înseamnă că a dat tot.</p>
                ) : null}
              </div>
              <Button
                type="submit"
                variant="primary"
                size="touch-lg"
                className="w-full"
                loading={busy === 'pret'}
                disabled={!pretNouOk || pretPrimit === null || busy !== null}
              >
                {pretNouValid && pretNou !== null ? `Pune prețul · ${formatLei(kgOpened * pretNou)}` : 'Pune prețul'}
              </Button>
              <Button
                type="button"
                variant="neutral"
                size="touch-lg"
                className="w-full"
                onClick={() => {
                  setSheetError(null)
                  setSheetView('detalii')
                }}
              >
                Înapoi
              </Button>
            </form>
          ) : sheetView === 'incaseaza' ? (
            <PanouIncasare
              total={opened.total}
              primit={opened.primit}
              rest={opened.rest}
              aziIso={todayIso ?? new Date().toISOString().slice(0, 10)}
              eroare={sheetError}
              ocupat={busy !== null}
              extra={nota.campuri}
              onRenunta={() => {
                setSheetError(null)
                setSheetView('detalii')
              }}
              onIncaseaza={(plata) => incaseazaDesktop(opened, plata)}
            />
          ) : sheetView === 'parte' ? (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault()
                void savePartial()
              }}
            >
              {sheetError ? (
                <Notice tone="danger" title="Nu s-a salvat">
                  {sheetError}
                </Notice>
              ) : null}
              <BigInput
                label="Cât a dat acum"
                inputMode="decimal"
                autoComplete="off"
                enterKeyHint="done"
                placeholder="ex. 50"
                value={parteText}
                onChange={(event) => setParteText(event.target.value)}
                unit="lei"
                error={plataNoua && !plataNoua.ok && parteText.trim() !== '' ? plataNoua.motiv : undefined}
                hint={`A dat până acum: ${formatLei(opened.primit)} · rest ${formatLei(opened.rest)}`}
              />
              {plataNoua?.ok ? (
                <p className={cn('text-fg-muted', kitText.secondary)}>
                  {plataNoua.completeaza
                    ? 'Cu asta a dat tot: vânzarea devine încasată azi.'
                    : `După plată: rest ${formatLei(plataNoua.rest)}. Vânzarea rămâne neîncasată până vine restul.`}
                </p>
              ) : null}
              {nota.campuri}
              <Button type="submit" variant="primary" size="touch-lg" className="w-full" loading={busy === 'parte'} disabled={!parteValid}>
                {parteValid && parteLei !== null ? `Notează ${formatLei(parteLei)}` : 'Notează suma'}
              </Button>
              <Button
                type="button"
                variant="neutral"
                size="touch-lg"
                className="w-full"
                onClick={() => {
                  setSheetError(null)
                  setSheetView('detalii')
                }}
              >
                Înapoi
              </Button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="flex">
                <StatusPill tone={opened.incasata ? 'success' : 'warning'}>
                  {opened.incasata
                    ? opened.data_incasare
                      ? `Încasat · ${shortDateRo(opened.data_incasare)}`
                      : 'Încasat'
                    : 'Neîncasat'}
                </StatusPill>
              </div>

              {sheetError ? (
                <Notice tone="danger" title="Nu s-a salvat">
                  {sheetError}
                </Notice>
              ) : null}

              {opened.starePret !== 'cu_pret' ? (
                <Notice
                  tone={opened.starePret === 'fara_pret' ? 'warning' : 'info'}
                  title={
                    opened.starePret === 'fara_pret'
                      ? 'Vândută fără preț'
                      : esteFelFaraBani(opened.orderKind)
                        ? `Fără bani: ${ETICHETA_FEL_FARA_BANI[opened.orderKind]}`
                        : 'Fără bani'
                  }
                  action={
                    poatePunePret ? (
                      <Button type="button" variant="neutral" size="touch" onClick={deschidePret}>
                        Pune prețul
                      </Button>
                    ) : undefined
                  }
                >
                  {opened.starePret === 'fara_pret'
                    ? 'Nu intră la venituri până nu are preț.'
                    : 'Nu intră la venituri. Dacă a fost de fapt o vânzare, pune-i prețul.'}
                </Notice>
              ) : null}

              <SummaryList>
                <SummaryRow label="Cantitate" value={formatKg(Number(opened.cantitate_kg) || 0)} />
                <SummaryRow label="Preț" value={formatLeiKg(Number(opened.pret_lei_kg) || 0)} />
                <SummaryRow label="Total" value={formatLei(opened.total)} />
                {!opened.incasata && opened.primit > 0 ? (
                  <>
                    <SummaryRow
                      label="A dat"
                      value={`${formatLei(opened.primit)}${opened.data_incasare_partiala ? ` · ${shortDateRo(opened.data_incasare_partiala)}` : ''}`}
                    />
                    <SummaryRow label="Rest de primit" value={formatLei(opened.rest)} />
                  </>
                ) : null}
              </SummaryList>

              {/* Pe desktop (promptul 36, §A1) acțiunile stau în capul fișei (`actiuniDesktop`). */}
              {inPanou ? null : (
              <div className="flex flex-col gap-2.5">
                {incasare && !opened.incasata ? nota.campuri : null}
                {incasare && !opened.incasata ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="touch-lg"
                    className="w-full"
                    loading={busy === 'incasat'}
                    disabled={busy !== null}
                    onClick={() => void markStatus(opened, 'platit')}
                  >
                    Marchează încasat azi
                  </Button>
                ) : null}
                {incasare && !opened.incasata && vanzariPlataPartiala ? (
                  <Button
                    type="button"
                    variant="neutral"
                    size="touch"
                    className="w-full"
                    disabled={busy !== null}
                    onClick={() => {
                      setSheetError(null)
                      setParteText('')
                      plataIdRef.current = null
                      setSheetView('parte')
                    }}
                  >
                    A dat doar o parte…
                  </Button>
                ) : null}
                {phone ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    <a href={`tel:${phone.tel}`} className={cn(buttonVariants({ variant: 'neutral', size: 'touch' }), 'w-full')}>
                      <Phone aria-hidden />
                      Sună clientul
                    </a>
                    <a
                      href={`https://wa.me/${phone.wa}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(buttonVariants({ variant: 'neutral', size: 'touch' }), 'w-full')}
                    >
                      <MessageCircle aria-hidden />
                      WhatsApp
                    </a>
                  </div>
                ) : null}
                {opened.comanda_id && !opened.rapida ? (
                  <Button
                    type="button"
                    variant="neutral"
                    size="touch"
                    className="w-full"
                    onClick={() => {
                      close()
                      router.push('/comenzi?filter=livrate')
                    }}
                  >
                    <ShoppingBasket aria-hidden />
                    Vezi comanda
                  </Button>
                ) : null}
                {incasare && opened.incasata ? (
                  <Button
                    type="button"
                    variant="quiet"
                    size="touch"
                    className="w-full"
                    loading={busy === 'neincasat'}
                    disabled={busy !== null}
                    onClick={() => void markStatus(opened, 'restanta')}
                  >
                    Marchează neîncasat
                  </Button>
                ) : null}
              </div>
              )}
            </div>
          )
  )

  // Capul fișei de pe desktop: aceleași condiții ca butoanele foii de mai sus.
  // Vânzarea „fără preț” (promptul 40, §3): întâi prețul, apoi încasarea (trece în „⋯”).
  const intaiPretul = Boolean(opened && poatePunePret && opened.starePret === 'fara_pret')
  const incaseaza: ActiuneFisa | null =
    opened && incasare && !opened.incasata
      ? { cheie: 'incasat', eticheta: 'Încasează', loading: busy === 'incasat' || busy === 'parte', disabled: busy !== null, onClick: deschideIncasare }
      : null
  const actiuniDesktop: { principala: ActiuneFisa | null; rand: ActiuneFisa[]; meniu: ActiuneFisa[] } = !opened
    ? { principala: null, rand: [], meniu: [] }
    : {
        // Promptul 37, §5: pe desktop un singur „Încasează” (tot restul sau o parte, cu data).
        principala: intaiPretul ? { cheie: 'pune-pret', eticheta: 'Pune prețul', disabled: busy !== null, onClick: deschidePret } : incaseaza,
        rand: [
          ...(phone ? [{ cheie: 'whatsapp', eticheta: 'WhatsApp', icon: <MessageCircle aria-hidden />, href: `https://wa.me/${phone.wa}`, extern: true }] : []),
        ],
        meniu: [
          ...(phone ? [{ cheie: 'suna', eticheta: 'Sună clientul', icon: <Phone aria-hidden />, href: `tel:${phone.tel}`, extern: false }] : []),
          ...(opened.comanda_id && !opened.rapida
            ? [{ cheie: 'comanda', eticheta: 'Vezi comanda', icon: <ShoppingBasket aria-hidden />, onClick: () => router.push('/comenzi?filter=livrate') }]
            : []),
          ...(intaiPretul && incaseaza ? [incaseaza] : []),
          ...(poatePunePret && !intaiPretul && opened.starePret !== 'cu_pret'
            ? [{ cheie: 'pune-pret', eticheta: 'Pune prețul', onClick: deschidePret }]
            : []),
          ...(incasare && opened.incasata
            ? [{ cheie: 'neincasat', eticheta: 'Marchează neîncasat', loading: busy === 'neincasat', disabled: busy !== null, onClick: () => void markStatus(opened, 'restanta') }]
            : []),
        ],
      }

  return { title, description, content, view: sheetView, actiuniDesktop, eroare: sheetError }
}
