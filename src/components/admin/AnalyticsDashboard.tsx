import { AdminAnalyticsDashboardView } from '@/components/admin/analytics/AdminAnalyticsDashboardView'
import { loadAnalyticsDashboardData } from '@/lib/admin/analytics-dashboard-data'
import type { AnalyticsDashboardParams } from '@/lib/admin/analytics-dashboard-data'
import { getSupabaseAdmin } from '@/lib/supabase/admin'

export type { AnalyticsDashboardParams }

export async function AnalyticsDashboard({ filters }: { filters: AnalyticsDashboardParams }) {
  // Doar citește: metricile zilnice le scrie cronul de noapte (promptul 52), nu deschiderea paginii.
  const data = await loadAnalyticsDashboardData(getSupabaseAdmin(), filters)
  return <AdminAnalyticsDashboardView data={data} params={filters} />
}
