import type { ReactNode } from 'react'

import { BigInput, Notice, kitTextAdaptiv as kitText } from '@/components/kit'
import { adaptiv } from '@/components/kit/desktop/adaptiv'
import { Button } from '@/components/ui/button'
import {
  FARA,
  etichetaSursa,
  filtreaza,
  numeFormular,
  opriri,
  optiuni,
  pasiPalnie,
  procent,
  totalPalnie,
  ziSiOra,
  type ContNou,
  type Filtre,
  type RandEroare,
  type RandFeedback,
  type RandFormular,
  type RandPalnie,
} from '@/lib/lansare/raport'
import { cn } from '@/lib/utils'

export interface DateLansare {
  palnie: RandPalnie[]
  conturi: ContNou[]
  formulare: RandFormular[]
  feedback: RandFeedback[]
  erori: RandEroare[]
}

/** `fara_baza` = migrările promptului 50 nu sunt aplicate. */
export type StareLansare = 'gata' | 'fara_baza' | 'eroare'

const CARD = 'rounded-card border border-border bg-surface p-3.5 shadow-1'
const LINK = 'font-semibold text-primary underline'
const AJUTOR = () => cn(kitText.helper, 'text-fg-muted')

function Sectiune({ titlu, nota, children }: { titlu: string; nota?: string; children: ReactNode }) {
  return (
    <section aria-label={titlu} className="flex min-w-0 flex-col gap-2">
      <h2 className={cn(kitText.card, 'font-extrabold text-fg')}>{titlu}</h2>
      {nota ? <p className={AJUTOR()}>{nota}</p> : null}
      {children}
    </section>
  )
}

const Gol = ({ children }: { children: ReactNode }) => <p className={cn(CARD, kitText.secondary, 'text-fg-muted')}>{children}</p>

function Lista({ eticheta, nume, valoare, variante }: { eticheta: string; nume: string; valoare: string; variante: string[] }) {
  return (
    <label className="flex min-w-0 flex-col gap-2">
      <span className={cn(kitText.secondary, 'font-semibold text-fg')}>{eticheta}</span>
      <select
        name={nume}
        defaultValue={valoare}
        className={cn('h-touch w-full min-w-0 rounded-control border border-border bg-surface px-3 text-fg', adaptiv.controlFix, kitText.base)}
      >
        <option value="">Toate</option>
        {variante.map((varianta) => (
          <option key={varianta} value={varianta}>
            {varianta === FARA ? 'fără' : varianta}
          </option>
        ))}
      </select>
    </label>
  )
}

function Bifa({ nume, bifat, children }: { nume: string; bifat: boolean; children: ReactNode }) {
  return (
    <label className={cn('flex min-h-touch items-center gap-2.5', adaptiv.control, kitText.secondary)}>
      <input type="checkbox" name={nume} value="1" defaultChecked={bifat} className="size-5 shrink-0 accent-primary" />
      <span>{children}</span>
    </label>
  )
}

function Cifra({ eticheta, valoare }: { eticheta: string; valoare: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className={AJUTOR()}>{eticheta}</dt>
      <dd className={cn(kitText.secondary, 'font-bold text-fg')}>{valoare}</dd>
    </div>
  )
}

/** Pagina de lansare, doar din datele primite (promptul 50): pâlnia, campaniile, conturile, abandonul, feedbackul, erorile. */
export function LansareVizualizare({ filtre, date, stare, cereAcord }: { filtre: Filtre; date: DateLansare; stare: StareLansare; cereAcord: boolean }) {
  const palnie = filtreaza(date.palnie, filtre)
  const conturi = filtreaza(date.conturi, filtre)
  const total = totalPalnie(palnie)

  return (
    <div className="flex min-w-0 flex-col gap-6 pb-8">
      <form method="get" className={cn(CARD, 'grid grid-cols-2 items-end gap-3 lg:grid-cols-4')}>
        <BigInput label="De la" type="date" name="de" defaultValue={filtre.de} />
        <BigInput label="Până la" type="date" name="pana" defaultValue={filtre.pana} />
        <Lista eticheta="Campania" nume="campanie" valoare={filtre.campanie} variante={optiuni(date.palnie, 'campanie')} />
        <Lista eticheta="Reclama" nume="reclama" valoare={filtre.reclama} variante={optiuni(date.palnie, 'continut')} />
        <div className="col-span-2 flex flex-col lg:col-span-3 lg:flex-row lg:gap-6">
          <Bifa nume="test" bifat={filtre.cuTest}>
            Arată conturile de test
          </Bifa>
          <Bifa nume="demo" bifat={filtre.demo}>
            „Unde se opresc” din demo
          </Bifa>
        </div>
        <Button type="submit" variant="primary" size="touch" className="col-span-2 lg:col-span-1">
          Arată
        </Button>
      </form>

      {stare === 'fara_baza' ? (
        <Notice tone="warning" title="După actualizarea bazei de date">
          Migrările promptului 50 nu sunt aplicate: nu e nimic de arătat încă.
        </Notice>
      ) : null}
      {stare === 'eroare' ? <Notice tone="danger" title="Nu am putut citi toate datele. Reîncarcă pagina." /> : null}

      <Sectiune
        titlu="Pâlnia"
        nota={`${cereAcord ? 'Vizitatorii sunt doar cei care au apăsat „Accept” pe banda de numărare, deci sunt mai puțini decât în realitate; conturile sunt toate. ' : ''}Vizitatorii se numără în ziua vizitei, conturile în ziua creării.`}
      >
        <ol className={cn(CARD, 'flex flex-col gap-2.5')}>
          {pasiPalnie(total, cereAcord).map((pas) => {
            const cat = pas.din === null ? null : procent(pas.n, pas.din)
            return (
              <li key={pas.cheie} data-pas={pas.cheie} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className={cn(kitText.secondary, 'min-w-0 text-fg')}>{pas.eticheta}</span>
                  <span className={cn(kitText.secondary, 'shrink-0 text-right font-bold text-fg')}>{pas.n}</span>
                </div>
                {pas.din === null ? null : (
                  <>
                    <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(cat ?? 0, 100)}%` }} />
                    </div>
                    <span className={AJUTOR()}>
                      {cat === null ? 'încă nimeni de numărat' : `${cat}% · ${pas.n} din ${pas.din} ${pas.dinCe}`}
                    </span>
                  </>
                )}
              </li>
            )
          })}
        </ol>
      </Sectiune>

      <Sectiune titlu="Pe campanii">
        {palnie.length === 0 ? <Gol>Nimic în perioada aleasă.</Gol> : null}
        {palnie.map((rand) => (
          <article key={`${rand.sursa}|${rand.campanie}|${rand.continut}`} className={CARD}>
            <h3 className={cn(kitText.secondary, 'break-words font-extrabold text-fg')}>
              {rand.campanie || etichetaSursa(rand.sursa)}
            </h3>
            <p className={cn(AJUTOR(), 'break-words')}>
              {[etichetaSursa(rand.sursa), rand.continut ? `reclama ${rand.continut}` : ''].filter(Boolean).join(' · ')}
            </p>
            <dl className="mt-2 grid grid-cols-3 gap-2 lg:grid-cols-6">
              <Cifra eticheta="Vizitatori" valoare={rand.vizitatori} />
              <Cifra eticheta="Demo pornit" valoare={rand.demo_pornit} />
              <Cifra eticheta="Înreg. începută" valoare={rand.inregistrare_inceputa} />
              <Cifra eticheta="Conturi" valoare={rand.conturi} />
              <Cifra eticheta="Au notat ceva" valoare={rand.prima_inregistrare} />
              <Cifra eticheta="Revenit 2–7" valoare={`${rand.revenit_2_7} din ${rand.pot_2_7}`} />
            </dl>
          </article>
        ))}
      </Sectiune>

      <Sectiune titlu={`Conturi noi (${conturi.length})`}>
        {conturi.length === 0 ? <Gol>Niciun cont nou în perioada aleasă.</Gol> : null}
        {conturi.map((cont) => (
          <article key={cont.user_id} className={CARD}>
            <h3 className={cn(kitText.secondary, 'break-words font-extrabold text-fg')}>{cont.ferma}</h3>
            <p className={cn(AJUTOR(), 'break-words')}>
              {[ziSiOra(cont.creat), cont.localitate, cont.campanie || etichetaSursa(cont.sursa), cont.continut].filter(Boolean).join(' · ')}
            </p>
            <p className={cn(kitText.secondary, 'flex flex-wrap gap-x-4 gap-y-1 break-all py-1')}>
              <a href={`mailto:${cont.email}`} className={LINK}>
                {cont.email}
              </a>
              {cont.telefon ? (
                <a href={`tel:${cont.telefon.replace(/[^+\d]/g, '')}`} className={LINK}>
                  {cont.telefon}
                </a>
              ) : null}
            </p>
            <dl className="mt-1 grid grid-cols-3 gap-2 lg:grid-cols-6">
              <Cifra eticheta="Parcele" valoare={cont.parcele} />
              <Cifra eticheta="Recoltări" valoare={cont.recoltari} />
              <Cifra eticheta="Comenzi" valoare={cont.comenzi} />
              <Cifra eticheta="Tratamente" valoare={cont.tratamente} />
              <Cifra eticheta="Cheltuieli" valoare={cont.cheltuieli} />
              <Cifra eticheta="Ultima intrare" valoare={ziSiOra(cont.ultima_intrare)} />
            </dl>
          </article>
        ))}
      </Sectiune>

      <Sectiune
        titlu={`Unde se opresc · ${filtre.demo ? 'demo' : 'conturi reale'}`}
        nota="Formulare deschise și închise fără salvare. Pe telefon pasul e ecranul, pe desktop secțiunea atinsă ultima."
      >
        {date.formulare.length === 0 ? <Gol>Niciun formular deschis în perioada aleasă.</Gol> : null}
        {date.formulare.map((rand) => (
          <article key={`${rand.formular}|${rand.ecran}`} className={CARD}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className={cn(kitText.secondary, 'min-w-0 break-words font-extrabold text-fg')}>
                {numeFormular(rand.formular)}
                {rand.ecran ? ` · ${rand.ecran}` : ''}
              </h3>
              <span className={cn(kitText.secondary, 'shrink-0 font-bold text-fg')}>{procent(rand.nesalvate, rand.deschise) ?? 0}%</span>
            </div>
            <p className={AJUTOR()}>
              {rand.nesalvate} din {rand.deschise} fără salvare
              {opriri(rand.opriri).length > 0 ? ` · la: ${opriri(rand.opriri).map(([pas, n]) => `${pas} (${n})`).join(', ')}` : ''}
            </p>
          </article>
        ))}
      </Sectiune>

      <Sectiune titlu="Ce ne-au scris">
        {date.feedback.filter((rand) => rand.stare === 'raspuns').length === 0 ? <Gol>Niciun răspuns încă.</Gol> : null}
        {date.feedback
          .filter((rand) => rand.stare === 'raspuns')
          .map((rand) => (
            <article key={rand.user_id} className={CARD}>
              <p className={AJUTOR()}>
                {ziSiOra(rand.creat)} · {rand.ferma}
              </p>
              <p className={cn(kitText.secondary, 'whitespace-pre-wrap break-words py-1 text-fg')}>{rand.mesaj || '(fără text)'}</p>
              <p className={cn(kitText.secondary, 'break-all')}>
                {rand.pot_suna ? (
                  <>
                    Poți suna:{' '}
                    {rand.telefon ? (
                      <a href={`tel:${rand.telefon.replace(/[^+\d]/g, '')}`} className={LINK}>
                        {rand.telefon}
                      </a>
                    ) : (
                      'fără număr'
                    )}
                  </>
                ) : rand.pot_suna === false ? (
                  'Nu vrea telefon'
                ) : null}{' '}
                <a href={`mailto:${rand.email}`} className={LINK}>
                  {rand.email}
                </a>
              </p>
            </article>
          ))}
      </Sectiune>

      <Sectiune titlu="Erori" nota="„De câte ori” = în câte sesiuni a apărut. Se păstrează cel mult 90 de zile.">
        {date.erori.length === 0 ? <Gol>Nicio eroare în perioada aleasă.</Gol> : null}
        {date.erori.map((rand) => (
          <article key={rand.amprenta} className={CARD}>
            <h3 className={cn(kitText.secondary, 'break-words font-extrabold text-fg [overflow-wrap:anywhere]')}>{rand.mesaj}</h3>
            <p className={cn(AJUTOR(), '[overflow-wrap:anywhere]')}>
              {rand.ori} ori · {rand.utilizatori} oameni · ultima {ziSiOra(rand.ultima)}
              {rand.build ? ` · build ${rand.build}` : ''}
            </p>
            <p className={cn(AJUTOR(), '[overflow-wrap:anywhere]')}>
              {[...(rand.pagini ?? []), ...(rand.browsere ?? [])].filter(Boolean).join(' · ')}
            </p>
            {rand.stack ? (
              <details>
                <summary className={cn('flex min-h-touch cursor-pointer items-center', adaptiv.control, kitText.secondary, LINK)}>Detalii tehnice</summary>
                <pre className={cn('max-h-64 overflow-auto whitespace-pre-wrap rounded-control bg-surface-muted p-2 text-fg-muted [overflow-wrap:anywhere]', kitText.helper)}>
                  {rand.stack}
                </pre>
              </details>
            ) : null}
          </article>
        ))}
      </Sectiune>
    </div>
  )
}
