import { useState } from "react"
import { StatusBadge } from "hzero"
import { ChevronDown } from "lucide-react"
import { formatRange, pluralize } from "../caterer/catererHelpers"
import { useInPhoneShell } from "@/components/student-phone/phoneShellContext"
import { clearanceTone, formatClearance, formatCurrency } from "../diningBillingHelpers"

/**
 * Students don't see their mess bill for now: the imported semester data is
 * incomplete, so the bill would be wrong. Flip to true once the full bill is in.
 */
export const STUDENT_BILLS_VISIBLE = false

/** The latest mess bill: what's left in big type, the sums underneath, the per-period math on demand. */
const BillCard = ({ billingPeriods = [] }) => {
  const inPhone = useInPhoneShell()
  const [open, setOpen] = useState(false)
  const [bill, ...earlier] = billingPeriods
  if (!bill) return null
  const negative = Number(bill.balance) < 0

  return (
    <section className="sd-card">
      <header className="sd-card__head">
        <h2 className="sd-card__title">Mess bill</h2>
        <StatusBadge status={bill.clearance === "cleared" ? "Nothing due" : formatClearance(bill.clearance)} tone={clearanceTone(bill.clearance)} showDot={!inPhone} />
      </header>
      <p className="sd-card__note">
        {bill.name}
        {bill.startDate ? ` · ${formatRange(bill.startDate, bill.endDate)}` : ""}
      </p>
      <div className="sd-bill__balance" data-negative={negative || undefined}>
        <span className="sd-bill__label">{negative ? "You owe" : "Credit left"}</span>
        <span className="sd-bill__amount">{formatCurrency(Math.abs(Number(bill.balance) || 0))}</span>
      </div>
      <p className="sd-card__note">
        {negative ? "You've been charged more than you paid in. Clear the dues with the dining office." : `What you paid in, minus what's been charged so far.${bill.clearance === "dues" ? "" : " Nothing is due."}`}
      </p>
      <dl className="sd-bill__sums">
        {Number(bill.hcuAmount) > 0 ? (
          <>
            <div>
              <dt>Semester fee</dt>
              <dd>{formatCurrency(bill.instituteAmount)}</dd>
            </div>
            <div>
              <dt>HCU payments</dt>
              <dd>{formatCurrency(bill.hcuAmount)}</dd>
            </div>
          </>
        ) : (
          <div>
            <dt>Paid in</dt>
            <dd>{formatCurrency(bill.allocatedAmount)}</dd>
          </div>
        )}
        <div>
          <dt>Charged so far</dt>
          <dd>{formatCurrency(bill.totalCharged)}</dd>
        </div>
      </dl>
      {bill.payAndEat?.length > 0 && (
        <>
          <p className="sd-card__note">Pay and eat · paid separately, not from the balance above</p>
          <ul className="sd-bill__lines">
            {bill.payAndEat.map((row) => (
              <li key={row.id}>
                <span>
                  {formatRange(row.fromKey, row.toKey)} · {pluralize(row.days, "day")} × {formatCurrency(row.dailyRate)}
                  {row.catererName ? ` · ${row.catererName}` : ""}
                </span>
                <strong>{formatCurrency(row.amount)}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
      {(bill.perPeriod?.length > 0 || earlier.length > 0) && (
        <button type="button" className="sd-link" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
          {open ? "Hide details" : "How is this worked out?"}
          <ChevronDown size={16} aria-hidden="true" className="sd-link__chev" data-open={open || undefined} />
        </button>
      )}
      {open && (
        <ul className="sd-bill__lines">
          {(bill.perPeriod || []).map((row) => {
            // Charged so far for this period; the whole period's bill when it isn't over yet.
            const soFar = row.toDate || row
            const unfinished = soFar.totalDays < row.totalDays
            return (
              <li key={row.periodId}>
                <span>
                  {formatRange(row.startDate, row.endDate)} · {pluralize(soFar.chargeableDays, "day")} × {formatCurrency(row.dailyRate)}
                  {soFar.rebateDays > 0 ? ` (${pluralize(soFar.rebateDays, "away day")} not charged)` : ""}
                  {unfinished ? ` · whole period ${formatCurrency(row.amount)}` : ""}
                </span>
                <strong>{formatCurrency(soFar.amount)}</strong>
              </li>
            )
          })}
          {earlier.map((item) => (
            <li key={item.id}>
              <span>
                {item.name} · {formatClearance(item.clearance)}
              </span>
              <strong>{formatCurrency(item.balance)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default BillCard
