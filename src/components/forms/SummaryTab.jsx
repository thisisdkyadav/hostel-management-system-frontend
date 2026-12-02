import { useQuery } from "@tanstack/react-query"
import { Card, EmptyState, ErrorState, LoadingState } from "hzero"
import { BarChart3 } from "lucide-react"
import { queryKeys } from "@/lib/query"
import { formsApi } from "@/service"
import { FIELD_TYPE_BY_VALUE } from "./formsShared"

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0)
const fmt = (n) => (n === null || n === undefined ? "—" : Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 2 }))

const Bars = ({ rows, total }) => {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <div className="fm-bars">
      {rows.map((row) => (
        <div key={row.id} className="fm-bar">
          <span className="fm-bar-label" title={row.label}>
            {row.label}
          </span>
          <span className="fm-bar-track" aria-hidden="true">
            <span className="fm-bar-fill" style={{ display: "block", width: `${(row.count / max) * 100}%` }} />
          </span>
          <span className="fm-bar-count">
            {row.count} · {pct(row.count, total)}%
          </span>
        </div>
      ))}
    </div>
  )
}

const Columns = ({ rows, labelOf }) => {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <div className="fm-cols" role="img" aria-label={rows.map((r) => `${labelOf(r)}: ${r.count}`).join(", ")}>
      {rows.map((row, i) => (
        <div key={i} className="fm-col" title={`${labelOf(row)}: ${row.count}`}>
          <span style={{ height: `${(row.count / max) * 100}%` }} />
          <span>{labelOf(row)}</span>
        </div>
      ))}
    </div>
  )
}

const Stat = ({ label, value }) => (
  <div>
    <div className="fm-kv-k">{label}</div>
    <div style={{ fontSize: "var(--font-size-lg)", fontWeight: "var(--font-weight-semibold)", color: "var(--color-text-heading)", fontVariantNumeric: "tabular-nums" }}>{value}</div>
  </div>
)

const shortDay = (day) => new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })

const QuestionSummary = ({ q, total }) => {
  const type = FIELD_TYPE_BY_VALUE[q.type]
  return (
    <Card>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-3)" }}>
        <div>
          <div className="fm-q-title">{q.label}</div>
          <div className="fm-help" style={{ fontSize: "var(--font-size-xs)" }}>
            {type?.label} · {q.answered} of {total} answered
          </div>
        </div>
        {q.options && <Bars rows={q.options} total={q.answered} />}
        {q.options && q.otherTexts?.length > 0 && (
          <div className="fm-help" style={{ fontSize: "var(--font-size-xs)" }}>
            “Other” answers: {q.otherTexts.join(" · ")}
          </div>
        )}
        {q.distribution && (
          <>
            <Columns rows={q.distribution} labelOf={(r) => String(r.value)} />
            <div style={{ display: "flex", justifyContent: "space-between" }} className="fm-help">
              <span>{q.minLabel}</span>
              <span>{q.maxLabel}</span>
            </div>
          </>
        )}
        {(q.type === "scale" || q.type === "number") && q.answered > 0 && (
          <div style={{ display: "flex", gap: "var(--spacing-6)", flexWrap: "wrap" }}>
            <Stat label="Average" value={fmt(q.average)} />
            <Stat label="Lowest" value={fmt(q.min)} />
            <Stat label="Highest" value={fmt(q.max)} />
            {q.type === "number" && <Stat label="Total" value={fmt(q.sum)} />}
          </div>
        )}
        {q.type === "file" && <Stat label="Files uploaded" value={fmt(q.fileCount)} />}
        {q.latest && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-1-5)" }}>
            {q.latest.length === 0 && <span className="fm-help">No answers yet.</span>}
            {q.latest.map((text, i) => (
              <div key={i} style={{ padding: "var(--spacing-2) var(--spacing-3)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)", fontSize: "var(--font-size-sm)", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                {text}
              </div>
            ))}
            {q.answered > q.latest.length && <span className="fm-help" style={{ fontSize: "var(--font-size-xs)" }}>Latest {q.latest.length} shown — see Responses or export for all.</span>}
          </div>
        )}
      </div>
    </Card>
  )
}

/** Google-Forms-style summary: responses per day and a chart per question. */
const SummaryTab = ({ form }) => {
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: queryKeys.forms.summary(form._id), queryFn: () => formsApi.summary(form._id) })
  if (isLoading) return <LoadingState message="Building the summary…" />
  if (isError) return <ErrorState message={error?.message} onRetry={refetch} />
  if (!data?.total) return <EmptyState icon={BarChart3} title="No responses yet" description="Charts for each question appear here once students respond." />

  return (
    <div style={{ width: "100%", maxWidth: 820, margin: "0 auto", display: "flex", flexDirection: "column", gap: "var(--spacing-4)" }}>
      <Card>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-3)" }}>
          <div style={{ display: "flex", gap: "var(--spacing-6)", flexWrap: "wrap" }}>
            <Stat label="Responses" value={fmt(data.total)} />
            <Stat label="Days with responses" value={fmt(data.byDay.length)} />
            {data.byDay.length > 0 && <Stat label="Busiest day" value={shortDay(data.byDay.reduce((a, b) => (b.count > a.count ? b : a)).day)} />}
          </div>
          {data.byDay.length > 1 && <Columns rows={data.byDay.slice(-31)} labelOf={(r) => shortDay(r.day)} />}
        </div>
      </Card>
      {data.questions.map((q) => (
        <QuestionSummary key={q.fieldId} q={q} total={data.total} />
      ))}
    </div>
  )
}

export default SummaryTab
