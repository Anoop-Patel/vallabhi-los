import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/lib/api-error'
import type { ApplicationListQuery, CreateApplicationRequest, ReviewDocumentRequest, WorkflowActionRequest } from '@/types/api'
import type { DashboardPeriod, DocumentType, WorkflowAction } from '@/types/enums'
import type { ApplicationDetail } from '@/types/models'
import { applicationsApi } from './api'

/** Central query-key factory: one place to reason about cache invalidation. */
export const applicationKeys = {
  all: ['applications'] as const,
  lists: () => [...applicationKeys.all, 'list'] as const,
  list: (query: ApplicationListQuery) => [...applicationKeys.lists(), query] as const,
  details: () => [...applicationKeys.all, 'detail'] as const,
  detail: (id: string) => [...applicationKeys.details(), id] as const,
}

export const dashboardKeys = {
  /** Prefix: invalidating it refreshes every period. */
  summary: ['dashboard', 'summary'] as const,
  summaryFor: (period: DashboardPeriod) => [...dashboardKeys.summary, period] as const,
}

export function useApplications(query: ApplicationListQuery) {
  return useQuery({
    queryKey: applicationKeys.list(query),
    queryFn: () => applicationsApi.list(query),
    placeholderData: keepPreviousData,
  })
}

export function useApplication(id: string) {
  return useQuery({
    queryKey: applicationKeys.detail(id),
    queryFn: () => applicationsApi.get(id),
  })
}

/** After any write: refresh lists and dashboard counts; detail is set directly from the response. */
function useInvalidateAfterWrite() {
  const queryClient = useQueryClient()
  return (detail?: ApplicationDetail) => {
    if (detail) queryClient.setQueryData(applicationKeys.detail(detail.id), detail)
    void queryClient.invalidateQueries({ queryKey: applicationKeys.lists() })
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.summary })
  }
}

export function useCreateApplication() {
  const afterWrite = useInvalidateAfterWrite()
  return useMutation({
    mutationFn: (body: CreateApplicationRequest) => applicationsApi.create(body),
    onSuccess: afterWrite,
  })
}

export function useWorkflowAction(id: string) {
  const queryClient = useQueryClient()
  const afterWrite = useInvalidateAfterWrite()
  return useMutation({
    mutationFn: ({ action, body }: { action: WorkflowAction; body: WorkflowActionRequest }) =>
      applicationsApi.performAction(id, action, body),
    onSuccess: afterWrite,
    onError: (error) => {
      // Stale data: someone else moved the application. Fetch the latest state.
      if (error instanceof ApiError && (error.code === 'VERSION_CONFLICT' || error.code === 'INVALID_TRANSITION')) {
        void queryClient.invalidateQueries({ queryKey: applicationKeys.detail(id) })
      }
    },
  })
}

export function useUploadDocument(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ docType, file, onProgress }: { docType: DocumentType; file: File; onProgress?: (p: number) => void }) =>
      applicationsApi.uploadDocument(id, docType, file, onProgress),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: applicationKeys.detail(id) }),
  })
}

export function useReviewDocument(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ docId, body }: { docId: string; body: ReviewDocumentRequest }) =>
      applicationsApi.reviewDocument(id, docId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: applicationKeys.detail(id) }),
  })
}
