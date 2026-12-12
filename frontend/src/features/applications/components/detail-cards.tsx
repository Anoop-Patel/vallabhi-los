import { BadgeIndianRupee, Briefcase, Gauge, Gavel, UserRound } from 'lucide-react'
import { Card, CardBody, CardHeader, DescriptionList } from '@/components/ui/card'
import { IconTile } from '@/components/ui/icon-tile'
import { EMPLOYMENT_LABEL, PURPOSE_LABEL } from '@/constants/display'
import { cn } from '@/lib/cn'
import { calculateEmi, formatDate, formatDateTime, formatINR, formatMonths } from '@/lib/format'
import { ageOn } from '@/schemas'
import type { ApplicationDetail, CreditCheck, CreditDecision } from '@/types/models'

export function ApplicantCard({ application }: { application: ApplicationDetail }) {
  const { applicant } = application
  const address = [applicant.address.line1, applicant.address.line2, applicant.address.city, applicant.address.state, applicant.address.pincode]
    .filter(Boolean)
    .join(', ')
  return (
    <Card>
      <CardHeader title="Applicant" eyebrow="KYC" icon={<IconTile icon={UserRound} tone="blue" />} />
      <CardBody>
        <DescriptionList
          items={[
            { label: 'Full name', value: applicant.fullName },
            { label: 'Date of birth', value: `${formatDate(applicant.dateOfBirth)} (${ageOn(applicant.dateOfBirth)} yrs)` },
            { label: 'PAN', value: <span className="font-mono">{applicant.pan}</span> },
            { label: 'Mobile', value: applicant.phone },
            { label: 'Email', value: applicant.email },
            { label: 'Address', value: address, wide: true },
          ]}
        />
      </CardBody>
    </Card>
  )
}

export function EmploymentCard({ application }: { application: ApplicationDetail }) {
  const { applicant, loan } = application
  // Fixed obligation to income ratio estimate at an indicative 12% rate.
  const emi = calculateEmi(loan.amount, 12, loan.tenureMonths)
  const foir = Math.round((emi / applicant.monthlyIncome) * 100)
  return (
    <Card>
      <CardHeader title="Employment & income" eyebrow="Affordability" icon={<IconTile icon={Briefcase} tone="violet" />} />
      <CardBody>
        <DescriptionList
          items={[
            { label: 'Employment', value: EMPLOYMENT_LABEL[applicant.employmentType] },
            { label: 'Employer', value: applicant.employerName || '—' },
            { label: 'Monthly income', value: <span className="tabular">{formatINR(applicant.monthlyIncome)}</span> },
            {
              label: 'EMI to income',
              value: (
                <span className={cn('tabular', foir > 50 ? 'text-rose-700' : foir > 40 ? 'text-amber-700' : 'text-emerald-700')}>
                  ~{foir}% <span className="text-xs text-slate-500">(at 12% p.a.)</span>
                </span>
              ),
            },
          ]}
        />
      </CardBody>
    </Card>
  )
}

export function LoanCard({ application }: { application: ApplicationDetail }) {
  const { loan, decision } = application
  return (
    <Card>
      <CardHeader title="Loan request" eyebrow="Request" icon={<IconTile icon={BadgeIndianRupee} tone="brand" />} />
      <CardBody>
        <p className="tabular text-3xl font-semibold tracking-tight text-slate-900">{formatINR(loan.amount)}</p>
        <p className="mt-1 text-sm text-slate-500">
          {formatMonths(loan.tenureMonths)} · {PURPOSE_LABEL[loan.purpose]}
        </p>
        <div className="mt-4 rounded-xl bg-slate-50 px-3.5 py-3 text-sm">
          <span className="text-slate-500">Indicative EMI at 12% p.a.: </span>
          <span className="tabular font-medium text-slate-900">{formatINR(calculateEmi(loan.amount, 12, loan.tenureMonths))}</span>
        </div>
        {decision?.outcome === 'APPROVED' && decision.sanctionedAmount && decision.interestRate && (
          <div className="mt-2 rounded-xl bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900">
            Sanctioned <span className="tabular font-semibold">{formatINR(decision.sanctionedAmount)}</span> at{' '}
            <span className="tabular font-semibold">{decision.interestRate}%</span> · EMI{' '}
            <span className="tabular font-semibold">
              {formatINR(calculateEmi(decision.sanctionedAmount, decision.interestRate, loan.tenureMonths))}
            </span>
          </div>
        )}
      </CardBody>
    </Card>
  )
}

export function DecisionCard({ decision }: { decision: CreditDecision }) {
  const approved = decision.outcome === 'APPROVED'
  return (
    <Card className={approved ? 'ring-1 ring-emerald-200' : 'ring-1 ring-rose-200'}>
      <CardHeader
        title={approved ? 'Credit decision: Approved' : 'Credit decision: Rejected'}
        eyebrow="Decision"
        icon={<IconTile icon={Gavel} tone={approved ? 'emerald' : 'rose'} />}
        description={`${decision.decidedBy.name} · ${formatDateTime(decision.decidedAt)}`}
      />
      <CardBody className="space-y-3">
        {approved && (
          <DescriptionList
            items={[
              { label: 'Sanctioned amount', value: <span className="tabular">{formatINR(decision.sanctionedAmount)}</span> },
              { label: 'Interest rate', value: <span className="tabular">{decision.interestRate}% p.a.</span> },
            ]}
          />
        )}
        <div>
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{approved ? 'Remarks' : 'Reason'}</p>
          <p className="mt-1 text-sm text-slate-800">{decision.remarks}</p>
        </div>
      </CardBody>
    </Card>
  )
}

function scoreBand(score: number): { label: string; className: string } {
  if (score >= 750) return { label: 'Excellent', className: 'text-emerald-700' }
  if (score >= 700) return { label: 'Good', className: 'text-emerald-700' }
  if (score >= 650) return { label: 'Fair', className: 'text-amber-700' }
  return { label: 'Poor', className: 'text-rose-700' }
}

export function CreditCheckCard({ creditCheck }: { creditCheck: CreditCheck }) {
  const band = scoreBand(creditCheck.score)
  const pct = ((creditCheck.score - 300) / 600) * 100
  return (
    <Card>
      <CardHeader
        title="Bureau check"
        eyebrow="Bureau"
        icon={<IconTile icon={Gauge} tone="amber" />}
        description={`Simulated bureau · ${formatDateTime(creditCheck.fetchedAt)}`}
      />
      <CardBody>
        <div className="flex items-baseline gap-2">
          <span className="tabular text-3xl font-semibold text-slate-900">{creditCheck.score}</span>
          <span className={cn('text-sm font-medium', band.className)}>{band.label}</span>
        </div>
        <div
          className="mt-3 h-2 rounded-full bg-gradient-to-r from-rose-200 via-amber-200 to-emerald-300"
          role="meter"
          aria-valuemin={300}
          aria-valuemax={900}
          aria-valuenow={creditCheck.score}
          aria-label="Credit score"
        >
          <div className="relative h-full" style={{ width: `${pct}%` }}>
            <span className="absolute -top-1 right-0 size-4 translate-x-1/2 rounded-full border-2 border-white bg-slate-900 shadow" />
          </div>
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
          <span>300</span>
          <span>900</span>
        </div>
      </CardBody>
    </Card>
  )
}
