import { zileRecoltareDinAn } from '@/lib/sezon'

/** Rândul de sub cifrele sezonului: fără nicio recoltare anul acesta, nu se inventează o „primă recoltare” (promptul 55). */
export function textInceputSezon(
  todayIso: string,
  start: string | null,
  recoltari: Parameters<typeof zileRecoltareDinAn>[0],
  zi: (iso: string) => string,
): string | null {
  if (!start) return null
  const an = todayIso.slice(0, 4)
  if (zileRecoltareDinAn(recoltari, an, todayIso).length === 0) return `Încă nicio recoltare în ${an}.`
  return `Sezonul de la ${zi(start)} (prima recoltare din an).`
}
