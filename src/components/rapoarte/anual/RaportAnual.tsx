'use client'

import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, Printer } from 'lucide-react'

import { BigInput, Button, GraficBare, ListRow, Notice, Segments, StatHero, StatTile, kitText } from '@/components/kit'
import { formatKg, formatLei, formatLeiKg, formatNumber } from '@/lib/format-ro'
import { perioadaAn, perioadaSezon, type CalitateDate, type PerioadaAnual, type RaportAnual as Raport, type Recomandare } from '@/lib/rapoarte/anual'
import { cn } from '@/lib/utils'

export const leiSemn = (valoare: number) => (valoare < 0 ? `− ${formatLei(Math.abs(valoare))}` : formatLei(valoare))
export const procentRo = (valoare: number | null) => (valoare === null ? '—' : `${formatNumber(Math.round(valoare * 1000) / 10, 1)}%`)
export const leiKgRo = (valoare: number | null) => (valoare === null ? '—' : formatLeiKg(Math.round(valoare * 100) / 100))

/** „Material săditor: X lei, neinclus”: vizibil lângă cifre, în afara veniturilor și a profitului (promptul 40, §3). */
export const textMaterialSaditor = (material: NonNullable<Raport['materialSaditor']>) => ({
  titlu: `Material săditor: ${formatLei(material.lei)}, neinclus`,
  detaliu:
    material.comenzi === 0
      ? 'Nicio comandă livrată în perioadă. Nu intră la venituri și la profit.'
      : `${material.comenzi} ${material.comenzi === 1 ? 'comandă livrată' : 'comenzi livrate'} în perioadă. Nu intră la venituri și la profit.`,
})

export interface RaportAnualProps {
  raport: Raport
  calitate: CalitateDate
  recomandari: Recomandare[]
  perioada: PerioadaAnual
  onPerioada: (perioada: PerioadaAnual) => void
  anCurent: number
  onPdf: () => void
  pdfSeIncarca?: boolean
  /** Secțiunea „Pe parcele” (promptul 44), construită de pagină. */
  peParcele?: React.ReactNode
}

const incomplet = (calitate: CalitateDate, ...chei: Array<'venituri' | 'cheltuieli' | 'profit' | 'kg'>) =>
  chei.some((cheie) => calitate.afectati.has(cheie)) ? ' · date incomplete' : ''

function Sectiune({ titlu, children }: { titlu: string; children: React.ReactNode }) {
  return (
    <section aria-label={titlu} className="space-y-3 rounded-box border border-border bg-surface p-4">
      <h2 className={cn('font-bold text-fg', kitText.card)}>{titlu}</h2>
      {children}
    </section>
  )
}

function Rand({ eticheta, valoare, detaliu }: { eticheta: string; valoare: string; detaliu?: string }) {
  return (
    <li className="flex items-baseline justify-between gap-3 border-b border-border-subtle py-2 last:border-0">
      <span className={cn('min-w-0 text-fg', kitText.secondary)}>
        {eticheta}
        {detaliu ? <span className={cn('block text-fg-muted', kitText.helper)}>{detaliu}</span> : null}
      </span>
      <span className={cn('shrink-0 font-bold tabular-nums text-fg', kitText.secondary)}>{valoare}</span>
    </li>
  )
}

/** Alegerea perioadei: anul (‹ 2026 ›) sau sezonul (de la … până la …). */
export function AlegePerioadaTelefon({ perioada, onPerioada, anCurent }: Pick<RaportAnualProps, 'perioada' | 'onPerioada' | 'anCurent'>) {
  return (
    <div className="space-y-3">
      <Segments<'an' | 'sezon'>
        aria-label="Perioada"
        value={perioada.tip}
        onValueChange={(tip) =>
          onPerioada(tip === 'an' ? perioadaAn(perioada.an) : perioadaSezon(`${perioada.an}-03-01`, `${perioada.an}-11-30`))
        }
        options={[
          { value: 'an', label: 'Anul' },
          { value: 'sezon', label: 'Sezonul' },
        ]}
      />
      {perioada.tip === 'an' ? (
        <div className="flex items-center gap-2">
          <Button type="button" variant="neutral" size="icon-touch" aria-label="Anul dinainte" onClick={() => onPerioada(perioadaAn(perioada.an - 1))}>
            <ChevronLeft aria-hidden />
          </Button>
          <p className={cn('min-w-0 flex-1 text-center font-extrabold text-fg', kitText.card)} aria-live="polite">
            {perioada.an}
          </p>
          <Button type="button" variant="neutral" size="icon-touch" aria-label="Anul următor" disabled={perioada.an >= anCurent} onClick={() => onPerioada(perioadaAn(perioada.an + 1))}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5">
          <BigInput label="De la" type="date" value={perioada.start} onChange={(event) => event.target.value && onPerioada(perioadaSezon(event.target.value, perioada.end))} />
          <BigInput label="Până la" type="date" value={perioada.end} onChange={(event) => event.target.value && onPerioada(perioadaSezon(perioada.start, event.target.value))} />
        </div>
      )}
    </div>
  )
}

/** Raportul anual pe telefon: o coloană cu secțiuni, aceleași ca în PDF. */
export function RaportAnual({ raport, calitate, recomandari, perioada, onPerioada, anCurent, onPdf, pdfSeIncarca, peParcele }: RaportAnualProps) {
  const router = useRouter()
  const i = raport.indicatori
  const fv = raport.fixeVariabile
  const lv = raport.livrari
  const manopera = raport.din100.find((rand) => rand.grupa === 'manopera')
  const profit = raport.din100.find((rand) => rand.grupa === 'profit')

  return (
    <div className="space-y-3.5">
      <AlegePerioadaTelefon perioada={perioada} onPerioada={onPerioada} anCurent={anCurent} />

      {calitate.completa ? (
        <Notice tone="success" title="Datele sunt complete pentru perioada aleasă." />
      ) : (
        <section aria-label="Ce lipsește din date" className="space-y-2">
          <Notice tone="warning" title={`Date incomplete: ${calitate.probleme.length} ${calitate.probleme.length === 1 ? 'problemă' : 'probleme'}`}>
            Cifrele marcate „date incomplete” se schimbă după corectare.
          </Notice>
          <ul className="space-y-2">
            {calitate.probleme.map((problema) => (
              <li key={problema.cheie}>
                <ListRow avatar={false} title={problema.titlu} detail={`${problema.detaliu} ${problema.actiune} →`} onClick={() => router.push(problema.href)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <StatHero
        label={`Profit din exploatare, ${perioada.eticheta}${incomplet(calitate, 'profit')}`}
        value={(i.profitExploatare < 0 ? '− ' : '') + formatNumber(Math.abs(i.profitExploatare))}
        unit="lei"
        footer={<p className={cn('font-semibold opacity-85', kitText.secondary)}>venituri − cheltuieli · marja {procentRo(i.marja)}</p>}
      />
      <div className="grid grid-cols-2 gap-2.5">
        <StatTile label={`Venituri${incomplet(calitate, 'venituri')}`} value={formatNumber(i.venituri)} unit="lei" />
        <StatTile label={`Cheltuieli${incomplet(calitate, 'cheltuieli')}`} value={formatNumber(i.cheltuieli)} unit="lei" />
        <StatTile label="Încasat" value={formatNumber(i.incasat)} unit="lei" />
        <StatTile label="De încasat" value={formatNumber(i.deIncasat)} unit="lei" tone={i.deIncasat > 0 ? 'warning' : undefined} />
        <StatTile label="Investiții · separat" value={formatNumber(i.investitii)} unit="lei" />
        <StatTile label="Profit total, după investiții" value={leiSemn(i.profitTotal)} />
        <StatTile label="Kg recoltate" value={formatNumber(i.kgRecoltate)} unit="kg" />
        <StatTile label={`Kg vândute${incomplet(calitate, 'kg')}`} value={formatNumber(i.kgVandute)} unit="kg" />
        <StatTile label="Preț mediu" value={leiKgRo(i.pretMediu)} />
        <StatTile label="Cost pe kg vândut" value={leiKgRo(i.costPeKg)} />
        <StatTile label="Profit pe kg vândut" value={leiKgRo(i.profitPeKg)} />
        <StatTile label="Fără bani (gratuit, consum, pierdere)" value={formatNumber(i.kgGratuite)} unit="kg" />
      </div>

      {raport.materialSaditor ? (
        <ul aria-label="Material săditor" className="rounded-box border border-border bg-surface px-4 py-1">
          <Rand eticheta="Material săditor, neinclus" detaliu={textMaterialSaditor(raport.materialSaditor).detaliu} valoare={formatLei(raport.materialSaditor.lei)} />
        </ul>
      ) : null}

      <Sectiune titlu="Din 100 lei">
        {i.venituri > 0 ? (
          <p className={cn('text-fg', kitText.base)}>
            Din fiecare 100 lei încasați, {Math.round(manopera?.din100 ?? 0)} lei au mers pe manopera de cules, iar{' '}
            {(profit?.lei ?? 0) >= 0 ? `${Math.round(profit?.din100 ?? 0)} lei au rămas profit.` : `pierderea a fost de ${Math.round(Math.abs(profit?.din100 ?? 0))} lei.`}
          </p>
        ) : (
          <p className={cn('text-fg-muted', kitText.secondary)}>Nicio vânzare cu preț în perioada aleasă.</p>
        )}
        <ul className="space-y-2.5">
          {raport.din100.map((rand) => (
            <li key={rand.grupa} className="space-y-1">
              <div className={cn('flex justify-between gap-3 text-fg', kitText.secondary)}>
                <span>{rand.eticheta}</span>
                <span className="font-bold tabular-nums">
                  {formatNumber(Math.round(rand.din100 * 10) / 10, 1)} lei · {leiSemn(rand.lei)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
                <div
                  className={cn('h-full rounded-full', rand.grupa === 'profit' ? (rand.lei >= 0 ? 'bg-primary' : 'bg-danger') : 'bg-fg-subtle')}
                  style={{ width: `${Math.max(0, Math.min(100, Math.abs(rand.din100)))}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      </Sectiune>

      <Sectiune titlu="Veniturile pe prețuri">
        {raport.mixPreturi.length === 0 ? (
          <p className={cn('text-fg-muted', kitText.secondary)}>Nicio vânzare cu preț.</p>
        ) : (
          <ul>
            {raport.mixPreturi.map((rand) => (
              <Rand
                key={rand.pret ?? 'alte'}
                eticheta={rand.pret === null ? 'Alte prețuri' : formatLeiKg(rand.pret)}
                detaliu={`${formatKg(rand.kg)} · ${procentRo(rand.procentKg)} din kg`}
                valoare={formatLei(rand.lei)}
              />
            ))}
          </ul>
        )}
        <h3 className={cn('font-bold text-fg', kitText.secondary)}>Pe tip de client</h3>
        {raport.peTipClient.suficient ? (
          <ul>
            {raport.peTipClient.randuri.map((rand) => (
              <Rand key={rand.tip} eticheta={rand.eticheta} detaliu={procentRo(rand.procent)} valoare={formatLei(rand.lei)} />
            ))}
          </ul>
        ) : (
          <p className={cn('text-fg-muted', kitText.secondary)}>
            Prea puține vânzări au clientul cu tip ({procentRo(raport.peTipClient.acoperire)} din venituri; e nevoie de cel puțin 80%).
          </p>
        )}
      </Sectiune>

      <Sectiune titlu="Evoluția lunară">
        <GraficBare
          eticheta="Veniturile și cheltuielile pe luni, în lei"
          bare={raport.luni.map((luna) => ({ cheie: luna.luna, eticheta: luna.eticheta, valoare: luna.venituri, comparatie: luna.cheltuieli }))}
          formatare={(valoare) => formatLei(valoare)}
          legenda={['Venituri', 'Cheltuieli']}
          comparatieTon="alerta"
          inaltime={150}
        />
      </Sectiune>

      <Sectiune titlu="Prețul pe kg, descompus">
        {raport.pretPeKg.length === 0 ? (
          <p className={cn('text-fg-muted', kitText.secondary)}>Fără kg vândute, prețul pe kg nu se poate descompune.</p>
        ) : (
          <ul>
            {raport.pretPeKg.map((rand) => (
              <Rand key={rand.grupa} eticheta={rand.eticheta} valoare={leiKgRo(rand.leiPeKg)} />
            ))}
            <Rand eticheta="Prețul mediu" valoare={leiKgRo(i.pretMediu)} />
          </ul>
        )}
      </Sectiune>

      <Sectiune titlu="Cheltuielile pe categorii">
        {raport.categorii.length === 0 ? (
          <p className={cn('text-fg-muted', kitText.secondary)}>Nicio cheltuială în perioada aleasă.</p>
        ) : (
          <ul>
            {raport.categorii.map((rand) => (
              <Rand
                key={rand.categorie}
                eticheta={`${rand.categorie}${rand.variabila ? ' · variabil' : ''}`}
                detaliu={`${procentRo(rand.procentVenituri)} din venituri · ${leiKgRo(rand.leiPeKg)}`}
                valoare={formatLei(rand.lei)}
              />
            ))}
          </ul>
        )}
        <p className={cn('text-fg-muted', kitText.secondary)}>
          Variabile (manopera de cules și ambalajele): {formatLei(fv.variabile)}; fixe: {formatLei(fv.fixe)}. Contribuția pe kg: {leiKgRo(fv.contributiePeKg)}.{' '}
          {fv.pragKg !== null
            ? `Pragul de rentabilitate: ${formatKg(Math.round(fv.pragKg))}${fv.pragProcent !== null ? ` (${procentRo(fv.pragProcent)} din kg vândute)` : ''}.`
            : 'Pragul de rentabilitate nu se poate calcula.'}
        </p>
      </Sectiune>

      <Sectiune titlu="Livrările">
        <ul>
          <Rand eticheta="Comenzi livrate" valoare={`${lv.comenzi} în ${lv.zile} zile`} />
          <Rand eticheta="Comanda medie" valoare={lv.comandaMedieKg === null ? '—' : formatKg(Math.round(lv.comandaMedieKg * 10) / 10)} />
          <Rand eticheta="Comenzi de cel mult 3 kg" valoare={`${lv.comenziMici} · ${procentRo(lv.procentMici)}`} />
          <Rand eticheta="Combustibil estimat pe comandă" valoare={lv.combustibilPeComanda === null ? '—' : formatLei(Math.round(lv.combustibilPeComanda * 100) / 100)} />
        </ul>
      </Sectiune>

      {peParcele ? <Sectiune titlu="Pe parcele">{peParcele}</Sectiune> : null}

      <Sectiune titlu="Recomandări">
        {recomandari.length === 0 ? (
          <p className={cn('text-fg-muted', kitText.secondary)}>Nicio regulă nu s-a declanșat pentru perioada aleasă.</p>
        ) : (
          <ol className="space-y-3">
            {recomandari.map((rand, index) => (
              <li key={rand.cod} className="space-y-1 border-l-2 border-primary pl-3">
                <p className={cn('font-bold text-fg', kitText.base)}>
                  {index + 1}. {rand.titlu}
                </p>
                <p className={cn('text-fg', kitText.secondary)}>{rand.detaliu}</p>
                <p className={cn('text-fg-muted', kitText.helper)}>
                  Impact estimat: {rand.impactLei > 0 ? formatLei(rand.impactLei) : '—'} · {rand.regula}
                </p>
              </li>
            ))}
          </ol>
        )}
      </Sectiune>

      <Button type="button" variant="primary" size="touch-lg" className="w-full" loading={pdfSeIncarca} onClick={onPdf}>
        <Printer aria-hidden />
        Descarcă PDF
      </Button>
    </div>
  )
}
