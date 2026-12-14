import type { User, UserRef } from '../../domain/models.js'
import type { User as UserRow } from '../../generated/prisma/client.js'

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  }
}

export function toUserRef(row: Pick<UserRow, 'id' | 'name' | 'role'>): UserRef
export function toUserRef(row: Pick<UserRow, 'id' | 'name' | 'role'> | null | undefined): UserRef | null
export function toUserRef(row: Pick<UserRow, 'id' | 'name' | 'role'> | null | undefined): UserRef | null {
  return row ? { id: row.id, name: row.name, role: row.role } : null
}

/** Prisma `select` for an embedded UserRef. */
export const userRefSelect = { id: true, name: true, role: true } as const
