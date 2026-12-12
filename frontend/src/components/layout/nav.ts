import { FilePlus2, FolderKanban, LayoutDashboard, Users, type LucideIcon } from 'lucide-react'
import type { Role } from '@/types/enums'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  roles: Role[]
  end?: boolean
}

/** Navigation per role. Mirrors the API permission matrix (contract §6). */
export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['CUSTOMER', 'OPS', 'CREDIT', 'ADMIN'] },
  { to: '/applications', label: 'Applications', icon: FolderKanban, roles: ['OPS', 'CREDIT', 'ADMIN'], end: true },
  { to: '/applications', label: 'My applications', icon: FolderKanban, roles: ['CUSTOMER'], end: true },
  { to: '/applications/new', label: 'Apply for a loan', icon: FilePlus2, roles: ['CUSTOMER'] },
  { to: '/users', label: 'Team & access', icon: Users, roles: ['ADMIN'] },
]
