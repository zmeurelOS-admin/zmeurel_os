'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { BigInput, BigTextarea, Button, Notice, kitTextAdaptiv as kitText } from '@/components/kit'
import { esteEmailDemo } from '@/lib/auth/domenii-ascunse'
import { telefonDinProfil, trebuieIntrebat, trimiteFeedback, type RaspunsFeedback } from '@/lib/supabase/queries/feedback'
import { toast } from '@/lib/ui/toast'
import { cn } from '@/lib/utils'

/**
 * „Ce te-a încurcat până acum?” (promptul 50): card în Acasă, o singură dată pe cont. „Gata” și „Nu acum” îl închid
 * definitiv, pe orice dispozitiv, fiindcă răspunsul stă în bază. Nu în demo și nu la superadmin.
 */
export function IntrebareFeedback({ proprietar }: { proprietar: boolean }) {
  const { userId, email, isSuperAdmin } = useDashboardAuth()
  const posibil = proprietar && Boolean(userId) && !isSuperAdmin && !esteEmailDemo(email)

  const [inchis, setInchis] = useState(false)
  const [mesaj, setMesaj] = useState('')
  const [potSuna, setPotSuna] = useState<boolean | null>(null)
  /** `null` = omul n-a umblat la câmp: se arată numărul din profil. */
  const [telefon, setTelefon] = useState<string | null>(null)
  const [seSalveaza, setSeSalveaza] = useState(false)
  const [eroare, setEroare] = useState(false)

  const intrebare = useQuery({ queryKey: ['feedback', 'intreaba', userId], queryFn: trebuieIntrebat, enabled: posibil, staleTime: Infinity })
  const profil = useQuery({
    queryKey: ['feedback', 'telefon', userId],
    queryFn: () => telefonDinProfil(userId as string),
    enabled: posibil && potSuna === true,
    staleTime: Infinity,
  })

  if (!posibil || inchis || intrebare.data !== true) return null

  const numar = telefon ?? profil.data ?? ''

  const trimite = async (raspuns: RaspunsFeedback) => {
    setSeSalveaza(true)
    setEroare(false)
    try {
      await trimiteFeedback(userId as string, raspuns)
      setInchis(true)
      if (raspuns.stare === 'raspuns') toast.success('Mulțumim! Am primit.')
    } catch {
      // Textul rămâne în câmp, ca să poată fi trimis din nou.
      setEroare(true)
    } finally {
      setSeSalveaza(false)
    }
  }

  return (
    <section aria-labelledby="intrebare-feedback-titlu" data-testid="intrebare-feedback" className="space-y-3 rounded-card border border-border bg-surface p-3.5 shadow-1">
      <h2 id="intrebare-feedback-titlu" className={cn(kitText.card, 'font-extrabold text-fg')}>
        Ce te-a încurcat până acum?
      </h2>
      <BigTextarea aria-label="Ce te-a încurcat" value={mesaj} maxLength={1000} rows={3} placeholder="Scrie pe scurt" onChange={(event) => setMesaj(event.target.value)} />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Pot să te sun?">
        <span className={cn(kitText.secondary, 'mr-1 font-semibold text-fg')}>Pot să te sun?</span>
        {([true, false] as const).map((da) => (
          <Button
            key={String(da)}
            type="button"
            variant="neutral"
            size="touch"
            className={cn('min-w-20', potSuna === da && 'border-primary bg-primary-soft text-primary')}
            aria-pressed={potSuna === da}
            onClick={() => setPotSuna(da)}
          >
            {da ? 'Da' : 'Nu'}
          </Button>
        ))}
      </div>
      {potSuna ? (
        <BigInput label="Numărul tău" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={numar} onChange={(event) => setTelefon(event.target.value)} />
      ) : null}
      {eroare ? <Notice tone="danger" title="Nu am putut trimite. Încearcă din nou." /> : null}
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="neutral" size="touch" disabled={seSalveaza} onClick={() => void trimite({ stare: 'nu_acum' })}>
          Nu acum
        </Button>
        <Button
          type="button"
          variant="primary"
          size="touch"
          loading={seSalveaza}
          disabled={!mesaj.trim() && potSuna === null}
          onClick={() => void trimite({ stare: 'raspuns', mesaj, potSuna, telefon: numar })}
        >
          Gata
        </Button>
      </div>
    </section>
  )
}
