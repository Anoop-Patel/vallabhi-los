import type { ApplicationStatus, Role } from '@/types/enums'

export const LIST_TABS = ['all', 'action', 'review', 'docs', 'approved', 'rejected', 'disbursed'] as const
export type ListTab = (typeof LIST_TABS)[number]

/** Status sets behind each list tab. "action" depends on who is looking. */
export function tabStatuses(tab: ListTab, role: Role): ApplicationStatus[] {
  switch (tab) {
    case 'action':
      return ACTION_STATUSES[role]
    case 'review':
      return ['SUBMITTED', 'UNDER_OPS_REVIEW', 'UNDER_CREDIT_REVIEW']
    case 'docs':
      return ['PENDING_DOCUMENTS']
    case 'approved':
      return ['APPROVED']
    case 'rejected':
      return ['REJECTED']
    case 'disbursed':
      return ['READY_FOR_DISBURSEMENT']
    default:
      return []
  }
}

/** What "Needs action" means per role: the stages where that role moves the application forward. */
export const ACTION_STATUSES: Record<Role, ApplicationStatus[]> = {
  CUSTOMER: ['PENDING_DOCUMENTS'],
  OPS: ['SUBMITTED', 'UNDER_OPS_REVIEW'],
  CREDIT: ['UNDER_CREDIT_REVIEW', 'APPROVED'],
  ADMIN: [],
}

export const TAB_LABEL: Record<ListTab, string> = {
  all: 'All',
  action: 'Needs action',
  review: 'In review',
  docs: 'Pending docs',
  approved: 'Approved',
  rejected: 'Rejected',
  disbursed: 'Disbursed',
}

export function tabsFor(role: Role): ListTab[] {
  return LIST_TABS.filter((t) => t !== 'action' || ACTION_STATUSES[role].length > 0)
}

export const countFor = (statuses: ApplicationStatus[], byStatus: Record<ApplicationStatus, number> | undefined, total: number | undefined) =>
  byStatus ? (statuses.length ? statuses.reduce((sum, s) => sum + byStatus[s], 0) : (total ?? 0)) : undefined

/** Rough position in the journey, for progress rings. */
export const STATUS_PROGRESS: Record<ApplicationStatus, number> = {
  SUBMITTED: 0.15,
  UNDER_OPS_REVIEW: 0.35,
  PENDING_DOCUMENTS: 0.3,
  UNDER_CREDIT_REVIEW: 0.6,
  APPROVED: 0.85,
  READY_FOR_DISBURSEMENT: 1,
  REJECTED: 1,
}
