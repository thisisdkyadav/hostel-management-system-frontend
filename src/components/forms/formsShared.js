// Shared constants + helpers for Student Affairs forms (admin builder, responses, student fill page).
import {
  AlignLeft,
  Calendar,
  CircleDot,
  Clock,
  Gauge,
  Hash,
  Heading,
  ListChecks,
  ListCollapse,
  Mail,
  Phone,
  Type,
  Upload,
} from "lucide-react"

export const OTHER_OPTION_ID = "__other__"

export const FIELD_TYPES = [
  { value: "short_text", label: "Short answer", icon: Type },
  { value: "long_text", label: "Paragraph", icon: AlignLeft },
  { value: "single_choice", label: "Multiple choice", icon: CircleDot },
  { value: "multi_choice", label: "Checkboxes", icon: ListChecks },
  { value: "dropdown", label: "Dropdown", icon: ListCollapse },
  { value: "file", label: "File upload", icon: Upload },
  { value: "number", label: "Number", icon: Hash },
  { value: "email", label: "Email", icon: Mail },
  { value: "phone", label: "Phone", icon: Phone },
  { value: "date", label: "Date", icon: Calendar },
  { value: "time", label: "Time", icon: Clock },
  { value: "scale", label: "Linear scale", icon: Gauge },
  { value: "section", label: "Section header", icon: Heading },
]
export const FIELD_TYPE_BY_VALUE = Object.fromEntries(FIELD_TYPES.map((t) => [t.value, t]))
export const CHOICE_TYPES = new Set(["single_choice", "multi_choice", "dropdown"])
export const TEXT_TYPES = new Set(["short_text", "long_text", "email", "phone"])

export const FILE_KINDS = [
  { value: "pdf", label: "PDF", accept: ["application/pdf", ".pdf"] },
  { value: "image", label: "Images", accept: ["image/png", "image/jpeg", "image/webp", "image/gif", ".png", ".jpg", ".jpeg", ".webp", ".gif"] },
  {
    value: "document",
    label: "Word / Excel / PowerPoint",
    accept: [".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx"],
  },
]
export const acceptFor = (kinds = []) => FILE_KINDS.filter((k) => kinds.includes(k.value)).flatMap((k) => k.accept).join(",")
export const kindsLabel = (kinds = []) => FILE_KINDS.filter((k) => kinds.includes(k.value)).map((k) => k.label).join(", ")

export const TAG_COLORS = ["blue", "amber", "green", "red", "violet", "pink", "teal", "gray"]

export const FORM_STATES = {
  draft: { label: "Draft", tone: "neutral" },
  scheduled: { label: "Scheduled", tone: "primary" },
  open: { label: "Accepting responses", tone: "success" },
  full: { label: "Response limit reached", tone: "warning" },
  ended: { label: "Ended", tone: "neutral" },
  closed: { label: "Closed", tone: "danger" },
}

let idCounter = 0
/** A short id for a new question or option (kept across edits; answers refer to it). */
export const newId = (prefix = "q") => `${prefix}${Date.now().toString(36)}${(idCounter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`

export const blankField = (type = "short_text") => {
  const field = { id: newId("q"), type, label: "", description: "", required: false, showInTable: false }
  if (CHOICE_TYPES.has(type)) field.options = [{ id: newId("o"), label: "Option 1" }]
  if (type === "scale") Object.assign(field, { scaleMin: 1, scaleMax: 5, minLabel: "", maxLabel: "" })
  if (type === "file") Object.assign(field, { fileKinds: ["pdf", "image"], maxFiles: 1, maxSizeMb: 5 })
  if (type === "number") field.integerOnly = false
  return field
}

/** Field ids that are visible, given the current values (mirrors the server rule). */
export const visibleFieldIds = (fields, values) => {
  const visible = new Set()
  const byId = new Map(fields.map((f) => [f.id, f]))
  for (const field of fields) {
    if (field.showIf?.fieldId) {
      const parent = byId.get(field.showIf.fieldId)
      if (!parent || !visible.has(parent.id)) continue
      const value = values[parent.id]?.value
      const picked = Array.isArray(value) ? value : value ? [value] : []
      if (!picked.some((id) => field.showIf.optionIds.includes(id))) continue
    }
    visible.add(field.id)
  }
  return visible
}

/** Turn a stored response's answers into form values (for editing). */
export const valuesFromAnswers = (answers = []) =>
  Object.fromEntries(answers.map((a) => [a.fieldId, { value: a.value ?? null, otherText: a.otherText || "", files: a.files || [] }]))

export const formatDateTime = (value) => {
  if (!value) return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
}

/** "in 2 days", "in 3 hours", "in 12 minutes" — for open/close countdowns. */
export const relativeTime = (value, now = Date.now()) => {
  if (!value) return ""
  const diff = new Date(value).getTime() - now
  const abs = Math.abs(diff)
  const units = [
    ["day", 86400000],
    ["hour", 3600000],
    ["minute", 60000],
  ]
  for (const [unit, ms] of units) {
    if (abs >= ms || unit === "minute") {
      const n = Math.max(1, Math.round(abs / ms))
      const text = `${n} ${unit}${n === 1 ? "" : "s"}`
      return diff >= 0 ? `in ${text}` : `${text} ago`
    }
  }
  return ""
}

/** <input type="datetime-local"> value <-> ISO. */
export const toLocalInput = (value) => {
  if (!value) return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  const pad = (n) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null)

export const formatBytes = (bytes) => {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

export const isImageFile = (file) => String(file?.contentType || "").startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(file?.originalName || "")
export const isPdfFile = (file) => file?.contentType === "application/pdf" || /\.pdf$/i.test(file?.originalName || "")

/** Drop "show if" rules whose question or options are gone or no longer above. */
export const cleanFields = (fields) => {
  const seen = new Map()
  return fields.map((field) => {
    let next = field
    if (field.showIf?.fieldId) {
      const parent = seen.get(field.showIf.fieldId)
      const optionIds = parent && CHOICE_TYPES.has(parent.type) ? field.showIf.optionIds.filter((id) => id === "__other__" ? parent.allowOther : parent.options.some((o) => o.id === id)) : []
      next = optionIds.length ? { ...field, showIf: { fieldId: field.showIf.fieldId, optionIds } } : { ...field, showIf: undefined }
    }
    seen.set(field.id, next)
    return next
  })
}

/** Answers in the form's current question order; answers to deleted questions come last. */
export const orderedAnswers = (fields = [], answers = []) => {
  const byField = new Map(answers.map((a) => [a.fieldId, a]))
  const rows = []
  for (const field of fields) {
    if (field.type === "section") {
      rows.push({ section: true, key: field.id, label: field.label })
      continue
    }
    rows.push({ key: field.id, label: field.label, answer: byField.get(field.id) || null })
    byField.delete(field.id)
  }
  for (const answer of byField.values()) rows.push({ key: answer.fieldId, label: `${answer.label} (removed question)`, answer })
  // Drop section headings with nothing after them.
  return rows.filter((row, i) => !row.section || (rows[i + 1] && !rows[i + 1].section))
}

// ---- CSV ----
const csvCell = (value) => {
  const text = value === null || value === undefined ? "" : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
export const downloadCsv = (filename, rows) => {
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export const safeFileName = (text) => String(text || "form").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "form"
