/**
 * Mementoul „Verifică capcanele” din verificarea de dimineață (`/api/cron/notificari-dimineata`, fără cron nou):
 * în ziua în care un grup ajunge la `data_urmatoarea_verificare` (și după, până se face verificarea), cu
 * „Schimbă atractantul” în același mesaj când e scadent. Primesc proprietarul și operatorii activi cu „Scrie” pe
 * Tratamente (`destinatariMementoCapcane`); push-ul trece prin comutatorul „Verifică capcanele” și liniștea 22–6
 * (`createNotification` → `permitePush`). Funcții pure.
 *
 * Capcane uitate (promptul 55): după 30 de zile de la verificarea scadentă, mementoul zilnic se oprește; în ziua 30
 * pleacă o singură întrebare, „Mai sunt montate?”, apoi nimic pe telefon. O verificare nouă repornește ciclul.
 */
import { TIPURI_ZILNICE, zileIntre, type NotificareZilnica } from '@/lib/notifications/zilnice/common'

import { capcaneText, totalBucati, type GrupCapcane } from './model'
import { atractantScadent, dataVerificareUrmatoare, verificareScadenta } from './scadenta'

export const TIP_MEMENTO_CAPCANE = TIPURI_ZILNICE.capcane_verificare
export const TIP_ALERTA_CAPCANE = TIPURI_ZILNICE.capcane_peste_prag

export const LINK_CAPCANE = '/tratamente?tab=capcane'

export const ZILE_CAPCANE_UITATE = 30

/** De câte zile e restantă verificarea grupului montat, sau `null` dacă nu e scadentă. */
function zileRestante(grup: GrupCapcane, azi: string): number | null {
  return verificareScadenta(grup, azi) ? (zileIntre(dataVerificareUrmatoare(grup), azi) ?? 0) : null
}

/** Grupurile montate și neverificate de 30 de zile sau mai mult de la scadență. */
export function capcaneUitate(grupuri: ReadonlyArray<GrupCapcane>, azi: string): GrupCapcane[] {
  return grupuri.filter((grup) => (zileRestante(grup, azi) ?? 0) >= ZILE_CAPCANE_UITATE)
}

/** Grupurile de verificat azi (fără cele uitate) și câte capcane au atractantul scadent. */
export function capcaneDeVerificat(grupuri: ReadonlyArray<GrupCapcane>, azi: string): { grupuri: GrupCapcane[]; capcane: number; atractant: number } {
  const uitate = new Set(capcaneUitate(grupuri, azi))
  const vii = grupuri.filter((grup) => !uitate.has(grup))
  const scadente = vii.filter((grup) => verificareScadenta(grup, azi))
  const atractant = totalBucati(vii.filter((grup) => atractantScadent(grup, azi)))
  return { grupuri: scadente, capcane: totalBucati(scadente), atractant }
}

/** „Atractantul se schimbă azi la 2.” (sau nimic). */
export function textAtractant(capcane: number): string | null {
  if (capcane <= 0) return null
  return `Atractantul se schimbă azi la ${capcane}.`
}

/** Titlul cardului și al notificării: „Verificare azi · 6 capcane”. */
export function titluVerificare(capcane: number): string {
  return `Verificare azi · ${capcaneText(capcane)}`
}

/**
 * Notificarea pentru un utilizator, sau `null` dacă nu e nimic de verificat. Cheia (`capcane:<fermă>:<zi>:<user>`)
 * e pe utilizator: același memento nu pleacă de două ori aceluiași om, dar pleacă fiecăruia.
 */
export function notificareMementoCapcane(input: {
  tenantId: string
  userId: string
  azi: string
  grupuri: ReadonlyArray<GrupCapcane>
  numeParcele: ReadonlyMap<string, string>
}): NotificareZilnica | null {
  const deVerificat = capcaneDeVerificat(input.grupuri, input.azi)
  if (deVerificat.grupuri.length === 0) return null
  const parcele = [...new Set(deVerificat.grupuri.map((grup) => input.numeParcele.get(grup.parcela_id) ?? 'Parcelă'))]
  const parceleText = parcele.length > 3 ? `${parcele.slice(0, 3).join(', ')} și încă ${parcele.length - 3}` : parcele.join(', ')
  const atractant = textAtractant(deVerificat.atractant)
  return {
    tenantId: input.tenantId,
    type: TIP_MEMENTO_CAPCANE,
    title: `Verifică capcanele · ${capcaneText(deVerificat.capcane)}`,
    body: `${parceleText}.${atractant ? ` ${atractant}` : ''}`,
    reminderKey: `capcane:${input.tenantId}:${input.azi}:${input.userId}`,
    data: { zi: input.azi, grup_ids: deVerificat.grupuri.map((grup) => grup.id), capcane: deVerificat.capcane, atractant: deVerificat.atractant },
    entityType: 'capcane',
    entityId: null,
  }
}

/** „Maravilla 1, Delniwa și încă 2” */
export function textParceleCapcane(grupuri: ReadonlyArray<GrupCapcane>, numeParcele: ReadonlyMap<string, string>): string {
  const parcele = [...new Set(grupuri.map((grup) => numeParcele.get(grup.parcela_id) ?? 'Parcelă'))]
  return parcele.length > 3 ? `${parcele.slice(0, 3).join(', ')} și încă ${parcele.length - 3}` : parcele.join(', ')
}

/** Întrebarea din ziua 30, sau `null` dacă niciun grup nu e fix în ziua aceea. */
export function notificareCapcaneUitate(input: {
  tenantId: string
  userId: string
  azi: string
  grupuri: ReadonlyArray<GrupCapcane>
  numeParcele: ReadonlyMap<string, string>
}): NotificareZilnica | null {
  const azi30 = input.grupuri.filter((grup) => zileRestante(grup, input.azi) === ZILE_CAPCANE_UITATE)
  if (azi30.length === 0) return null
  return {
    tenantId: input.tenantId,
    type: TIP_MEMENTO_CAPCANE,
    title: 'Mai sunt montate?',
    body: `${textParceleCapcane(azi30, input.numeParcele)}: ${capcaneText(totalBucati(azi30))} neverificate de o lună. Verifică-le sau scoate-le; nu mai trimit mementouri.`,
    reminderKey: `capcane-uitate:${input.tenantId}:${input.azi}:${input.userId}`,
    data: { zi: input.azi, grup_ids: azi30.map((grup) => grup.id), capcane: totalBucati(azi30), atractant: 0 },
    entityType: 'capcane',
    entityId: null,
  }
}
