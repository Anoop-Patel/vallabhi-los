import { apiClient } from '@/lib/api-client'
import type { ApiResponse, AuthResult, LoginRequest, RegisterRequest } from '@/types/api'
import type { User } from '@/types/models'

export const authApi = {
  login: (body: LoginRequest) => apiClient.post<ApiResponse<AuthResult>>('/auth/login', body).then((r) => r.data.data),
  register: (body: RegisterRequest) => apiClient.post<ApiResponse<AuthResult>>('/auth/register', body).then((r) => r.data.data),
  me: () => apiClient.get<ApiResponse<User>>('/auth/me').then((r) => r.data.data),
}
