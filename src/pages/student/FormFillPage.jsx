import { useEffect, useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Button, ErrorState, LoadingState, Page, useToast } from "hzero"
import { ArrowLeft, CalendarClock, CheckCircle2, Pencil, Plus } from "lucide-react"
import { queryKeys } from "@/lib/query"
import { formsApi } from "@/service"
import FormRenderer from "@/components/forms/FormRenderer"
import { AnswerFiles } from "@/components/forms/ResponseDetailModal"
import AttachmentViewerModal from "@/components/expenditure/AttachmentViewerModal"
import { TagChip } from "@/components/forms/TagChip"
import { formatDateTime, orderedAnswers, relativeTime, valuesFromAnswers, visibleFieldIds } from "@/components/forms/formsShared"
import "@/components/forms/forms.css"

const draftKey = (formId) => `hms.form-draft.${formId}`
const readDraft = (formId) => {
  try {
    const raw = localStorage.getItem(draftKey(formId))
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
const writeDraft = (formId, values) => {
  try {
    localStorage.setItem(draftKey(formId), JSON.stringify(values))
  } catch {
    /* storage unavailable */
  }
}
const clearDraft = (formId) => {
  try {
    localStorage.removeItem(draftKey(formId))
  } catch {
    /* storage unavailable */
  }
}

const isBlank = (v) => v === null || v === undefined || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && v.length === 0)

/** Quick required-field check before sending; the server checks everything again. */
const missingRequired = (fields, values) => {
  const visible = visibleFieldIds(fields, values)
  const errors = {}
  for (const field of fields) {
    if (!field.required || field.type === "section" || !visible.has(field.id)) continue
    const v = values[field.id] || {}
    if (field.type === "file" ? !(v.files || []).length : isBlank(v.value)) errors[field.id] = "This question is required"
  }
  return errors
}

/** Only answers to questions that are currently shown. */
const answersPayload = (fields, values) => {
  const visible = visibleFieldIds(fields, values)
  const out = {}
  for (const field of fields) {
    if (field.type === "section" || !visible.has(field.id) || !values[field.id]) continue
    const { value = null, otherText = "", files = [] } = values[field.id]
    out[field.id] = { value, otherText, files }
  }
  return out
}

const BackLink = () => (
  <Link to="/student/forms" style={{ display: "inline-flex", alignItems: "center", gap: "var(--spacing-1)", color: "var(--color-text-muted)", fontSize: "var(--font-size-sm)", textDecoration: "none" }}>
    <ArrowLeft size={15} /> All forms
  </Link>
)

const Header = ({ form, state }) => (
  <div className="fm-fill-head">
    <h1 style={{ margin: 0, fontSize: "var(--font-size-2xl)", fontWeight: "var(--font-weight-bold)", color: "var(--color-text-heading)" }}>{form.title}</h1>
    {form.description && <p className="fm-help" style={{ margin: 0, fontSize: "var(--font-size-sm)" }}>{form.description}</p>}
    <div className="fm-card-meta">
      {state === "scheduled" && (
        <span>
          <CalendarClock size={13} /> Opens {relativeTime(form.opensAt)} · {formatDateTime(form.opensAt)}
        </span>
      )}
      {state === "open" && form.closesAt && (
        <span>
          <CalendarClock size={13} /> Closes {relativeTime(form.closesAt)} · {formatDateTime(form.closesAt)}
        </span>
      )}
    </div>
  </div>
)

/** A submitted response, read-only, with the tags the office shares. */
const SubmittedCard = ({ form, response, canEdit, onEdit }) => {
  const [viewing, setViewing] = useState(null)
  return (
    <div className="fm-fill-q">
      <div style={{ display: "flex", gap: "var(--spacing-2)", alignItems: "center", flexWrap: "wrap" }}>
        <CheckCircle2 size={18} style={{ color: "var(--color-success)" }} aria-hidden="true" />
        <strong style={{ color: "var(--color-text-heading)" }}>Submitted {formatDateTime(response.submittedAt)}</strong>
        {response.editedAt && <span className="fm-help">· edited {formatDateTime(response.editedAt)}</span>}
        <span style={{ flex: 1 }} />
        {canEdit && (
          <Button size="sm" variant="secondary" onClick={onEdit}>
            <Pencil size={14} /> Edit response
          </Button>
        )}
      </div>
      {response.tags?.length > 0 && (
        <div className="fm-tag-row">
          <span className="fm-help" style={{ fontSize: "var(--font-size-xs)" }}>
            Status:
          </span>
          {response.tags.map((tag) => (
            <TagChip key={tag._id} tag={tag} />
          ))}
        </div>
      )}
      <div>
        {orderedAnswers(form.fields, response.answers)
          .filter((row) => !row.section && row.answer)
          .map((row) => (
            <div key={row.key} className="fm-answer">
              <div className="fm-answer-q">{row.label}</div>
              {row.answer.files?.length ? <AnswerFiles files={row.answer.files} onView={setViewing} /> : <div className="fm-answer-a">{row.answer.text || "—"}</div>}
            </div>
          ))}
      </div>
      {viewing && <AttachmentViewerModal attachment={viewing} onClose={() => setViewing(null)} />}
    </div>
  )
}

/** Student › Forms › one form: fill it in, see what you sent, edit while allowed. */
const FormFillPage = () => {
  const { formId } = useParams()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [mode, setMode] = useState(null) // null | "new" | responseId being edited
  const [values, setValues] = useState({})
  const [errors, setErrors] = useState({})
  const [done, setDone] = useState(null) // confirmation message after submit
  const [started, setStarted] = useState(false)

  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: queryKeys.forms.myForm(formId), queryFn: () => formsApi.myForm(formId), retry: false })
  const form = data?.form
  const responses = data?.responses || []

  // Start filling straight away when there's nothing submitted yet.
  if (data && !started) {
    setStarted(true)
    if (data.canRespond && !responses.length) {
      setMode("new")
      const saved = readDraft(formId)
      if (saved && typeof saved === "object") setValues(saved)
    }
  }

  useEffect(() => {
    if (mode === "new" && Object.keys(values).length) writeDraft(formId, values)
  }, [mode, values, formId])

  const submit = useMutation({
    mutationFn: () => {
      const answers = answersPayload(form.fields, values)
      return mode === "new" ? formsApi.submit(formId, answers) : formsApi.edit(formId, mode, answers)
    },
    onSuccess: (result) => {
      if (mode === "new") clearDraft(formId)
      setDone(result.confirmationMessage || "Your response has been recorded.")
      setMode(null)
      setValues({})
      setErrors({})
      queryClient.invalidateQueries({ queryKey: queryKeys.forms.mine() })
      window.scrollTo({ top: 0, behavior: "smooth" })
    },
    onError: (err) => {
      const fieldErrors = {}
      for (const item of err?.errors || []) if (item?.field) fieldErrors[item.field] = item.message
      setErrors(fieldErrors)
      toast.error(err?.message || "Could not submit")
      const first = Object.keys(fieldErrors)[0]
      if (first) document.getElementById(`fm-q-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
    },
  })

  const onSubmit = () => {
    const missing = missingRequired(form.fields, values)
    setErrors(missing)
    const first = form.fields.find((f) => missing[f.id])
    if (first) {
      document.getElementById(`fm-q-${first.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
      return
    }
    submit.mutate()
  }

  const upload = useMemo(
    () => async (fieldId, file) => {
      const body = new FormData()
      body.append("file", file)
      return formsApi.uploadFile(formId, fieldId, body)
    },
    [formId]
  )

  if (isLoading) return <LoadingState message="Opening form…" />
  if (isError || !form) {
    return (
      <Page>
        <Page.Body>
          <div className="fm-fill">
            <BackLink />
            <ErrorState title="Can't open this form" message={error?.message || "This form isn't available."} onRetry={refetch} />
          </div>
        </Page.Body>
      </Page>
    )
  }

  const single = form.settings.oneResponsePerStudent
  const filling = mode !== null

  return (
    <Page>
      <Page.Body>
        <div className="fm-fill" style={{ paddingBottom: "var(--spacing-10)" }}>
          <BackLink />
          <Header form={form} state={data.state} />

          {done && !filling && (
            <div className="fm-fill-q" style={{ borderColor: "var(--color-success)", background: "var(--color-success-bg)" }}>
              <div style={{ display: "flex", gap: "var(--spacing-2)", alignItems: "flex-start" }}>
                <CheckCircle2 size={20} style={{ color: "var(--color-success)", flexShrink: 0 }} aria-hidden="true" />
                <div style={{ color: "var(--color-success-text)", whiteSpace: "pre-wrap" }}>{done}</div>
              </div>
            </div>
          )}

          {filling ? (
            <>
              {mode !== "new" && (
                <div className="fm-help" style={{ padding: "0 var(--spacing-1)" }}>
                  Editing your response. Changes replace what you sent before.
                </div>
              )}
              <span className="fm-help" style={{ fontSize: "var(--font-size-xs)", padding: "0 var(--spacing-1)" }}>
                <span className="fm-required">*</span> Required
              </span>
              <FormRenderer
                fields={form.fields}
                values={values}
                errors={errors}
                upload={upload}
                disabled={submit.isPending}
                onChange={(id, value) => {
                  setValues((v) => ({ ...v, [id]: value }))
                  if (errors[id]) setErrors((e) => ({ ...e, [id]: "" }))
                }}
              />
              <div style={{ display: "flex", gap: "var(--spacing-2)", alignItems: "center", flexWrap: "wrap" }}>
                <Button onClick={onSubmit} loading={submit.isPending}>
                  {mode === "new" ? "Submit" : "Save changes"}
                </Button>
                {(mode !== "new" || responses.length > 0) && (
                  <Button variant="ghost" onClick={() => {
                    setMode(null)
                    setValues({})
                    setErrors({})
                  }}>
                    Cancel
                  </Button>
                )}
                <span style={{ flex: 1 }} />
                {mode === "new" && Object.keys(values).length > 0 && (
                  <Button variant="ghost" size="sm" onClick={() => {
                    setValues({})
                    setErrors({})
                    clearDraft(formId)
                  }}>
                    Clear form
                  </Button>
                )}
              </div>
              {mode === "new" && <span className="fm-help" style={{ fontSize: "var(--font-size-xs)" }}>Your answers are kept on this device until you submit.</span>}
            </>
          ) : (
            <>
              {responses.map((response) => (
                <SubmittedCard
                  key={response._id}
                  form={form}
                  response={response}
                  canEdit={data.canEdit}
                  onEdit={() => {
                    setDone(null)
                    setValues(valuesFromAnswers(response.answers))
                    setErrors({})
                    setMode(response._id)
                  }}
                />
              ))}
              {data.canRespond && (
                <Button variant={responses.length ? "secondary" : "primary"} onClick={() => {
                  setDone(null)
                  setValues(readDraft(formId) || {})
                  setMode("new")
                }} style={{ alignSelf: "flex-start" }}>
                  <Plus size={15} /> {responses.length ? "Submit another response" : "Fill in the form"}
                </Button>
              )}
              {!data.canRespond && !responses.length && (
                <div className="fm-fill-q fm-help">
                  {data.state === "scheduled" ? `This form opens ${relativeTime(form.opensAt)}.` : data.state === "full" ? "This form has stopped accepting responses." : "This form is not accepting responses."}
                </div>
              )}
              {!data.canRespond && responses.length > 0 && single && !data.canEdit && <p className="fm-help">This form no longer accepts changes.</p>}
            </>
          )}
        </div>
      </Page.Body>
    </Page>
  )
}

export default FormFillPage
