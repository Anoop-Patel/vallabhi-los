import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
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

/**
 * Everything the Team views need: every staff account (small set) plus customer totals.
 * Customers are counted, not listed, because there can be many of them.
 */
export function useTeamDirectory() {
  const results = useQueries({
    queries: [
      { queryKey: userKeys.list({ role: 'ADMIN', pageSize: 50 }), queryFn: () => usersApi.list({ role: 'ADMIN', pageSize: 50 }) },
      { queryKey: userKeys.list({ role: 'OPS', pageSize: 50 }), queryFn: () => usersApi.list({ role: 'OPS', pageSize: 50 }) },
      { queryKey: userKeys.list({ role: 'CREDIT', pageSize: 50 }), queryFn: () => usersApi.list({ role: 'CREDIT', pageSize: 50 }) },
      { queryKey: userKeys.list({ role: 'CUSTOMER', pageSize: 1 }), queryFn: () => usersApi.list({ role: 'CUSTOMER', pageSize: 1 }) },
      {
        queryKey: userKeys.list({ role: 'CUSTOMER', isActive: true, pageSize: 1 }),
        queryFn: () => usersApi.list({ role: 'CUSTOMER', isActive: true, pageSize: 1 }),
      },
    ],
  })
  const [admins, ops, credit, customers, activeCustomers] = results
  const isPending = results.some((r) => r.isPending)
  const error = results.find((r) => r.error)?.error ?? null
  return {
    isPending,
    error,
    refetch: () => results.forEach((r) => void r.refetch()),
    staff: { ADMIN: admins.data?.data ?? [], OPS: ops.data?.data ?? [], CREDIT: credit.data?.data ?? [] },
    customers: { total: customers.data?.meta.total ?? 0, active: activeCustomers.data?.meta.total ?? 0 },
  }
}
