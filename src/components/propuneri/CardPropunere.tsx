'use client'

/** Un rând din listă: ce s-a înțeles, ce lipsește, alegerile care se fac pe loc și starea lui. */
import { Banknote, CircleHelp, Coins, Receipt, Shovel, ShoppingBag, SprayCan, Sprout, type LucideIcon } from 'lucide-react'

import { Button, Notice, StatusPill, adaptiv, kitTextAdaptiv as kitText, type StatusTone } from '@/components/kit'
import { formatLei, formatLeiKg } from '@/lib/format-ro'
import { ETICHETA_FEL, rezumatRand, type Alegeri, type ContextPropuneri, type Evaluare, type RandPropunere } from '@/lib/propuneri/reguli'
import { curat } from '@/lib/propuneri/text'
import { ziRelativaRo } from '@/lib/tratamente/zile'
import { cn } from '@/lib/utils'

const ICONITE: Record<keyof typeof ETICHETA_FEL, LucideIcon> = {
  recoltare: Sprout,
  comanda: ShoppingBag,
  vanzare: Coins,
  tratament: SprayCan,
  cheltuiala: Receipt,
  lucrare: Shovel,
  necunoscut: CircleHelp,
}

function stare(rand: RandPropunere, evaluare: Evaluare): { tone: StatusTone; text: string } {
  if (rand.salvat) return { tone: 'success', text: 'Salvat' }
  if (rand.eroare) return { tone: 'danger', text: 'Nu s-a salvat' }
  if (evaluare.fel === 'necunoscut') return { tone: 'neutral', text: 'N-am înțeles' }
  if (!evaluare.drept) return { tone: 'neutral', text: 'Nu ai drept' }
  return evaluare.gata ? { tone: 'info', text: 'Gata' } : { tone: 'warning', text: 'De completat' }
}

export interface AlegerePeToate {
  spus: string
  parcelaId: string
  nume: string
  cate: number
}

export interface CardPropunereProps {
  rand: RandPropunere
  evaluare: Evaluare
  ctx: ContextPropuneri
  seSalveaza: boolean
  blocat: boolean
  peToate: AlegerePeToate[]
  onAlege: (alegeri: Alegeri) => void
  onPeToate: (alegere: AlegerePeToate) => void
  onDeschide: () => void
  onScoate: (scos: boolean) => void
  onReincearca: () => void
}

function Alegere({ activ = false, ...props }: { activ?: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return <Button type="button" variant={activ ? 'primary' : 'neutral'} size="touch" className={cn('h-auto min-h-touch whitespace-normal py-1 leading-tight', adaptiv.control)} aria-pressed={activ} {...props} />
}

export function CardPropunere({ rand, evaluare, ctx, seSalveaza, blocat, peToate, onAlege, onPeToate, onDeschide, onScoate, onReincearca }: CardPropunereProps) {
  const Iconita = ICONITE[evaluare.fel]
  const { tone, text } = stare(rand, evaluare)
  const zi = evaluare.data ? ziRelativaRo(evaluare.data, ctx.azi).toLocaleLowerCase('ro-RO') : null
  const activ = !rand.salvat && !rand.scos && evaluare.drept
  const coduri = new Set(evaluare.lipsa.map((lipsa) => lipsa.cod))
  const citit = rand.citit

  if (rand.scos) {
    return (
      <article className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface-muted px-3 py-2">
        <p className={cn('min-w-0 truncate text-fg-muted line-through', kitText.secondary)}>{citit.text}</p>
        <Button type="button" variant="quiet" size="touch" onClick={() => onScoate(false)}>
          Pune la loc
        </Button>
      </article>
    )
  }

  const arataPlata = activ && (citit.fel === 'vanzare') && (coduri.has('plata') || Boolean(rand.alegeri.plata))
  const persoane = coduri.has('culegator') || coduri.has('client') ? evaluare.persoana.candidati : []
  // Varianta deja propusă stă în confirmare; aici rămân doar celelalte.
  const deConfirmat = Boolean(evaluare.confirmare && !evaluare.confirmare.confirmata)
  const variante = activ ? evaluare.optiuniPret.filter((optiune) => !(deConfirmat && optiune.pret === evaluare.pret)) : []

  return (
    <article className="space-y-2.5 rounded-card border border-border bg-surface p-3 shadow-1" data-propunere={evaluare.fel}>
      <div className="flex items-start gap-3">
        <Iconita className="mt-0.5 size-5 shrink-0 text-fg-muted" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className={cn('font-semibold text-fg-muted', kitText.helper)}>{[ETICHETA_FEL[evaluare.fel], zi].filter(Boolean).join(' · ')}</p>
          <p className={cn('break-words font-bold text-fg', kitText.base)}>{rezumatRand(evaluare, rand, ctx)}</p>
          <p className={cn('break-words text-fg-muted', kitText.secondary)}>„{citit.text}”</p>
        </div>
        <StatusPill tone={tone}>{text}</StatusPill>
      </div>

      {activ && evaluare.lipsa.length > 0 ? <p className={cn('font-semibold text-warning-text', kitText.secondary)}>De completat: {evaluare.lipsa.map((lipsa) => lipsa.text).join(' · ')}</p> : null}
      {!rand.salvat && !evaluare.drept && evaluare.fel !== 'necunoscut' ? (
        <p className={cn('text-fg-muted', kitText.secondary)}>Cere-i proprietarului fermei dreptul de scriere, sau scoate rândul.</p>
      ) : null}

      {activ
        ? evaluare.ambigue.map((ambigua) => (
            <div key={ambigua.spus} className="flex flex-wrap gap-2" role="group" aria-label={`Care parcelă e ${ambigua.spus}`}>
              {ambigua.candidati.map((parcela) => (
                <Alegere key={parcela.id} onClick={() => onAlege({ parcele: { ...rand.alegeri.parcele, [curat(ambigua.spus)]: parcela.id } })}>
                  {parcela.nume_parcela || 'Parcelă'}
                </Alegere>
              ))}
            </div>
          ))
        : null}

      {activ
        ? peToate.map((alegere) => (
            <Button key={alegere.spus} type="button" variant="quiet" size="touch" className={cn('h-auto min-h-touch whitespace-normal', adaptiv.control)} onClick={() => onPeToate(alegere)}>
              Pune {alegere.nume} la toate {alegere.cate}
            </Button>
          ))
        : null}

      {activ && persoane.length > 1 && !evaluare.persoana.id ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={`Care ${citit.persoana}`}>
          {persoane.map((persoana) => (
            <Alegere key={persoana.id} onClick={() => onAlege({ persoana: persoana.id })}>
              {persoana.nume}
            </Alegere>
          ))}
        </div>
      ) : null}
      {activ && evaluare.fel === 'vanzare' && coduri.has('client') && persoane.length === 0 ? (
        <Alegere onClick={() => onAlege({ persoana: 'fara' })}>Vinde fără client</Alegere>
      ) : null}

      {activ && coduri.has('azi') ? (
        <Alegere onClick={() => onAlege({ azi: true })}>A fost azi</Alegere>
      ) : null}

      {arataPlata ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="A plătit?">
          <Banknote className="size-5 text-fg-muted" aria-hidden />
          {(
            [
              ['cash', 'Cash'],
              ['transfer', 'Transfer'],
              ['neplatit', 'Nu a plătit'],
            ] as const
          ).map(([valoare, eticheta]) => (
            <Alegere key={valoare} activ={rand.alegeri.plata === valoare} onClick={() => onAlege({ plata: valoare })}>
              {eticheta}
            </Alegere>
          ))}
        </div>
      ) : null}

      {activ && evaluare.confirmare && !evaluare.confirmare.confirmata ? (
        <Notice tone="warning" title={evaluare.confirmare.text}>
          <Button type="button" variant="neutral" size="touch" className="mt-1" onClick={() => onAlege({ confirmat: evaluare.confirmare!.semnatura })}>
            {evaluare.confirmare.buton}
          </Button>
        </Notice>
      ) : null}

      {variante.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Prețul">
          {deConfirmat ? <span className={cn('text-fg-muted', kitText.secondary)}>sau</span> : null}
          {variante.map((optiune) => (
            <Alegere
              key={optiune.fel}
              activ={rand.alegeri.confirmat === optiune.semnatura && evaluare.pret === optiune.pret}
              // Alegerea explicită a unei variante e și confirmarea ei.
              onClick={() => onAlege({ pretFel: optiune.fel, confirmat: optiune.semnatura })}
            >
              {formatLeiKg(optiune.pret)} · total {formatLei(optiune.total)}
            </Alegere>
          ))}
        </div>
      ) : null}

      {rand.eroare && !rand.salvat ? (
        <Notice tone="danger" title={rand.eroare}>
          {evaluare.gata ? (
            <Button type="button" variant="neutral" size="touch" className="mt-1" disabled={blocat} onClick={onReincearca}>
              Încearcă din nou
            </Button>
          ) : null}
        </Notice>
      ) : null}

      {!rand.salvat ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="quiet" size="touch" disabled={blocat} onClick={() => onScoate(true)}>
            Scoate
          </Button>
          {activ ? (
            <Button type="button" variant="neutral" size="touch" disabled={blocat} loading={seSalveaza} onClick={onDeschide}>
              Deschide formularul
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  )
}
