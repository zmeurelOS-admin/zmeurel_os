'use client'

import { useRouter } from 'next/navigation'

import { ListRow } from '@/components/kit'
import { capcaneText, type GrupCapcane } from '@/lib/capcane/model'
import { dataVerificareUrmatoare } from '@/lib/capcane/scadenta'
import { cuAn } from '@/lib/format-ro'
import { ziCuDataRo } from '@/lib/tratamente/zile'

/** „Mai sunt montate?” (promptul 55): câte un rând pe grup uitat; fișa lui are „Verifică” și „Scoate capcanele”. */
export function CapcaneUitate({ azi, grupuri, numeParcele }: { azi: string; grupuri: readonly GrupCapcane[]; numeParcele: ReadonlyMap<string, string> }) {
  const router = useRouter()
  if (grupuri.length === 0) return null
  return (
    <ul className="space-y-2" aria-label="Capcane neverificate de mult">
      {grupuri.map((grup) => {
        const scadenta = dataVerificareUrmatoare(grup)
        return (
          <li key={grup.id}>
            <ListRow
              avatar={false}
              title="Mai sunt montate?"
              detail={`${numeParcele.get(grup.parcela_id) ?? 'Parcelă'} · ${capcaneText(grup.nr_bucati)} · de verificat din ${cuAn(ziCuDataRo(scadenta), scadenta, azi, '.')}`}
              chevron
              onClick={() => router.push(`/tratamente/capcane/${grup.id}`)}
            />
          </li>
        )
      })}
    </ul>
  )
}
