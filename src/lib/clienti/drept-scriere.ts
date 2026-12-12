import { accessLevelForModule, type FarmMemberModuleAccess } from '@/lib/farm-members/access'

/**
 * Cine scrie în Clienți (promptul 46): proprietarul sau operatorul cu „Scrie” acolo, regula din baza de date. Fără
 * drept, „Client nou”, „Salvează în Clienți” și „Salvează locația” nu apar în Comenzi și Livrări.
 */
export function poateScrieClienti(
  memberRole: 'operator' | null | undefined,
  memberAccess: FarmMemberModuleAccess[] | undefined,
): boolean {
  return memberRole !== 'operator' || accessLevelForModule(memberAccess ?? [], 'clienti') === 'write'
}
