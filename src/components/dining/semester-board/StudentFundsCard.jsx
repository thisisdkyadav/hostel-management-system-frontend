import { useQuery } from "@tanstack/react-query"
import { Button } from "hzero"
import { Sheet, Wallet } from "lucide-react"
import { adminApi } from "@/service"
import { Photo } from "@/components/dining/rebate-board/RebateCard"
import { formatWhen, rangeText, shortDate, toKey } from "@/components/dining/rebate-board/rebateBoardHelpers"
import { fundLabel } from "@/components/dining/diningBillingHelpers"
import { money, usedShare } from "./semesterBoardHelpers"

const FundHistory = ({ semesterId, studentUserId }) => {
  const history = useQuery({
    queryKey: ["dining-fund-history", semesterId, studentUserId],
    queryFn: () => adminApi.getBillingAccountHistory(semesterId, studentUserId),
    staleTime: 30_000,
  })
  const rows = history.data?.adjustments || []
  if (history.isLoading) return <p className="sb-quiet">Loading…</p>
  if (history.isError) return <p className="sb-quiet">Couldn&apos;t load the fund history.</p>
  if (!rows.length) return <p className="sb-quiet">No fund changes yet.</p>
  return (
    <ul className="sb-history">
      {rows.map((row, index) => (
        <li key={`${row.performedAt}-${index}`} data-tone={row.mode === "deduct" ? "bad" : row.mode === "set" ? "info" : "ok"}>
          <span className="sb-history__amount">
            {row.mode === "set" ? "Set to " : row.mode === "deduct" ? "− " : "+ "}
            {money(row.amount)}
          </span>
          <span className="sb-history__what">
            <b>{fundLabel(row.fund)}</b>
            {[row.reference, row.paidOn ? `paid ${shortDate(toKey(row.paidOn))}` : "", row.note].filter(Boolean).map((text) => (
              <span key={text}> · {text}</span>
            ))}
          </span>
          <small>
            {row.performedBy ? `${row.performedBy} · ` : ""}
            {formatWhen(row.performedAt)}
          </small>
        </li>
      ))}
    </ul>
  )
}

/** One dining period's bill as a row: who, where, the day sum and the money. */
const LedgerRow = ({ row, today }) => {
  const from = toKey(row.startDate)
  const to = toKey(row.endDate)
  const running = today >= from && today <= to
  const upcoming = today < from
  return (
    <tr data-now={running || undefined} data-upcoming={upcoming || undefined}>
      <th scope="row">
        {rangeText(from, to)}
        <small>₹{row.dailyRate}/day</small>
      </th>
      <td>
        {row.byCaterer.map((part) => part.catererName).join(" → ") || "—"}
        <small>{row.fromKey ? `in the mess ${rangeText(row.fromKey, row.toKey)}` : ""}</small>
      </td>
      <td className="sb-num">
        {row.totalDays}
        {row.rebateDays > 0 ? <span className="sb-minus"> − {row.rebateDays}</span> : null}
        <small>{row.rebateDays > 0 ? `${row.longRebateDays} long · ${row.shortRebateDays} short` : "no rebate"}</small>
      </td>
      <td className="sb-num">
        <b>{money(row.amount)}</b>
        <small>{row.chargeableDays} × ₹{row.dailyRate}</small>
      </td>
      <td className="sb-num">
        {upcoming ? <span className="sb-quiet">not yet</span> : money(row.toDate.amount)}
        <small>{running ? `${row.toDate.chargeableDays} days so far` : upcoming ? "" : "done"}</small>
      </td>
    </tr>
  )
}

/**
 * The selected student's semester: funds in, charged so far, balance today and
 * at the end, each dining period's bill, and the fund history.
 */
const StudentFundsCard = ({ account, semesterId, today, onChangeFunds, onSheet }) => {
  const dues = account.balance < 0
  const tone = dues ? "bad" : "ok"
  const used = usedShare(account)
  const projectedUsed = account.funds > 0 ? (account.projectedCharges / account.funds) * 100 : account.projectedCharges > 0 ? 100 : 0

  return (
    <article className="rc sb-card" data-tone={tone}>
      <header className="rc-head">
        <Photo name={account.name} image={account.profileImage} className="rc-photo" />
        <div className="rc-who">
          <h2 title={account.name || undefined}>{account.name || account.rollNumber}</h2>
          <p className="rc-tags">
            <span>{account.rollNumber}</span>
            {account.email ? <span>· {account.email}</span> : null}
            <span className="rc-tag" data-tone={tone}>
              {dues ? "In dues" : "Cleared"}
            </span>
            {!(account.funds > 0) && (
              <span className="rc-tag" data-tone="warn">
                No funds yet
              </span>
            )}
          </p>
        </div>
        <div className="rc-big" data-tone={tone}>
          <b>{money(account.balance)}</b>
          <span>balance today</span>
        </div>
      </header>

      <section className="sb-meter" aria-label="Funds used so far">
        <div className="sb-meter__cap">
          <span>
            <b>{money(account.totalCharged)}</b> charged of <b>{money(account.funds)}</b> funds
          </span>
          <span>{account.funds > 0 ? `${Math.round(used)}% used` : ""}</span>
        </div>
        <div className="sb-meter__bar" data-tone={tone}>
          <i className="sb-meter__end" style={{ width: `${Math.min(100, projectedUsed)}%` }} />
          <i className="sb-meter__now" style={{ width: `${Math.min(100, used)}%` }} />
        </div>
        <div className="sb-meter__legend">
          <span>
            <i className="sb-key sb-key--now" data-tone={tone} /> So far
          </span>
          <span>
            <i className="sb-key sb-key--end" /> Whole semester {money(account.projectedCharges)}
          </span>
        </div>
      </section>

      <dl className="rc-facts">
        <div>
          <dt>Institute fund</dt>
          <dd>
            {money(account.instituteAmount)}
            <small>semester fee</small>
          </dd>
        </div>
        <div>
          <dt>HCU fund</dt>
          <dd>
            {money(account.hcuAmount)}
            <small>paid to the HCU</small>
          </dd>
        </div>
        <div>
          <dt>Charged so far</dt>
          <dd>
            {money(account.totalCharged)}
            <small>days eaten up to today</small>
          </dd>
        </div>
        <div>
          <dt>At the end</dt>
          <dd data-tone={account.projectedBalance < 0 ? "bad" : undefined}>
            {money(account.projectedBalance)}
            <small>after the whole semester</small>
          </dd>
        </div>
      </dl>

      <section className="sb-block">
        <h3>Bill per dining period</h3>
        {account.perPeriod.length ? (
          <div className="sb-ledger-wrap">
            <table className="sb-ledger">
              <thead>
                <tr>
                  <th scope="col">Period</th>
                  <th scope="col">Caterer</th>
                  <th scope="col" className="sb-num">
                    Days − rebate
                  </th>
                  <th scope="col" className="sb-num">
                    Bill
                  </th>
                  <th scope="col" className="sb-num">
                    So far
                  </th>
                </tr>
              </thead>
              <tbody>
                {account.perPeriod.map((row) => (
                  <LedgerRow key={row.periodId} row={row} today={today} />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="sb-quiet">Not allocated in any dining period of this semester, so nothing is charged.</p>
        )}
      </section>

      <section className="sb-block">
        <h3>Fund history</h3>
        <FundHistory semesterId={semesterId} studentUserId={account.studentUserId} />
      </section>

      <footer className="rc-actions">
        <Button variant="primary" size="sm" onClick={() => onChangeFunds(account)}>
          <Wallet size={15} /> Change funds
        </Button>
        <div className="rc-actions__end">
          <Button variant="ghost" size="sm" onClick={onSheet}>
            <Sheet size={15} /> Open the sheet
          </Button>
        </div>
      </footer>
    </article>
  )
}

export default StudentFundsCard
