import { Link, useNavigate } from 'react-router'
import { ChevronRight } from 'lucide-react'
import { PURPOSE_LABEL } from '@/constants/display'
import { formatDateTime, formatINR, formatRelative } from '@/lib/format'
import type { ApplicationSummary } from '@/types/models'
import { StatusBadge } from './status-badge'

/** Table on desktop, stacked cards on mobile. Whole row is clickable; the ID is the real link for keyboard/screen readers. */
export function ApplicationsTable({ rows, showAssignee }: { rows: ApplicationSummary[]; showAssignee: boolean }) {
  const navigate = useNavigate()
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
              <th scope="col" className="px-5 py-3">Application</th>
              <th scope="col" className="px-5 py-3">Applicant</th>
              <th scope="col" className="px-5 py-3 text-right">Amount</th>
              <th scope="col" className="px-5 py-3">Status</th>
              {showAssignee && <th scope="col" className="px-5 py-3">Assigned to</th>}
              <th scope="col" className="px-5 py-3">Updated</th>
              <th scope="col" className="w-10 px-2 py-3"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={() => navigate(`/applications/${row.id}`)}
                className="group cursor-pointer transition-colors hover:bg-slate-50"
              >
                <td className="px-5 py-3.5">
                  <Link
                    to={`/applications/${row.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="font-mono text-sm font-medium text-brand-700 hover:underline"
                  >
                    {row.applicationNo}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500">{PURPOSE_LABEL[row.purpose]}</p>
                </td>
                <td className="px-5 py-3.5 font-medium text-slate-900">{row.applicantName}</td>
                <td className="px-5 py-3.5 text-right">
                  <span className="tabular font-medium text-slate-900">{formatINR(row.loanAmount)}</span>
                  <p className="tabular text-xs text-slate-500">{row.tenureMonths} mo</p>
                </td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={row.status} />
                </td>
                {showAssignee && (
                  <td className="px-5 py-3.5 text-slate-600">
                    {row.assignedCredit?.name ?? row.assignedOps?.name ?? <span className="text-slate-400">Unassigned</span>}
                  </td>
                )}
                <td className="px-5 py-3.5 whitespace-nowrap text-slate-500">
                  <time dateTime={row.updatedAt} title={formatDateTime(row.updatedAt)}>
                    {formatRelative(row.updatedAt)}
                  </time>
                </td>
                <td className="px-2 py-3.5 text-slate-300 group-hover:text-slate-500">
                  <ChevronRight className="size-4" aria-hidden="true" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 md:hidden">
        {rows.map((row) => (
          <li key={row.id}>
            <Link to={`/applications/${row.id}`} className="block px-4 py-4 hover:bg-slate-50">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-medium text-brand-700">{row.applicationNo}</p>
                  <p className="mt-0.5 truncate text-sm font-medium text-slate-900">{row.applicantName}</p>
                </div>
                <p className="tabular text-sm font-semibold text-slate-900">{formatINR(row.loanAmount)}</p>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3">
                <StatusBadge status={row.status} size="sm" />
                <span className="text-xs text-slate-500">{formatRelative(row.updatedAt)}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
