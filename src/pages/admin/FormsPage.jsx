import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Button, EmptyState, ErrorState, FilterTabs, Input, LoadingState, Modal, Page, SearchInput, StatusBadge, Textarea, useToast } from "hzero"
import { CalendarClock, ClipboardPen, FileQuestion, Inbox, Plus } from "lucide-react"
import PageHeader from "@/components/common/PageHeader"
import { queryKeys } from "@/lib/query"
import { formsApi } from "@/service"
import { FORM_STATES, formatDateTime, relativeTime } from "@/components/forms/formsShared"
import { TagChip } from "@/components/forms/TagChip"
import "@/components/forms/forms.css"

const FILTERS = [
  { value: "all", label: "All" },
  { value: "live", label: "Live" },
  { value: "draft", label: "Drafts" },
  { value: "done", label: "Ended / closed" },
]
const matchesFilter = (form, filter) => {
  if (filter === "live") return ["open", "scheduled", "full"].includes(form.state)
  if (filter === "draft") return form.state === "draft"
  if (filter === "done") return ["ended", "closed"].includes(form.state)
  return true
}

const scheduleText = (form) => {
  if (form.state === "scheduled") return `Opens ${relativeTime(form.opensAt)}`
  if (form.state === "open" && form.closesAt) return `Closes ${relativeTime(form.closesAt)}`
  if (form.state === "ended") return `Ended ${formatDateTime(form.closesAt)}`
  if (form.state === "open") return "Open until closed"
  return form.opensAt || form.closesAt ? [form.opensAt && `From ${formatDateTime(form.opensAt)}`, form.closesAt && `to ${formatDateTime(form.closesAt)}`].filter(Boolean).join(" ") : "No time limit"
}

const FormCard = ({ form, onOpen }) => {
  const state = FORM_STATES[form.state] || FORM_STATES.draft
  const tags = (form.tags || []).filter((t) => form.tagCounts?.[t._id])
  return (
    <button type="button" className="fm-form-card" onClick={onOpen}>
      <div style={{ display: "flex", gap: "var(--spacing-2)", alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: "var(--font-weight-semibold)", color: "var(--color-text-heading)", fontSize: "var(--font-size-md, 1rem)" }}>{form.title}</div>
          {form.description && (
            <div className="fm-help" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: "var(--font-size-xs)" }}>
              {form.description}
            </div>
          )}
        </div>
        <StatusBadge status={state.label} tone={state.tone} />
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: "var(--spacing-2)" }}>
        <span style={{ fontSize: "var(--font-size-2xl)", fontWeight: "var(--font-weight-bold)", color: "var(--color-text-heading)", fontVariantNumeric: "tabular-nums" }}>{form.responseCount}</span>
        <span className="fm-help">response{form.responseCount === 1 ? "" : "s"}</span>
        {form.settings?.maxResponses ? <span className="fm-help">/ {form.settings.maxResponses}</span> : null}
      </div>
      {tags.length > 0 && (
        <div className="fm-tag-row">
          {tags.map((tag) => (
            <TagChip key={tag._id} tag={tag} count={form.tagCounts[tag._id]} />
          ))}
        </div>
      )}
      <div className="fm-card-meta">
        <span>
          <CalendarClock size={13} aria-hidden="true" /> {scheduleText(form)}
        </span>
        <span>
          <FileQuestion size={13} aria-hidden="true" /> {form.fieldCount ?? 0} question{form.fieldCount === 1 ? "" : "s"}
        </span>
      </div>
    </button>
  )
}

const CreateFormModal = ({ onClose }) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const create = useMutation({
    mutationFn: () => formsApi.create({ title: title.trim(), description: description.trim() }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.forms.list() })
      navigate(`/admin/forms/${result.form._id}?tab=questions`)
    },
    onError: (error) => toast.error(error?.message || "Could not create the form"),
  })
  return (
    <Modal
      isOpen
      onClose={onClose}
      title="New form"
      description="It starts as a draft with the tags Submitted, In Process and Approved. Add questions, then publish."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="fm-create" loading={create.isPending} disabled={title.trim().length < 2}>
            Create form
          </Button>
        </>
      }
    >
      <form
        id="fm-create"
        onSubmit={(e) => {
          e.preventDefault()
          if (title.trim().length >= 2) create.mutate()
        }}
        style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-4)" }}
      >
        <Input label="Title" required autoFocus value={title} maxLength={200} placeholder="e.g. Hostel fee payment proof" onChange={(e) => setTitle(e.target.value)} />
        <Textarea label="Description" rows={3} value={description} maxLength={5000} placeholder="What it's for and any instructions (optional)" onChange={(e) => setDescription(e.target.value)} />
      </form>
    </Modal>
  )
}

/** Student Affairs › Forms: every form with its state and response count. */
const FormsPage = () => {
  const navigate = useNavigate()
  const [filter, setFilter] = useState("all")
  const [search, setSearch] = useState("")
  const [creating, setCreating] = useState(false)
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: queryKeys.forms.list(), queryFn: formsApi.list })
  const forms = useMemo(() => data?.forms || [], [data])

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.value, forms.filter((form) => matchesFilter(form, f.value)).length])), [forms])
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase()
    return forms.filter((form) => matchesFilter(form, filter) && (!term || `${form.title} ${form.description}`.toLowerCase().includes(term)))
  }, [forms, filter, search])

  return (
    <Page>
      <PageHeader title="Forms" subtitle="Collect information from students — payments, registrations, surveys">
        <Button onClick={() => setCreating(true)}>
          <Plus size={16} /> New form
        </Button>
      </PageHeader>
      <Page.Body>
        {isLoading ? (
          <LoadingState message="Loading forms…" />
        ) : isError ? (
          <ErrorState message={error?.message} onRetry={refetch} />
        ) : forms.length === 0 ? (
          <EmptyState
            icon={ClipboardPen}
            title="No forms yet"
            description="Create a form, add questions (choices, file uploads, dates…), pick who can answer and when, then track every response with tags."
            buttonText="Create a form"
            buttonAction={() => setCreating(true)}
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-4)" }}>
            <div style={{ display: "flex", gap: "var(--spacing-3)", flexWrap: "wrap", alignItems: "center" }}>
              <FilterTabs tabs={FILTERS.map((f) => ({ ...f, count: counts[f.value] }))} activeTab={filter} setActiveTab={setFilter} />
              <span style={{ flex: 1 }} />
              <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search forms" style={{ width: 260, maxWidth: "100%" }} />
            </div>
            {shown.length === 0 ? (
              <EmptyState icon={Inbox} title="No forms here" description="Try another filter or search." />
            ) : (
              <div className="fm-card-grid">
                {shown.map((form) => (
                  <FormCard key={form._id} form={form} onOpen={() => navigate(`/admin/forms/${form._id}`)} />
                ))}
              </div>
            )}
          </div>
        )}
      </Page.Body>
      {creating && <CreateFormModal onClose={() => setCreating(false)} />}
    </Page>
  )
}

export default FormsPage
