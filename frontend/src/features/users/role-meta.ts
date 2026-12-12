import { FileSearch, Scale, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react'
import type { TileTone } from '@/components/ui/icon-tile'
import type { CoverageTone } from '@/components/ui/stat-cards'
import type { Role } from '@/types/enums'

export const ROLE_META: Record<Role, { department: string; icon: LucideIcon; tone: TileTone & CoverageTone; summary: string }> = {
  ADMIN: { department: 'Administration', icon: ShieldCheck, tone: 'violet', summary: 'Manages staff accounts and access. Sees every application, read-only.' },
  OPS: { department: 'Operations', icon: FileSearch, tone: 'blue', summary: 'Verifies KYC and documents, requests what is missing and forwards to credit.' },
  CREDIT: { department: 'Credit', icon: Scale, tone: 'teal', summary: 'Assesses risk, approves or rejects, and hands approved loans over for disbursement.' },
  CUSTOMER: { department: 'Customers', icon: UserRound, tone: 'slate', summary: 'Applies for loans, uploads documents and tracks progress. Self-registered.' },
}

/** Display order: top of the hierarchy first. */
export const DEPARTMENT_ORDER: Role[] = ['ADMIN', 'OPS', 'CREDIT', 'CUSTOMER']

export type Access = true | false | string

/** Mirrors the API permission matrix (contract §6). The API enforces it; this is documentation. */
export const PERMISSION_MATRIX: { group: string; rows: { capability: string; access: Record<Role, Access> }[] }[] = [
  {
    group: 'Applications',
    rows: [
      { capability: 'Submit a loan application', access: { CUSTOMER: 'One open at a time', OPS: false, CREDIT: false, ADMIN: false } },
      { capability: 'View applications & history', access: { CUSTOMER: 'Own only', OPS: true, CREDIT: true, ADMIN: 'Read-only' } },
      { capability: 'View dashboard', access: { CUSTOMER: 'Own scope', OPS: true, CREDIT: true, ADMIN: true } },
    ],
  },
  {
    group: 'Documents',
    rows: [
      { capability: 'Upload documents', access: { CUSTOMER: 'Own only', OPS: false, CREDIT: false, ADMIN: false } },
      { capability: 'View / download documents', access: { CUSTOMER: 'Own only', OPS: true, CREDIT: true, ADMIN: true } },
      { capability: 'Verify or reject a document', access: { CUSTOMER: false, OPS: 'Assigned', CREDIT: false, ADMIN: false } },
    ],
  },
  {
    group: 'Workflow',
    rows: [
      { capability: 'Start operations review', access: { CUSTOMER: false, OPS: true, CREDIT: false, ADMIN: false } },
      { capability: 'Request documents', access: { CUSTOMER: false, OPS: 'Assigned', CREDIT: false, ADMIN: false } },
      { capability: 'Resubmit documents', access: { CUSTOMER: 'Own only', OPS: false, CREDIT: false, ADMIN: false } },
      { capability: 'Forward to credit', access: { CUSTOMER: false, OPS: 'Assigned', CREDIT: false, ADMIN: false } },
      { capability: 'Approve or reject', access: { CUSTOMER: false, OPS: false, CREDIT: true, ADMIN: false } },
      { capability: 'Mark ready for disbursement', access: { CUSTOMER: false, OPS: false, CREDIT: true, ADMIN: false } },
    ],
  },
  {
    group: 'Administration',
    rows: [{ capability: 'Create users, change roles, deactivate', access: { CUSTOMER: false, OPS: false, CREDIT: false, ADMIN: true } }],
  },
]

/** Gradient tile, glow and ring colours per role, shared by the department and role cards. */
export const ROLE_ACCENT: Record<Role, { ring: string; tile: string; glow: string }> = {
  ADMIN: { ring: 'var(--color-violet-500)', tile: 'from-violet-500 to-violet-700', glow: 'bg-violet-200/50' },
  OPS: { ring: 'var(--color-blue-500)', tile: 'from-blue-500 to-blue-700', glow: 'bg-blue-200/50' },
  CREDIT: { ring: 'var(--color-teal-500)', tile: 'from-teal-500 to-teal-700', glow: 'bg-teal-200/50' },
  CUSTOMER: { ring: 'var(--color-slate-600)', tile: 'from-slate-600 to-slate-900', glow: 'bg-slate-200/60' },
}
