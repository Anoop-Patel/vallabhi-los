import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { ApiResponse, CreateUserRequest, Paginated, UpdateUserRequest, UserListQuery } from '@/types/api'
import type { User } from '@/types/models'

export const usersApi = {
  list: (query: UserListQuery) => apiClient.get<Paginated<User>>('/users', { params: query }).then((r) => r.data),
  create: (body: CreateUserRequest) => apiClient.post<ApiResponse<User>>('/users', body).then((r) => r.data.data),
  update: (id: string, body: UpdateUserRequest) =>
    apiClient.patch<ApiResponse<User>>(`/users/${id}`, body).then((r) => r.data.data),
}

const userKeys = {
  all: ['users'] as const,
  list: (query: UserListQuery) => [...userKeys.all, 'list', query] as const,
}

export function useUsers(query: UserListQuery) {
  return useQuery({ queryKey: userKeys.list(query), queryFn: () => usersApi.list(query), placeholderData: keepPreviousData })
}

export function useCreateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: usersApi.create,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userKeys.all }),
  })
}

export function useUpdateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateUserRequest }) => usersApi.update(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userKeys.all }),
  })
}
