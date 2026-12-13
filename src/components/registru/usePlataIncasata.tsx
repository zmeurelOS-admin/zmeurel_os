'use client'

import { useState } from 'react'
import { ReceiptText } from 'lucide-react'

import { useDashboardAuth } from '@/components/app/DashboardAuthContext'
import { Button } from '@/components/kit'
import { FARA_NOTA, textNota, type MetodaPlata, type NotaPlata } from '@/lib/rapoarte/registru'
import { useSchemaFeatures } from '@/lib/schema-features'
import { noteazaIncasare } from '@/lib/supabase/queries/registru'
import { toast } from '@/lib/ui/toast'

import { CampuriDocument, PlatitCu } from './CampuriPlata'
import { retineMetoda, ultimaMetoda } from './ultima-metoda'

/** Rândul restrâns „+ Plata și documentul”, deschis pe loc. */
function RandPlata({ nota, onChange }: { nota: NotaPlata; onChange: (nota: NotaPlata) => void }) {
  const [deschis, setDeschis] = useState(false)
  const text = textNota(nota)
  if (!deschis) {
    return (
      <Button
        type="button"
        variant="quiet"
        size="touch"
        className="w-full min-w-0 px-2"
        aria-label={text ? `Plata și documentul: ${text}. Schimbă` : 'Adaugă cum a plătit și documentul (opțional)'}
        onClick={() => setDeschis(true)}
      >
        <ReceiptText aria-hidden />
        <span className="truncate">{text || '+ Plata și documentul'}</span>
      </Button>
    )
  }
  return (
    <div className="space-y-3">
      <PlatitCu eticheta="A plătit" value={nota.metoda} onChange={(metoda) => onChange({ ...nota, metoda })} />
      <CampuriDocument value={{ tip: nota.documentTip, nr: nota.documentNr }} onChange={(document) => onChange({ ...nota, documentTip: document.tip, documentNr: document.nr })} />
    </div>
  )
}

/**
 * Metoda și documentul unei încasări, pentru Registrul de încasări și plăți (promptul 43): doar proprietarul și doar
 * după migrare; altfel `campuri` și `doarMetoda` sunt `null`, iar `metoda` e `null`. `cheie` = încasarea de pe ecran:
 * la alta, câmpurile pornesc de la ultima metodă folosită și fără document.
 */
export function usePlataIncasata(cheie: string | null) {
  const { userId, memberRole } = useDashboardAuth()
  const { registruIncasari } = useSchemaFeatures()
  const activ = registruIncasari && memberRole !== 'operator'
  const [scrisa, setScrisa] = useState<{ cheie: string | null; nota: NotaPlata } | null>(null)
  const nota: NotaPlata = !activ ? FARA_NOTA : scrisa && scrisa.cheie === cheie ? scrisa.nota : { ...FARA_NOTA, metoda: ultimaMetoda(userId) }
  const scrie = (noua: NotaPlata) => setScrisa({ cheie, nota: noua })

  /** După ce banii s-au notat: ține minte metoda și pune documentul. Nu aruncă: banii sunt deja scriși. */
  const dupaIncasare = async (incasare: { sursa: 'vanzare' | 'butasi'; sursaId: string; data: string }) => {
    if (!activ) return
    retineMetoda(userId, nota.metoda)
    setScrisa(null)
    if (!nota.documentTip && !nota.documentNr.trim()) return
    try {
      await noteazaIncasare({ ...incasare, ...nota })
    } catch {
      toast.error('Banii s-au notat, documentul nu. Pune-l din Rapoarte → Registrul de încasări și plăți.')
    }
  }

  return {
    metoda: nota.metoda,
    campuri: activ ? <RandPlata key={cheie} nota={nota} onChange={scrie} /> : null,
    doarMetoda: activ ? <PlatitCu eticheta="A plătit" value={nota.metoda} onChange={(metoda: MetodaPlata | null) => scrie({ ...nota, metoda })} /> : null,
    dupaIncasare,
  }
}
