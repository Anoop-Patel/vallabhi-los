import { apiClient } from '@/lib/api-client'
import type {
  ApiResponse,
  ApplicationListQuery,
  CreateApplicationRequest,
  Paginated,
  ReviewDocumentRequest,
  WorkflowActionRequest,
} from '@/types/api'
import type { DocumentType, WorkflowAction } from '@/types/enums'
import type { ApplicationDetail, ApplicationSummary, LoanDocument } from '@/types/models'

/** START_OPS_REVIEW → start-ops-review (URL segment per contract). */
export const actionSlug = (action: WorkflowAction) => action.toLowerCase().replace(/_/g, '-')

export const applicationsApi = {
  list: (query: ApplicationListQuery) =>
    apiClient.get<Paginated<ApplicationSummary>>('/applications', { params: query }).then((r) => r.data),

  get: (id: string) => apiClient.get<ApiResponse<ApplicationDetail>>(`/applications/${id}`).then((r) => r.data.data),

  create: (body: CreateApplicationRequest) =>
    apiClient.post<ApiResponse<ApplicationDetail>>('/applications', body).then((r) => r.data.data),

  performAction: (id: string, action: WorkflowAction, body: WorkflowActionRequest) =>
    apiClient
      .post<ApiResponse<ApplicationDetail>>(`/applications/${id}/actions/${actionSlug(action)}`, body)
      .then((r) => r.data.data),

  uploadDocument: (id: string, docType: DocumentType, file: File, onProgress?: (percent: number) => void) => {
    const form = new FormData()
    form.append('docType', docType)
    form.append('file', file)
    return apiClient
      .post<ApiResponse<LoanDocument>>(`/applications/${id}/documents`, form, {
        onUploadProgress: (event) => {
          if (onProgress && event.total) onProgress(Math.round((event.loaded / event.total) * 100))
        },
      })
      .then((r) => r.data.data)
  },

  reviewDocument: (id: string, docId: string, body: ReviewDocumentRequest) =>
    apiClient.patch<ApiResponse<LoanDocument>>(`/applications/${id}/documents/${docId}`, body).then((r) => r.data.data),

  downloadDocument: (id: string, docId: string) =>
    apiClient.get<Blob>(`/applications/${id}/documents/${docId}/download`, { responseType: 'blob' }).then((r) => r.data),
}
