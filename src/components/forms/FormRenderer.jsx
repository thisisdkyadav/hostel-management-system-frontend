import { useRef, useState } from "react"
import { Checkbox, Input, Radio, Select, Spinner, Textarea } from "hzero"
import { FileText, Image as ImageIcon, Paperclip, UploadCloud, X } from "lucide-react"
import { getMediaUrl } from "@/utils/mediaUtils"
import { OTHER_OPTION_ID, acceptFor, formatBytes, isImageFile, isPdfFile, kindsLabel, visibleFieldIds } from "./formsShared"

const MB = 1024 * 1024

const kindOfFile = (file) => {
  const type = String(file.type || "")
  const name = String(file.name || "").toLowerCase()
  if (type.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/.test(name)) return "image"
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf"
  if (/\.(docx?|xlsx?|pptx?)$/.test(name)) return "document"
  return null
}

const FileIcon = ({ file }) => (isImageFile(file) ? <ImageIcon size={15} aria-hidden="true" /> : isPdfFile(file) ? <FileText size={15} aria-hidden="true" /> : <Paperclip size={15} aria-hidden="true" />)

/** Upload control for a file question: drop or pick, a list of uploaded files, remove. */
const FileAnswer = ({ field, files = [], onChange, upload, disabled, onError }) => {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(0)
  const [over, setOver] = useState(false)
  const room = field.maxFiles - files.length
  const canAdd = !disabled && Boolean(upload) && room > 0

  const addFiles = async (list) => {
    const picked = Array.from(list || [])
    if (!picked.length) return
    if (picked.length > room) {
      onError(`You can upload ${field.maxFiles} file${field.maxFiles === 1 ? "" : "s"} here`)
      return
    }
    for (const file of picked) {
      const kind = kindOfFile(file)
      if (!kind || !field.fileKinds.includes(kind)) {
        onError(`“${file.name}” is not allowed. Upload ${kindsLabel(field.fileKinds)}.`)
        return
      }
      if (file.size > field.maxSizeMb * MB) {
        onError(`“${file.name}” is larger than ${field.maxSizeMb} MB`)
        return
      }
    }
    onError("")
    const uploaded = []
    setBusy((n) => n + picked.length)
    try {
      for (const file of picked) {
        uploaded.push(await upload(field.id, file))
        setBusy((n) => n - 1)
      }
    } catch (error) {
      onError(error?.message || "Upload failed. Please try again.")
    } finally {
      setBusy(0)
      if (uploaded.length) onChange([...files, ...uploaded])
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-2)" }}>
      {files.length > 0 && (
        <div className="fm-files">
          {files.map((file) => (
            <span key={file.fileRef} className="fm-file">
              <FileIcon file={file} />
              <a className="fm-file-name" href={getMediaUrl(file.fileRef)} target="_blank" rel="noopener noreferrer" style={{ color: "inherit" }}>
                {file.originalName || "file"}
              </a>
              {file.size ? <span style={{ color: "var(--color-text-muted)", fontSize: "var(--font-size-xs)" }}>{formatBytes(file.size)}</span> : null}
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Remove ${file.originalName || "file"}`}
                  onClick={() => onChange(files.filter((f) => f.fileRef !== file.fileRef))}
                  style={{ border: 0, background: "transparent", color: "var(--color-text-muted)", cursor: "pointer", display: "inline-flex", padding: 0 }}
                >
                  <X size={14} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      {room > 0 && (
        <button
          type="button"
          className="fm-dropzone"
          data-over={over ? "true" : undefined}
          disabled={!canAdd || busy > 0}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            if (!canAdd) return
            event.preventDefault()
            setOver(true)
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(event) => {
            event.preventDefault()
            setOver(false)
            if (canAdd) addFiles(event.dataTransfer.files)
          }}
        >
          {busy > 0 ? <Spinner size="small" /> : <UploadCloud size={22} aria-hidden="true" />}
          <span style={{ fontWeight: "var(--font-weight-medium)", color: "var(--color-text-body)" }}>
            {busy > 0 ? "Uploading…" : upload ? "Click to upload or drop files here" : "Students upload files here"}
          </span>
          <span style={{ fontSize: "var(--font-size-xs)" }}>
            {kindsLabel(field.fileKinds)} · up to {field.maxSizeMb} MB each · {field.maxFiles === 1 ? "1 file" : `up to ${field.maxFiles} files`}
          </span>
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple={field.maxFiles > 1}
        accept={acceptFor(field.fileKinds)}
        onChange={(event) => addFiles(event.target.files)}
      />
    </div>
  )
}

/** The input for one question. `value` is { value, otherText, files }. */
export const FormFieldInput = ({ field, value = {}, onChange, upload, disabled, onLocalError }) => {
  const set = (patch) => onChange({ ...value, ...patch })
  const v = value.value

  switch (field.type) {
    case "short_text":
    case "email":
    case "phone":
      return (
        <Input
          type={field.type === "email" ? "email" : field.type === "phone" ? "tel" : "text"}
          value={v ?? ""}
          placeholder={field.placeholder || (field.type === "email" ? "name@example.com" : field.type === "phone" ? "Phone number" : "Your answer")}
          maxLength={field.maxLength || undefined}
          disabled={disabled}
          onChange={(event) => set({ value: event.target.value })}
        />
      )
    case "long_text":
      return (
        <Textarea
          rows={4}
          value={v ?? ""}
          placeholder={field.placeholder || "Your answer"}
          maxLength={field.maxLength || 10000}
          showCount={Boolean(field.maxLength)}
          disabled={disabled}
          onChange={(event) => set({ value: event.target.value })}
        />
      )
    case "number":
      return (
        <Input
          type="number"
          inputMode={field.integerOnly ? "numeric" : "decimal"}
          step={field.integerOnly ? 1 : "any"}
          min={field.min ?? undefined}
          max={field.max ?? undefined}
          value={v ?? ""}
          placeholder={field.placeholder || "Number"}
          disabled={disabled}
          onChange={(event) => set({ value: event.target.value })}
          style={{ maxWidth: 260 }}
        />
      )
    case "date":
      return <Input type="date" value={v ?? ""} disabled={disabled} onChange={(event) => set({ value: event.target.value })} style={{ maxWidth: 220 }} />
    case "time":
      return <Input type="time" value={v ?? ""} disabled={disabled} onChange={(event) => set({ value: event.target.value })} style={{ maxWidth: 180 }} />
    case "dropdown":
      return (
        <Select
          value={v ?? ""}
          disabled={disabled}
          placeholder="Choose"
          options={[
            { value: "", label: "Choose" },
            ...field.options.map((o) => ({ value: o.id, label: o.label })),
            ...(field.allowOther ? [{ value: OTHER_OPTION_ID, label: "Other…" }] : []),
          ]}
          onChange={(event) => set({ value: event.target.value || null })}
          style={{ maxWidth: 360 }}
        />
      )
    case "single_choice":
      return (
        <div className="fm-choices" role="radiogroup" aria-label={field.label}>
          {field.options.map((option) => (
            <Radio
              key={option.id}
              name={field.id}
              value={option.id}
              checked={v === option.id}
              disabled={disabled}
              label={option.label}
              onChange={() => set({ value: option.id })}
            />
          ))}
          {field.allowOther && (
            <div className="fm-other-row">
              <Radio name={field.id} value={OTHER_OPTION_ID} checked={v === OTHER_OPTION_ID} disabled={disabled} label="Other:" onChange={() => set({ value: OTHER_OPTION_ID })} />
              <Input
                size="sm"
                value={value.otherText || ""}
                disabled={disabled}
                maxLength={500}
                placeholder="Type here"
                onChange={(event) => set({ value: OTHER_OPTION_ID, otherText: event.target.value })}
              />
            </div>
          )}
          {v && !field.required && !disabled && (
            <button
              type="button"
              onClick={() => set({ value: null, otherText: "" })}
              style={{ alignSelf: "flex-start", border: 0, background: "transparent", color: "var(--color-text-muted)", fontSize: "var(--font-size-xs)", cursor: "pointer", padding: 0 }}
            >
              Clear selection
            </button>
          )}
        </div>
      )
    case "multi_choice": {
      const picked = Array.isArray(v) ? v : []
      const toggle = (id, on) => set({ value: on ? [...picked, id] : picked.filter((x) => x !== id) })
      return (
        <div className="fm-choices">
          {field.options.map((option) => (
            <Checkbox key={option.id} checked={picked.includes(option.id)} disabled={disabled} label={option.label} onChange={(event) => toggle(option.id, event.target.checked)} />
          ))}
          {field.allowOther && (
            <div className="fm-other-row">
              <Checkbox checked={picked.includes(OTHER_OPTION_ID)} disabled={disabled} label="Other:" onChange={(event) => toggle(OTHER_OPTION_ID, event.target.checked)} />
              <Input
                size="sm"
                value={value.otherText || ""}
                disabled={disabled}
                maxLength={500}
                placeholder="Type here"
                onChange={(event) =>
                  set({ otherText: event.target.value, value: event.target.value && !picked.includes(OTHER_OPTION_ID) ? [...picked, OTHER_OPTION_ID] : picked })
                }
              />
            </div>
          )}
          {(field.minSelections || field.maxSelections) && (
            <span className="fm-help">
              {field.minSelections && field.maxSelections
                ? field.minSelections === field.maxSelections
                  ? `Pick exactly ${field.minSelections}`
                  : `Pick ${field.minSelections} to ${field.maxSelections}`
                : field.minSelections
                  ? `Pick at least ${field.minSelections}`
                  : `Pick at most ${field.maxSelections}`}
            </span>
          )}
        </div>
      )
    }
    case "scale": {
      const points = []
      for (let n = field.scaleMin; n <= field.scaleMax; n += 1) points.push(n)
      return (
        <div className="fm-scale">
          {field.minLabel && <span className="fm-scale-label">{field.minLabel}</span>}
          <div className="fm-scale-points" role="radiogroup" aria-label={field.label}>
            {points.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                className="fm-scale-point"
                aria-checked={Number(v) === n}
                aria-pressed={Number(v) === n ? "true" : "false"}
                disabled={disabled}
                onClick={() => set({ value: !field.required && Number(v) === n ? null : n })}
              >
                {n}
              </button>
            ))}
          </div>
          {field.maxLabel && <span className="fm-scale-label">{field.maxLabel}</span>}
        </div>
      )
    }
    case "file":
      return <FileAnswer field={field} files={value.files || []} onChange={(files) => set({ files })} upload={upload} disabled={disabled} onError={onLocalError} />
    default:
      return null
  }
}

/**
 * A whole form, Google-Forms style: one card per question, sections as
 * headings, questions hidden until their "show if" condition holds.
 */
const FormRenderer = ({ fields = [], values = {}, onChange, errors = {}, upload, disabled, preview }) => {
  const [localErrors, setLocalErrors] = useState({})
  const visible = visibleFieldIds(fields, values)

  return (
    <>
      {fields
        .filter((field) => visible.has(field.id))
        .map((field) => {
          if (field.type === "section") {
            return (
              <div key={field.id} className="fm-fill-section">
                <h2 style={{ margin: 0, fontSize: "var(--font-size-lg)", fontWeight: "var(--font-weight-semibold)", color: "var(--color-text-heading)" }}>{field.label}</h2>
                {field.description && <p className="fm-help" style={{ margin: 0 }}>{field.description}</p>}
              </div>
            )
          }
          const error = localErrors[field.id] || errors[field.id]
          return (
            <section key={field.id} className="fm-fill-q" data-invalid={error ? "true" : undefined} id={`fm-q-${field.id}`}>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-1)" }}>
                <div className="fm-q-title">
                  {field.label || <span style={{ color: "var(--color-text-placeholder)" }}>Untitled question</span>}
                  {field.required && (
                    <span className="fm-required" aria-label="required">
                      *
                    </span>
                  )}
                </div>
                {field.description && <div className="fm-help">{field.description}</div>}
              </div>
              <FormFieldInput
                field={field}
                value={values[field.id]}
                disabled={disabled}
                upload={preview ? null : upload}
                onChange={(next) => {
                  onChange(field.id, next)
                  if (localErrors[field.id]) setLocalErrors((prev) => ({ ...prev, [field.id]: "" }))
                }}
                onLocalError={(message) => setLocalErrors((prev) => ({ ...prev, [field.id]: message }))}
              />
              {error && (
                <div className="fm-error" role="alert">
                  {error}
                </div>
              )}
            </section>
          )
        })}
      {preview && fields.some((f) => f.type === "file") && (
        <p className="fm-help" style={{ textAlign: "center" }}>
          File uploads are turned off in the preview.
        </p>
      )}
    </>
  )
}

export default FormRenderer
