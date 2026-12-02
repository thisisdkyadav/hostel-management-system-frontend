import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { EmptyState, ErrorState, LoadingState, Page, StatusBadge } from "hzero"
import { CalendarClock, CheckCircle2, ClipboardPen, FileQuestion } from "lucide-react"
import PageHeader from "@/components/common/PageHeader"
import { queryKeys } from "@/lib/query"
import { formsApi } from "@/service"
import { TagChip } from "@/components/forms/TagChip"
import { formatDateTime, relativeTime } from "@/components/forms/formsShared"
import "@/components/forms/forms.css"

const statusOf = (form) => {
  if (form.canRespond) return { label: form.responses.length ? "Answer again" : "To do", tone: "warning" }
  if (form.state === "scheduled") return { label: "Upcoming", tone: "primary" }
  if (form.responses.length) return { label: "Submitted", tone: "success" }
  if (form.state === "full") return { label: "Full", tone: "neutral" }
  return { label: "Closed", tone: "neutral" }
}

const timeText = (form) => {
  if (form.state === "scheduled") return `Opens ${relativeTime(form.opensAt)} · ${formatDateTime(form.opensAt)}`
  if (form.state === "open" && form.closesAt) return `Closes ${relativeTime(form.closesAt)} · ${formatDateTime(form.closesAt)}`
  if (form.state === "open") return "Open"
  if (form.closesAt) return `Closed ${formatDateTime(form.closesAt)}`
  return "Closed"
}

const Card = ({ form, onOpen, now }) => {
  const status = statusOf(form)
  const last = form.responses[0]
  const tags = last?.tags || []
  const urgent = form.canRespond && form.closesAt && new Date(form.closesAt) - now < 2 * 86400000
  return (
    <button type="button" className="fm-form-card" onClick={onOpen}>
      <div style={{ display: "flex", gap: "var(--spacing-2)", alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0, fontWeight: "var(--font-weight-semibold)", color: "var(--color-text-heading)" }}>{form.title}</div>
        <StatusBadge status={status.label} tone={status.tone} />
      </div>
      {form.description && (
        <div className="fm-help" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: "var(--font-size-xs)" }}>
          {form.description}
        </div>
      )}
      {tags.length > 0 && (
        <div className="fm-tag-row">
          {tags.map((tag) => (
            <TagChip key={tag._id} tag={tag} />
          ))}
        </div>
      )}
      <div className="fm-card-meta">
        <span style={urgent ? { color: "var(--color-danger-text)", fontWeight: "var(--font-weight-medium)" } : undefined}>
          <CalendarClock size={13} aria-hidden="true" /> {timeText(form)}
        </span>
        <span>
          <FileQuestion size={13} aria-hidden="true" /> {form.questionCount} question{form.questionCount === 1 ? "" : "s"}
        </span>
        {last && (
          <span>
            <CheckCircle2 size={13} aria-hidden="true" /> Submitted {formatDateTime(last.submittedAt)}
          </span>
        )}
      </div>
    </button>
  )
}

const Group = ({ title, forms, onOpen, now }) =>
  forms.length > 0 && (
    <section style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-3)" }}>
      <h2 style={{ margin: 0, fontSize: "var(--font-size-sm)", fontWeight: "var(--font-weight-semibold)", color: "var(--color-text-muted)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
        {title} · {forms.length}
      </h2>
      <div className="fm-card-grid">
        {forms.map((form) => (
          <Card key={form._id} form={form} now={now} onOpen={() => onOpen(form)} />
        ))}
      </div>
    </section>
  )

/** Student › Forms: forms to fill, upcoming ones, and what they've submitted. */
const StudentFormsPage = () => {
  const navigate = useNavigate()
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: queryKeys.forms.mine(), queryFn: formsApi.myForms })
  const forms = useMemo(() => data?.forms || [], [data])
  const [now] = useState(() => Date.now())
  const groups = useMemo(() => {
    const todo = forms.filter((f) => f.canRespond).sort((a, b) => new Date(a.closesAt || 8.64e15) - new Date(b.closesAt || 8.64e15))
    const upcoming = forms.filter((f) => !f.canRespond && f.state === "scheduled")
    const done = forms.filter((f) => !f.canRespond && f.state !== "scheduled")
    return { todo, upcoming, done }
  }, [forms])
  const open = (form) => navigate(`/student/forms/${form._id}`)

  return (
    <Page>
      <PageHeader title="Forms" subtitle="Forms from Student Affairs and your hostel office" />
      <Page.Body>
        {isLoading ? (
          <LoadingState message="Loading forms…" />
        ) : isError ? (
          <ErrorState message={error?.message} onRetry={refetch} />
        ) : forms.length === 0 ? (
          <EmptyState icon={ClipboardPen} title="No forms for you right now" description="When a form is shared with you it shows up here." />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-6)" }}>
            <Group title="To fill" forms={groups.todo} onOpen={open} now={now} />
            <Group title="Upcoming" forms={groups.upcoming} onOpen={open} now={now} />
            <Group title="Done" forms={groups.done} onOpen={open} now={now} />
          </div>
        )}
      </Page.Body>
    </Page>
  )
}

export default StudentFormsPage
