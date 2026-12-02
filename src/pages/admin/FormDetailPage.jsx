import { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams, useSearchParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Button, ErrorState, IconButton, LoadingState, Modal, Page, Popover, StatusBadge, Tabs, useConfirm, useToast } from "hzero"
import { ArrowLeft, Copy, Eye, Link2, MoreHorizontal, Send, Square, Trash2 } from "lucide-react"
import PageHeader from "@/components/common/PageHeader"
import { queryKeys } from "@/lib/query"
import { formsApi } from "@/service"
import FormRenderer from "@/components/forms/FormRenderer"
import QuestionsEditor from "@/components/forms/QuestionsEditor"
import FormSettingsPanel from "@/components/forms/FormSettingsPanel"
import ResponsesTab from "@/components/forms/ResponsesTab"
import SummaryTab from "@/components/forms/SummaryTab"
import TagsManagerModal from "@/components/forms/TagsManagerModal"
import AudienceModal from "@/components/forms/AudienceModal"
import { FORM_STATES, cleanFields, formatDateTime, relativeTime } from "@/components/forms/formsShared"
import "@/components/forms/forms.css"

const FIELD_KEYS = [
  "id", "type", "label", "description", "required", "showInTable", "options", "allowOther", "minSelections", "maxSelections", "minLength", "maxLength",
  "placeholder", "min", "max", "integerOnly", "scaleMin", "scaleMax", "minLabel", "maxLabel", "fileKinds", "maxFiles", "maxSizeMb", "showIf",
]
const AUDIENCE_KEYS = ["hostelIds", "degrees", "departments", "batches", "genders", "rollNumbers"]

/** Only the keys the API accepts, without empty conditions. */
const fieldPayload = (field) => {
  const out = {}
  for (const key of FIELD_KEYS) if (field[key] !== undefined) out[key] = field[key]
  if (!out.showIf?.fieldId) delete out.showIf
  else out.showIf = { fieldId: out.showIf.fieldId, optionIds: out.showIf.optionIds || [] }
  if (out.options) out.options = out.options.map((o) => ({ id: o.id, label: o.label }))
  return out
}

const draftFrom = (form) => ({
  title: form.title || "",
  description: form.description || "",
  opensAt: form.opensAt || null,
  closesAt: form.closesAt || null,
  fields: form.fields || [],
  settings: {
    oneResponsePerStudent: form.settings?.oneResponsePerStudent !== false,
    allowEdit: Boolean(form.settings?.allowEdit),
    maxResponses: form.settings?.maxResponses ?? null,
    confirmationMessage: form.settings?.confirmationMessage || "",
  },
  audience: Object.fromEntries(AUDIENCE_KEYS.map((k) => [k, (form.audience?.[k] || []).map(String)])),
})

const payloadFrom = (draft) => ({
  title: draft.title.trim(),
  description: draft.description,
  opensAt: draft.opensAt || null,
  closesAt: draft.closesAt || null,
  fields: cleanFields(draft.fields).map(fieldPayload),
  settings: draft.settings,
  audience: { ...draft.audience, rollNumbers: [...new Set((draft.audience.rollNumbers || []).map((r) => r.trim().toUpperCase()).filter(Boolean))] },
})

const stamp = (draft) => JSON.stringify(payloadFrom(draft))

const MenuItem = ({ icon, children, onClick, danger }) => {
  const Icon = icon
  return (
  <button
    type="button"
    onClick={onClick}
    style={{
      display: "flex",
      alignItems: "center",
      gap: "var(--spacing-2)",
      width: "100%",
      padding: "var(--spacing-2) var(--spacing-3)",
      border: 0,
      borderRadius: "var(--radius-md)",
      background: "transparent",
      color: danger ? "var(--color-danger)" : "var(--color-text-body)",
      font: "inherit",
      fontSize: "var(--font-size-sm)",
      cursor: "pointer",
      textAlign: "left",
    }}
    onMouseEnter={(e) => (e.currentTarget.style.background = "var(--color-bg-secondary)")}
    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
  >
    <Icon size={15} aria-hidden="true" /> {children}
  </button>
  )
}

/** One form: responses (default), question builder, summary charts, settings. */
const FormDetailPage = () => {
  const { formId } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const confirm = useConfirm()
  const [params, setParams] = useSearchParams()
  const tab = params.get("tab") || "responses"
  const setTab = (value) => setParams((prev) => {
    const next = new URLSearchParams(prev)
    if (value === "responses") next.delete("tab")
    else next.set("tab", value)
    return next
  }, { replace: true })

  const [draft, setDraft] = useState(null)
  const [baseline, setBaseline] = useState("")
  const [preview, setPreview] = useState(false)
  const [previewValues, setPreviewValues] = useState({})
  const [showTags, setShowTags] = useState(false)
  const [showAudience, setShowAudience] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: queryKeys.forms.detail(formId), queryFn: () => formsApi.get(formId) })
  const form = data?.form

  // Reset the editable draft when a fresh copy of the form arrives and nothing is unsaved.
  const [syncedForm, setSyncedForm] = useState(null)
  const dirty = Boolean(draft) && stamp(draft) !== baseline
  if (form && form !== syncedForm && !(draft && dirty)) {
    const next = draftFrom(form)
    setSyncedForm(form)
    setDraft(next)
    setBaseline(stamp(next))
  }

  useEffect(() => {
    if (!dirty) return undefined
    const warn = (event) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const save = useMutation({
    mutationFn: (extra = {}) => formsApi.update(formId, { ...payloadFrom(draft), ...extra }),
    onSuccess: (result, extra) => {
      const next = draftFrom(result.form)
      setDraft(next)
      setBaseline(stamp(next))
      queryClient.setQueryData(queryKeys.forms.detail(formId), result)
      queryClient.invalidateQueries({ queryKey: queryKeys.forms.list() })
      queryClient.invalidateQueries({ queryKey: queryKeys.forms.summary(formId) })
      toast.success(extra?.status === "published" ? "Form published" : extra?.status === "closed" ? "Form closed" : "Saved")
    },
    onError: (err) => toast.error(err?.message || "Could not save"),
  })

  const duplicate = useMutation({
    mutationFn: () => formsApi.duplicate(formId),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.forms.list() })
      toast.success("Copied as a new draft")
      navigate(`/admin/forms/${result.form._id}?tab=questions`)
    },
    onError: (err) => toast.error(err?.message || "Could not copy the form"),
  })

  const remove = useMutation({
    mutationFn: () => formsApi.remove(formId),
    onSuccess: () => {
      setBaseline(stamp(draft))
      queryClient.invalidateQueries({ queryKey: queryKeys.forms.all })
      toast.success("Form deleted")
      navigate("/admin/forms")
    },
    onError: (err) => toast.error(err?.message || "Could not delete the form"),
  })

  const studentLink = useMemo(() => `${window.location.origin}/student/forms/${formId}`, [formId])

  if (isLoading || (form && !draft)) return <LoadingState message="Loading form…" />
  if (isError || !form) {
    return (
      <Page>
        <Page.Body>
          <ErrorState message={error?.message || "Form not found"} onRetry={refetch} />
        </Page.Body>
      </Page>
    )
  }

  const state = FORM_STATES[form.state] || FORM_STATES.draft
  const published = form.status === "published"
  const titleOk = draft.title.trim().length >= 2
  const subtitle =
    form.state === "scheduled"
      ? `Opens ${relativeTime(form.opensAt)} (${formatDateTime(form.opensAt)})`
      : form.state === "open" && form.closesAt
        ? `Closes ${relativeTime(form.closesAt)} (${formatDateTime(form.closesAt)})`
        : form.state === "ended"
          ? `Ended ${formatDateTime(form.closesAt)}`
          : form.state === "draft"
            ? "Draft — students can't see it yet"
            : `${form.responseCount} response${form.responseCount === 1 ? "" : "s"}`

  const publish = async () => {
    if (!titleOk) return toast.error("Give the form a title first")
    const ok = await confirm({
      title: "Publish this form?",
      message: form.opensAt && new Date(form.opensAt) > new Date() ? "Eligible students will see it and can answer from the opening time." : "Eligible students can see and answer it right away.",
      confirmText: "Publish",
    })
    if (ok) save.mutate({ status: "published" })
  }

  return (
    <Page>
      <PageHeader
        title={
          <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--spacing-2)", maxWidth: "100%" }}>
            <IconButton size="small" variant="ghost" ariaLabel="All forms" icon={<ArrowLeft size={18} />} onClick={() => navigate("/admin/forms")} />
            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{form.title}</span>
          </span>
        }
        subtitle={subtitle}
      >
        <div style={{ display: "flex", gap: "var(--spacing-2)", alignItems: "center", flexWrap: "wrap" }}>
          <StatusBadge status={state.label} tone={state.tone} />
          <Button size="sm" variant="ghost" onClick={() => {
            setPreviewValues({})
            setPreview(true)
          }}>
            <Eye size={15} /> Preview
          </Button>
          {published ? (
            <Button size="sm" variant="secondary" loading={save.isPending} onClick={async () => {
              const ok = await confirm({ title: "Close this form?", message: "Students can no longer answer or edit. You can reopen it later.", confirmText: "Close form" })
              if (ok) save.mutate({ status: "closed" })
            }}>
              <Square size={14} /> Close
            </Button>
          ) : (
            <Button size="sm" loading={save.isPending} onClick={publish}>
              <Send size={14} /> {form.status === "closed" ? "Reopen" : "Publish"}
            </Button>
          )}
          <Popover
            isOpen={menuOpen}
            onOpenChange={setMenuOpen}
            placement="bottom"
            align="end"
            content={
              <div style={{ display: "flex", flexDirection: "column", minWidth: 200, padding: "var(--spacing-1)" }}>
                <MenuItem icon={Link2} onClick={async () => {
                  setMenuOpen(false)
                  try {
                    await navigator.clipboard.writeText(studentLink)
                    toast.success("Student link copied")
                  } catch {
                    toast.error(studentLink)
                  }
                }}>
                  Copy student link
                </MenuItem>
                <MenuItem icon={Copy} onClick={() => {
                  setMenuOpen(false)
                  duplicate.mutate()
                }}>
                  Make a copy
                </MenuItem>
                <MenuItem icon={Trash2} danger onClick={async () => {
                  setMenuOpen(false)
                  const ok = await confirm({
                    title: `Delete “${form.title}”?`,
                    message: form.responseCount ? `Its ${form.responseCount} response${form.responseCount === 1 ? "" : "s"} are deleted too. This can't be undone.` : "This can't be undone.",
                    confirmText: "Delete form",
                    isDestructive: true,
                  })
                  if (ok) remove.mutate()
                }}>
                  Delete form
                </MenuItem>
              </div>
            }
          >
            <IconButton size="small" variant="secondary" ariaLabel="More actions" icon={<MoreHorizontal size={16} />} />
          </Popover>
        </div>
      </PageHeader>
      <Page.Body>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-4)" }}>
          <Tabs
            variant="underline"
            tabs={[
              { value: "responses", label: "Responses", count: form.responseCount },
              { value: "questions", label: "Questions", count: draft.fields.filter((f) => f.type !== "section").length },
              { value: "summary", label: "Summary" },
              { value: "settings", label: "Settings" },
            ]}
            activeTab={tab}
            setActiveTab={setTab}
          />

          {tab === "responses" && <ResponsesTab form={form} onOpenTags={() => setShowTags(true)} onOpenAudience={() => setShowAudience(true)} />}
          {tab === "questions" && <QuestionsEditor fields={draft.fields} locked={form.responseCount > 0} onChange={(fields) => setDraft((d) => ({ ...d, fields }))} />}
          {tab === "summary" && <SummaryTab form={form} />}
          {tab === "settings" && <FormSettingsPanel draft={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />}

          {dirty && (tab === "questions" || tab === "settings") && (
            <div className="fm-savebar" style={{ maxWidth: 820, width: "100%", marginInline: "auto" }}>
              <span className="fm-help">Unsaved changes</span>
              <span className="fm-spacer" />
              <Button variant="ghost" size="sm" onClick={() => setDraft(draftFrom(form))}>
                Discard
              </Button>
              <Button size="sm" loading={save.isPending} disabled={!titleOk} onClick={() => save.mutate()}>
                Save
              </Button>
            </div>
          )}
          {dirty && (tab === "responses" || tab === "summary") && (
            <div className="fm-help" style={{ textAlign: "center" }}>
              You have unsaved edits.{" "}
              <Button size="sm" variant="ghost" onClick={() => save.mutate()} loading={save.isPending}>
                Save now
              </Button>
            </div>
          )}
        </div>
      </Page.Body>

      {preview && (
        <Modal isOpen onClose={() => setPreview(false)} size="lg" fullHeight title="Preview" description="What students see. Nothing you enter here is saved." footer={<Button variant="ghost" onClick={() => setPreview(false)}>Close</Button>}>
          <div className="fm-fill">
            <div className="fm-fill-head">
              <h2 style={{ margin: 0, fontSize: "var(--font-size-2xl)", color: "var(--color-text-heading)" }}>{draft.title}</h2>
              {draft.description && <p className="fm-help" style={{ margin: 0 }}>{draft.description}</p>}
              <span className="fm-help" style={{ fontSize: "var(--font-size-xs)" }}>
                <span className="fm-required">*</span> Required
              </span>
            </div>
            <FormRenderer preview fields={draft.fields} values={previewValues} onChange={(id, value) => setPreviewValues((v) => ({ ...v, [id]: value }))} />
          </div>
        </Modal>
      )}
      {showTags && <TagsManagerModal form={form} onClose={() => setShowTags(false)} />}
      {showAudience && <AudienceModal form={form} onClose={() => setShowAudience(false)} />}
    </Page>
  )
}

export default FormDetailPage
