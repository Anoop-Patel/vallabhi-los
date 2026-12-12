import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { ApiResponse } from '@/types/api'
import type { DashboardPeriod } from '@/types/enums'
import type { DashboardSummary } from '@/types/models'
import { dashboardKeys } from '@/features/applications/queries'

export const dashboardApi = {
  summary: (period: DashboardPeriod) =>
    apiClient.get<ApiResponse<DashboardSummary>>('/dashboard/summary', { params: { period } }).then((r) => r.data.data),
}

export function useDashboardSummary(period: DashboardPeriod = '3M') {
  return useQuery({
    queryKey: dashboardKeys.summaryFor(period),
    queryFn: () => dashboardApi.summary(period),
    placeholderData: keepPreviousData,
  })
}
