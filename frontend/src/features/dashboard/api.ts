import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { ApiResponse } from '@/types/api'
import type { DashboardSummary } from '@/types/models'
import { dashboardKeys } from '@/features/applications/queries'

export const dashboardApi = {
  summary: () => apiClient.get<ApiResponse<DashboardSummary>>('/dashboard/summary').then((r) => r.data.data),
}

export function useDashboardSummary() {
  return useQuery({ queryKey: dashboardKeys.summary, queryFn: dashboardApi.summary })
}
