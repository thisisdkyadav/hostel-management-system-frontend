import { useState } from "react"
import { X } from "lucide-react"
import { daysBetween, number, rangeText, toKey } from "@/components/dining/rebate-board/rebateBoardHelpers"
import { compactMoney, money, phaseOf, semesterLine } from "./semesterBoardHelpers"

const Tile = ({ label, value, sub, tone, hint, className = "" }) => (
  <div className={`rb-tile ${className}`} data-tone={tone} title={hint}>
    <span className="rb-label">{label}</span>
    <b>
      {value}
      {sub ? <small>{sub}</small> : null}
    </b>
  </div>
)

/**
 * The semester's dining periods side by side, each as wide as its days. The
 * filled part is what's been eaten so far. Clicking one lists only its students.
 */
const PeriodStrip = ({ periods, today, picked, onPick }) => {
  const [hover, setHover] = useState(null)
  const shown = periods.find((period) => period.id === (hover || picked)) || null
  return (
    <div className="rb-chart sb-strip">
      <div className="rb-chart__head">
        <span className="rb-label">Dining periods</span>
        <span className="rb-chart__read" aria-live="polite">
          {shown ? (
            <>
              {rangeText(shown.fromKey, shown.toKey)} · <b>{compactMoney(shown.billed)} billed</b>
              <span>
                {" "}· {number(shown.students)} students · ₹{shown.dailyRate}/day
                {shown.toDate < shown.billed && shown.toDate > 0 ? ` · ${compactMoney(shown.toDate)} so far` : ""}
              </span>
              {!hover && picked ? <span> · listed on the left</span> : null}
            </>
          ) : (
            <span>Click a period to list its students</span>
          )}
        </span>
      </div>
      <div className="sb-periods" data-picked={picked || undefined} onMouseLeave={() => setHover(null)}>
        {periods.map((period) => {
          const total = daysBetween(period.fromKey, period.toKey) + 1
          const elapsed = today < period.fromKey ? 0 : today > period.toKey ? 100 : ((daysBetween(period.fromKey, today) + 1) / total) * 100
          return (
            <button
              key={period.id}
              type="button"
              style={{ flexGrow: total }}
              aria-pressed={period.id === picked}
              aria-label={`${rangeText(period.fromKey, period.toKey)}: ${money(period.billed)} billed, ${period.students} students`}
              data-now={(today >= period.fromKey && today <= period.toKey) || undefined}
              onMouseEnter={() => setHover(period.id)}
              onFocus={() => setHover(period.id)}
              onBlur={() => setHover(null)}
              onClick={() => onPick(period.id === picked ? "" : period.id)}
            >
              <span className="sb-periods__fill" data-edge={(elapsed > 0 && elapsed < 100) || undefined} style={{ width: `${elapsed}%` }} />
              <span className="sb-periods__text">
                <b>{rangeText(period.fromKey, period.toKey)}</b>
                <small>{compactMoney(period.billed)}</small>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * The dark panel on top of the semester board: the semester, its money, and
 * its dining periods. `status` is a line of feedback shown at the bottom.
 */
const SemesterConsole = ({ semester, summary, periods, today, period, onPeriod, status, onDismissStatus }) => {
  const start = toKey(semester?.startDate)
  const end = toKey(semester?.endDate)
  const phase = semester ? phaseOf(semester, today) : null
  const progress = phase === "current" && start && end ? ((daysBetween(start, today) + 1) / (daysBetween(start, end) + 1)) * 100 : phase === "past" ? 100 : 0
  const ready = Boolean(summary)
  const value = (fn) => (ready ? fn() : "…")
  const balance = summary?.totalBalance || 0

  return (
    <div className="rb-console">
      <div className="rb-period">
        <span className="rb-label">Semester</span>
        <b>{semester?.name || "…"}</b>
        <span className="rb-period__sub">
          {start ? `${rangeText(start, end)} · ` : ""}
          {semester ? semesterLine(semester, today) : ""}
        </span>
        <span className="rb-progress" aria-hidden="true">
          <i style={{ width: `${progress}%` }} />
        </span>
      </div>

      <div className="rb-tiles sb-tiles">
        <Tile
          className="rb-tile--away"
          label="Funds in"
          hint={ready ? `Institute ${money(summary.totalInstitute)} · HCU ${money(summary.totalHcu)}` : undefined}
          value={value(() => compactMoney(summary.totalAllocated))}
        />
        <Tile
          label="Charged"
          hint={ready ? `Charged so far: ${money(summary.totalCharged)} · whole semester ${money(summary.totalProjected)}` : undefined}
          value={value(() => compactMoney(summary.totalCharged))}
        />
        <Tile label="Balance" tone={balance < 0 ? "bad" : "ok"} hint="Funds in − charged so far" value={value(() => compactMoney(balance))} />
        <Tile
          label="In dues"
          tone="bad"
          hint="Students whose balance is below zero today"
          value={value(() => number(summary.duesCount))}
          sub={ready ? `of ${number(summary.studentCount)}` : ""}
        />
      </div>

      {periods.length > 0 ? (
        <PeriodStrip periods={periods} today={today} picked={period} onPick={onPeriod} />
      ) : (
        <p className="rb-console__note">This semester has no dining periods yet. Link dining periods to it from Dining Periods.</p>
      )}

      {status && (
        <div className="rb-console__status" data-tone={status.tone} role="status">
          <span>{status.message}</span>
          <div>
            <button type="button" onClick={onDismissStatus} aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default SemesterConsole
