'use client'

/**
 * „Notează dintr-o frază” (`/propuneri`, promptul 45, §2): fraza, lista înregistrărilor din ea și salvarea lor.
 * Nimic nu se scrie în bază fără „Salvează toate” sau fără salvarea din formularul unui rând.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Mic, Square } from 'lucide-react'

import { AppShell } from '@/components/app/AppShell'
import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { BigTextarea, Button, Notice, adaptiv, kitTextAdaptiv as kitText } from '@/components/kit'
import { ScreenBody, ScreenHeader } from '@/components/setari/SetariUi'
import { useDictare } from '@/lib/ai/useDictare'
import { track } from '@/lib/analytics/track'
import { useTrackModuleView } from '@/lib/analytics/useTrackModuleView'
import { generateClientId } from '@/lib/offline/generateClientId'
import { citestePreluare, golestePreluare } from '@/lib/propuneri/preluare'
import { cheiaRandului, deSalvatToate, evalueaza, type Alegeri, type ContextPropuneri, type Evaluare, type RandPropunere } from '@/lib/propuneri/reguli'
import { MAX_FRAZA, type Propunere } from '@/lib/propuneri/schema'
import { citesteLista, scrieLista, type ListaPropuneri } from '@/lib/propuneri/stare'
import { curat } from '@/lib/propuneri/text'
import { useSchemaFeatures } from '@/lib/schema-features'
import { hapticError, hapticSuccess } from '@/lib/utils/haptic'
import { cn } from '@/lib/utils'

import { CardPropunere, type AlegerePeToate } from './CardPropunere'
import { FormularPropunere, type FormularDeschis } from './FormularPropunere'
import { salveazaPropunere } from './salveazaPropunere'
import { useDatePropuneri } from './useDatePropuneri'

const faraAbonare = () => () => {}
const RETEA = /failed to fetch|networkerror|network request failed|load failed|fetch failed/i

function mesajSalvare(error: unknown): string {
  const message = error instanceof Error ? error.message : String((error as { message?: string } | null)?.message ?? '')
  const code = (error as { code?: string } | null)?.code
  if (RETEA.test(message)) return 'Nu există conexiune la internet. Când revine, apasă din nou: nu se dublează.'
  if (code === '42501' || /row-level security/i.test(message)) return 'Nu ai drept de scriere aici. Cere-i proprietarului fermei acces.'
  return message || 'Nu s-a salvat. Încearcă din nou.'
}

export function PropuneriClient() {
  useTrackModuleView('propuneri')
  // Lista vine din sesiunea browserului: se randează abia în browser.
  const inBrowser = useSyncExternalStore(faraAbonare, () => true, () => false)
  return (
    <AppShell header={<ScreenHeader title="Notează dintr-o frază" backHref="/dashboard" />}>
      <ScreenBody className="lg:px-3">{inBrowser ? <Continut /> : <Schelet />}</ScreenBody>
    </AppShell>
  )
}

const Schelet = () => (
  <div className="space-y-2" aria-busy="true" aria-label="Se încarcă">
    <div className="h-24 animate-pulse rounded-card bg-surface-muted" />
    <div className="h-24 animate-pulse rounded-card bg-surface-muted" />
  </div>
)

function Continut() {
  const queryClient = useQueryClient()
  const { userId, memberRole } = useDashboardAuth()
  const features = useSchemaFeatures()
  const date = useDatePropuneri()

  const [preluat] = useState(() => citestePreluare())
  const [lista, setLista] = useState<ListaPropuneri | null>(() => (preluat ? null : citesteLista(userId)))
  const [fraza, setFraza] = useState(() => preluat ?? '')
  const [citesc, setCitesc] = useState(false)
  const [eroare, setEroare] = useState<string | null>(null)
  const [taiate, setTaiate] = useState(false)
  const [seSalveaza, setSeSalveaza] = useState<number | null>(null)
  const [deschis, setDeschis] = useState<FormularDeschis | null>(null)
  const inLucru = useRef(false)
  const comenziInCurs = useRef(new Map<string, string>())

  useEffect(() => {
    scrieLista(userId, lista)
  }, [userId, lista])

  const dictare = useDictare({ onText: (text) => setFraza((veche) => (veche.trim() ? `${veche.trim()} ${text}` : text).slice(0, MAX_FRAZA)) })

  const citeste = useCallback(async (text: string) => {
    const curata = text.trim()
    if (curata.length < 3) return
    setCitesc(true)
    setEroare(null)
    try {
      const raspuns = await fetch('/api/propuneri', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fraza: curata }) })
      const corp = (await raspuns.json().catch(() => null)) as { ok?: boolean; propuneri?: Propunere[]; taiate?: boolean; error?: { message?: string } } | null
      if (!raspuns.ok || !corp?.ok || !corp.propuneri) {
        setEroare(corp?.error?.message || 'Nu am putut citi acum.')
        return
      }
      setTaiate(Boolean(corp.taiate))
      setLista({
        cheie: generateClientId(),
        fraza: curata,
        randuri: corp.propuneri.map((citit, poz) => ({ poz, citit, alegeri: {}, scos: false, salvat: false, eroare: null })),
      })
    } catch {
      setEroare('Nu am putut citi acum.')
    } finally {
      setCitesc(false)
    }
  }, [])

  // Textul trimis din chat sau din „Din mesaj” se citește direct, o singură dată.
  const preluatCitit = useRef(false)
  useEffect(() => {
    golestePreluare()
    if (!preluat || preluatCitit.current) return
    preluatCitit.current = true
    void citeste(preluat)
  }, [preluat, citeste])

  const ctx = useMemo<ContextPropuneri>(() => ({ ...date.ctx, fraza: lista?.fraza ?? '' }), [date.ctx, lista?.fraza])
  const evaluari = useMemo(() => new Map<number, Evaluare>((lista?.randuri ?? []).map((rand) => [rand.poz, evalueaza(rand, ctx)])), [lista, ctx])
  const gata = useMemo(() => deSalvatToate(lista?.randuri ?? [], ctx), [lista, ctx])

  const schimba = useCallback((poz: number, schimbare: (rand: RandPropunere) => RandPropunere) => {
    setLista((veche) => (veche ? { ...veche, randuri: veche.randuri.map((rand) => (rand.poz === poz ? schimbare(rand) : rand)) } : veche))
  }, [])
  const alege = (poz: number, alegeri: Alegeri) => schimba(poz, (rand) => ({ ...rand, eroare: null, alegeri: { ...rand.alegeri, ...alegeri } }))
  const marcheazaSalvat = useCallback((poz: number) => schimba(poz, (rand) => ({ ...rand, salvat: true, eroare: null })), [schimba])

  /** „Pune Maravilla 1 la toate 3”: alegerea dintr-un rând, la celelalte cu același nume ambiguu. */
  const peToate = (rand: RandPropunere): AlegerePeToate[] =>
    Object.entries(rand.alegeri.parcele ?? {}).flatMap(([spus, parcelaId]) => {
      const altele = (lista?.randuri ?? []).filter(
        (alt) => alt.poz !== rand.poz && !alt.scos && !alt.salvat && evaluari.get(alt.poz)?.ambigue.some((ambigua) => curat(ambigua.spus) === spus),
      )
      const nume = ctx.parcele.find((parcela) => parcela.id === parcelaId)?.nume_parcela
      return altele.length > 0 && nume ? [{ spus, parcelaId, nume, cate: altele.length + 1 }] : []
    })

  const puneLaToate = (alegere: AlegerePeToate) =>
    setLista((veche) =>
      veche
        ? { ...veche, randuri: veche.randuri.map((rand) => (rand.salvat ? rand : { ...rand, alegeri: { ...rand.alegeri, parcele: { ...rand.alegeri.parcele, [alegere.spus]: alegere.parcelaId } } })) }
        : veche,
    )

  const salveaza = async (randuri: Array<{ rand: RandPropunere; evaluare: Evaluare }>) => {
    if (!lista || inLucru.current || randuri.length === 0) return
    inLucru.current = true
    let salvate = 0
    let erori = 0
    for (const { rand, evaluare } of randuri) {
      setSeSalveaza(rand.poz)
      try {
        await salveazaPropunere(rand, evaluare, cheiaRandului(lista.cheie, rand.poz), {
          ctx,
          queryClient,
          cuRegistru: features.registruIncasari && memberRole !== 'operator',
          lucrariPlanificate: features.lucrariPlanificate,
          comenziInCurs: comenziInCurs.current,
        })
        salvate += 1
        marcheazaSalvat(rand.poz)
      } catch (error) {
        erori += 1
        // Un rând care pică nu le oprește pe celelalte.
        schimba(rand.poz, (vechi) => ({ ...vechi, eroare: mesajSalvare(error) }))
      }
    }
    setSeSalveaza(null)
    inLucru.current = false
    if (erori > 0) hapticError()
    else hapticSuccess()
    track('propuneri_salvare', { salvate, erori })
  }

  const altaFraza = () => {
    setLista(null)
    setFraza('')
    setEroare(null)
    setTaiate(false)
  }

  if (!lista) {
    return (
      <div className="space-y-3">
        <BigTextarea
          label="Ce vrei să notezi?"
          hint="De exemplu: „Alex a cules 40 kg și Vali 32 kg la Delniwa, și am dat 200 lei pe motorină”."
          value={fraza}
          maxLength={MAX_FRAZA}
          rows={5}
          onChange={(event) => setFraza(event.target.value)}
        />
        {eroare ? <Notice tone="danger" title={eroare} /> : null}
        <div className="flex gap-2.5">
          {dictare.suportat ? (
            <Button type="button" variant="neutral" size="touch-lg" onClick={dictare.asculta ? dictare.opreste : dictare.porneste}>
              {dictare.asculta ? <Square aria-hidden /> : <Mic aria-hidden />}
              {dictare.asculta ? 'Ascult…' : 'Dictează'}
            </Button>
          ) : null}
          <Button type="button" variant="primary" size="touch-lg" className="flex-1" loading={citesc} disabled={citesc || fraza.trim().length < 3} onClick={() => void citeste(fraza)}>
            {eroare ? 'Încearcă din nou' : 'Citește'}
          </Button>
        </div>
        <p className={cn('text-fg-muted', kitText.secondary)}>Vezi fiecare înregistrare înainte să se salveze.</p>
      </div>
    )
  }

  const ramase = lista.randuri.filter((rand) => !rand.salvat && !rand.scos).length
  const salvate = lista.randuri.filter((rand) => rand.salvat).length

  return (
    <div className="space-y-3">
      {/* Pe desktop, bara de unelte: fraza, „Altă frază” și „Salvează toate” pe un rând. */}
      <div className="space-y-3 lg:flex lg:items-center lg:gap-3 lg:space-y-0">
        <div className="flex items-start justify-between gap-3 lg:min-w-0 lg:flex-1 lg:items-center">
          <p className={cn('min-w-0 break-words text-fg-muted', kitText.secondary)}>„{lista.fraza}”</p>
          <Button type="button" variant="quiet" size="touch" className="shrink-0" disabled={seSalveaza !== null} onClick={altaFraza}>
            Altă frază
          </Button>
        </div>
        {!date.incarca && ramase > 0 ? (
          <Button type="button" variant="primary" size="touch-lg" className={cn('w-full', adaptiv.butonPrincipal)} loading={seSalveaza !== null} disabled={gata.length === 0 || seSalveaza !== null} onClick={() => void salveaza(gata)}>
            Salvează toate ({gata.length})
          </Button>
        ) : null}
      </div>
      {taiate ? <Notice tone="warning" title="Am luat doar primele 12 înregistrări. Pune restul într-o frază nouă." /> : null}
      {date.eroare ? <Notice tone="danger" title="Parcelele nu s-au încărcat. Verifică internetul și deschide din nou pagina." /> : null}

      {date.incarca ? (
        <Schelet />
      ) : (
        <>
          {ramase === 0 ? <Notice tone="success" title={salvate === 1 ? 'Am salvat o înregistrare.' : `Am salvat ${salvate} înregistrări.`} /> : null}
          <div className="space-y-2.5">
            {lista.randuri.map((rand) => {
              const evaluare = evaluari.get(rand.poz)!
              return (
                <CardPropunere
                  key={rand.poz}
                  rand={rand}
                  evaluare={evaluare}
                  ctx={ctx}
                  seSalveaza={seSalveaza === rand.poz}
                  blocat={seSalveaza !== null}
                  peToate={peToate(rand)}
                  onAlege={(alegeri) => alege(rand.poz, alegeri)}
                  onPeToate={puneLaToate}
                  onDeschide={() => setDeschis({ rand, evaluare, cheie: cheiaRandului(lista.cheie, rand.poz) })}
                  onScoate={(scos) => schimba(rand.poz, (vechi) => ({ ...vechi, scos }))}
                  onReincearca={() => void salveaza([{ rand, evaluare }])}
                />
              )
            })}
          </div>
        </>
      )}

      {deschis ? <FormularPropunere deschis={deschis} date={date} onClose={() => setDeschis(null)} onSalvat={marcheazaSalvat} /> : null}
    </div>
  )
}
