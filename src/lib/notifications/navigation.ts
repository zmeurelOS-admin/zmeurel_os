import { asociatiaActiva } from '@/lib/asociatie/activa'
import type { AssociationRole } from '@/lib/association/auth'
import type { Json } from '@/types/supabase'

/** Input minim pentru destinație (rând DB sau payload notificare). */
export type NotificationNavInput = {
  type: string
  data: Json | null
  entity_type?: string | null
  entity_id?: string | null
}

function asDataRecord(data: Json | null): Record<string, unknown> {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return data as Record<string, unknown>
  }
  return {}
}

/**
 * Destinație navigare după tip notificare, `data` (jsonb) și context utilizator.
 * `associationRole !== null` ⇒ utilizatorul e membru al asociației (orice rol).
 */
export function getNotificationHref(
  notification: NotificationNavInput,
  associationRole: AssociationRole | null,
): string {
  const href = destinatieDupaTip(notification, associationRole)
  // Asociația pe pauză (promptul 47): notificările ei vechi rămân în listă, dar nu duc la o pagină 404.
  if (!asociatiaActiva() && href.startsWith('/asociatie')) return '/notificari'
  return href
}

function destinatieDupaTip(notification: NotificationNavInput, associationRole: AssociationRole | null): string {
  const { type } = notification
  const d = asDataRecord(notification.data)
  const isAssociationMember = associationRole !== null

  switch (type) {
    case 'order_new':
    case 'order_status_changed': {
      const ch = d['channel']
      if (ch === 'association_shop') return '/asociatie/comenzi'
      if (ch === 'farm_shop') return '/comenzi'
      if (isAssociationMember) return '/asociatie/comenzi'
      return '/comenzi'
    }
    case 'product_listed':
    case 'product_unlisted': {
      if (d['navContext'] === 'farmer') return '/produse'
      if (isAssociationMember) return '/asociatie/produse'
      return '/produse'
    }
    case 'producer_approved':
    case 'producer_suspended':
      return '/dashboard'
    case 'offer_new':
      return '/asociatie/oferte'
    case 'offer_approved':
    case 'offer_rejected':
      return '/produse'
    case 'legal_docs_expiring':
    case 'legal_docs_expired':
      return '/settings/ferma/acte'
    case 'weekly_sales_summary':
      return '/notificari'
    case 'butasi_delivery_reminder':
      return '/vanzari-butasi'
    case 'comenzi_maine':
      return '/comenzi'
    case 'tratament_planificat':
      return '/tratamente?fila=planificate'
    case 'magazie_pe_terminate':
      return '/tratamente/magazie'
    case 'capcane_verificare':
      return '/tratamente?tab=capcane'
    case 'plan_tratament':
      return '/tratamente?tab=plan'
    case 'capcane_peste_prag': {
      // Graficul grupului care a trecut de prag.
      const grupId = typeof d['grup_id'] === 'string' && d['grup_id'] ? d['grup_id'] : null
      return grupId ? `/tratamente/capcane/${encodeURIComponent(grupId)}` : '/tratamente?tab=capcane'
    }
    case 'analize_memento':
      // Foaia „Analiza dinainte de cules”, în Acasă.
      return '/dashboard?memento=analize'
    case 'incasari_peste_30':
      // Lista din Comenzi, filtrată pe neîncasatele de peste 30 de zile.
      return '/comenzi?filter=neincasat30'
    case 'incasari_restante': {
      // Un client: fișa lui. Mai mulți (varianta grupată): lista de clienți.
      const clientId = typeof d['client_id'] === 'string' && d['client_id'] ? d['client_id'] : null
      return clientId ? `/clienti?client=${encodeURIComponent(clientId)}` : '/clienti'
    }
    case 'meteo_inghet':
    case 'meteo_grindina':
      return '/dashboard'
    case 'system':
    default:
      return '/dashboard'
  }
}
