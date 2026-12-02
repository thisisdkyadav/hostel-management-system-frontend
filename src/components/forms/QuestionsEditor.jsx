import { useState } from "react"
import { Button, Checkbox, IconButton, Input, Select, Switch, Textarea } from "hzero"
import { ArrowDown, ArrowUp, Copy, GitBranch, Plus, Table2, Trash2, X } from "lucide-react"
import { CHOICE_TYPES, FIELD_TYPES, FIELD_TYPE_BY_VALUE, FILE_KINDS, TEXT_TYPES, blankField, cleanFields, newId } from "./formsShared"

const MAX_FIELDS = 150
const MAX_OPTIONS = 100

const numberOrNull = (text) => (text === "" || text === null || text === undefined ? null : Number(text))

/** Change a question's type, keeping what still makes sense (label, options, …). */
const retype = (field, type) => {
  const base = blankField(type)
  const next = { ...base, id: field.id, label: field.label, description: field.description, required: type === "section" ? false : field.required, showIf: field.showIf, showInTable: field.showInTable }
  if (CHOICE_TYPES.has(type) && CHOICE_TYPES.has(field.type)) {
    next.options = field.options
    next.allowOther = type === "dropdown" ? false : field.allowOther
  }
  if (TEXT_TYPES.has(type) && TEXT_TYPES.has(field.type)) Object.assign(next, { placeholder: field.placeholder, minLength: field.minLength, maxLength: field.maxLength })
  return next
}

const SmallLabel = ({ children }) => <span style={{ fontSize: "var(--font-size-xs)", color: "var(--color-text-muted)", fontWeight: "var(--font-weight-medium)" }}>{children}</span>
const Labelled = ({ label, children }) => (
  <label style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-1)" }}>
    <SmallLabel>{label}</SmallLabel>
    {children}
  </label>
)

const OptionsEditor = ({ field, update }) => {
  const options = field.options || []
  const setOptions = (next) => update({ options: next })
  const marker = field.type === "single_choice" ? "circle" : field.type === "multi_choice" ? "square" : "number"
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-2)" }}>
      {options.map((option, index) => (
        <div key={option.id} className="fm-option-row">
          <span className="fm-option-marker" data-shape={marker} aria-hidden="true">
            {marker === "number" ? `${index + 1}.` : null}
          </span>
          <Input
            size="sm"
            value={option.label}
            aria-label={`Option ${index + 1}`}
            maxLength={300}
            onChange={(event) => setOptions(options.map((o) => (o.id === option.id ? { ...o, label: event.target.value } : o)))}
            onKeyDown={(event) => {
              if (event.key === "Enter" && options.length < MAX_OPTIONS) {
                event.preventDefault()
                const next = [...options]
                next.splice(index + 1, 0, { id: newId("o"), label: "" })
                setOptions(next)
                requestAnimationFrame(() => event.target.closest(".fm-q-body")?.querySelectorAll('input[aria-label^="Option"]')[index + 1]?.focus())
              }
            }}
            style={{ flex: 1 }}
          />
          <IconButton size="sm" variant="ghost" aria-label="Move option up" disabled={index === 0} onClick={() => {
            const next = [...options]
            ;[next[index - 1], next[index]] = [next[index], next[index - 1]]
            setOptions(next)
          }} icon={<ArrowUp size={14} />} />
          <IconButton size="sm" variant="ghost" aria-label="Remove option" disabled={options.length <= 1} onClick={() => setOptions(options.filter((o) => o.id !== option.id))} icon={<X size={14} />} />
        </div>
      ))}
      {field.allowOther && (
        <div className="fm-option-row">
          <span className="fm-option-marker" data-shape={marker} aria-hidden="true" />
          <span style={{ flex: 1, color: "var(--color-text-muted)", fontSize: "var(--font-size-sm)" }}>Other… (student types an answer)</span>
          <IconButton size="sm" variant="ghost" aria-label="Remove Other" onClick={() => update({ allowOther: false })} icon={<X size={14} />} />
        </div>
      )}
      <div style={{ display: "flex", gap: "var(--spacing-2)", flexWrap: "wrap", alignItems: "center" }}>
        <Button size="sm" variant="ghost" disabled={options.length >= MAX_OPTIONS} onClick={() => setOptions([...options, { id: newId("o"), label: `Option ${options.length + 1}` }])}>
          <Plus size={14} /> Add option
        </Button>
        {field.type !== "dropdown" && !field.allowOther && (
          <Button size="sm" variant="ghost" onClick={() => update({ allowOther: true })}>
            Add “Other”
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            const text = window.prompt("Paste options, one per line")
            if (!text) return
            const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
            const keep = options.filter((o) => o.label.trim() && !/^Option \d+$/.test(o.label))
            setOptions([...keep, ...lines.map((label) => ({ id: newId("o"), label }))].slice(0, MAX_OPTIONS))
          }}
        >
          Paste list
        </Button>
      </div>
    </div>
  )
}

const TypeSettings = ({ field, update }) => {
  if (CHOICE_TYPES.has(field.type)) {
    return (
      <>
        <OptionsEditor field={field} update={update} />
        {field.type === "multi_choice" && (
          <div className="fm-inline-grid">
            <Labelled label="Pick at least">
              <Input size="sm" type="number" min={0} value={field.minSelections ?? ""} placeholder="No minimum" onChange={(e) => update({ minSelections: numberOrNull(e.target.value) })} />
            </Labelled>
            <Labelled label="Pick at most">
              <Input size="sm" type="number" min={1} value={field.maxSelections ?? ""} placeholder="No limit" onChange={(e) => update({ maxSelections: numberOrNull(e.target.value) })} />
            </Labelled>
          </div>
        )}
      </>
    )
  }
  if (field.type === "short_text" || field.type === "long_text") {
    return (
      <div className="fm-inline-grid">
        <Labelled label="Placeholder">
          <Input size="sm" value={field.placeholder || ""} maxLength={200} onChange={(e) => update({ placeholder: e.target.value })} />
        </Labelled>
        <Labelled label="Min characters">
          <Input size="sm" type="number" min={0} value={field.minLength ?? ""} onChange={(e) => update({ minLength: numberOrNull(e.target.value) })} />
        </Labelled>
        <Labelled label="Max characters">
          <Input size="sm" type="number" min={1} max={10000} value={field.maxLength ?? ""} onChange={(e) => update({ maxLength: numberOrNull(e.target.value) })} />
        </Labelled>
      </div>
    )
  }
  if (field.type === "number") {
    return (
      <div className="fm-inline-grid" style={{ alignItems: "end" }}>
        <Labelled label="Minimum">
          <Input size="sm" type="number" value={field.min ?? ""} onChange={(e) => update({ min: numberOrNull(e.target.value) })} />
        </Labelled>
        <Labelled label="Maximum">
          <Input size="sm" type="number" value={field.max ?? ""} onChange={(e) => update({ max: numberOrNull(e.target.value) })} />
        </Labelled>
        <Checkbox label="Whole numbers only" checked={Boolean(field.integerOnly)} onChange={(e) => update({ integerOnly: e.target.checked })} />
      </div>
    )
  }
  if (field.type === "scale") {
    return (
      <div className="fm-inline-grid">
        <Labelled label="From">
          <Select size="sm" value={String(field.scaleMin ?? 1)} options={["0", "1"]} onChange={(e) => update({ scaleMin: Number(e.target.value) })} />
        </Labelled>
        <Labelled label="To">
          <Select size="sm" value={String(field.scaleMax ?? 5)} options={["2", "3", "4", "5", "6", "7", "8", "9", "10"]} onChange={(e) => update({ scaleMax: Number(e.target.value) })} />
        </Labelled>
        <Labelled label="Low end label">
          <Input size="sm" value={field.minLabel || ""} maxLength={60} placeholder="e.g. Poor" onChange={(e) => update({ minLabel: e.target.value })} />
        </Labelled>
        <Labelled label="High end label">
          <Input size="sm" value={field.maxLabel || ""} maxLength={60} placeholder="e.g. Excellent" onChange={(e) => update({ maxLabel: e.target.value })} />
        </Labelled>
      </div>
    )
  }
  if (field.type === "file") {
    const kinds = field.fileKinds || []
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-3)" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-1-5)" }}>
          <SmallLabel>Allowed file types</SmallLabel>
          <div style={{ display: "flex", gap: "var(--spacing-4)", flexWrap: "wrap" }}>
            {FILE_KINDS.map((kind) => (
              <Checkbox
                key={kind.value}
                label={kind.label}
                checked={kinds.includes(kind.value)}
                onChange={(e) => {
                  const next = e.target.checked ? [...kinds, kind.value] : kinds.filter((k) => k !== kind.value)
                  if (next.length) update({ fileKinds: next })
                }}
              />
            ))}
          </div>
        </div>
        <div className="fm-inline-grid">
          <Labelled label="Max files">
            <Select size="sm" value={String(field.maxFiles ?? 1)} options={["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]} onChange={(e) => update({ maxFiles: Number(e.target.value) })} />
          </Labelled>
          <Labelled label="Max size per file">
            <Select size="sm" value={String(field.maxSizeMb ?? 5)} options={[1, 2, 5, 10].map((n) => ({ value: String(n), label: `${n} MB` }))} onChange={(e) => update({ maxSizeMb: Number(e.target.value) })} />
          </Labelled>
        </div>
      </div>
    )
  }
  return null
}

/** "Show this question only if …" — an earlier choice question and the answers that reveal it. */
const ConditionEditor = ({ field, parents, update }) => {
  const parent = parents.find((p) => p.id === field.showIf?.fieldId)
  if (!field.showIf) return null
  const optionIds = field.showIf.optionIds || []
  const choices = parent ? [...parent.options, ...(parent.allowOther ? [{ id: "__other__", label: "Other" }] : [])] : []
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-2)", padding: "var(--spacing-3)", borderRadius: "var(--radius-md)", background: "var(--color-bg-secondary)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--spacing-2)" }}>
        <GitBranch size={14} aria-hidden="true" style={{ color: "var(--color-text-muted)" }} />
        <SmallLabel>Show this question only when</SmallLabel>
        <span style={{ flex: 1 }} />
        <IconButton size="sm" variant="ghost" aria-label="Remove condition" onClick={() => update({ showIf: undefined })} icon={<X size={14} />} />
      </div>
      <Select
        size="sm"
        value={field.showIf.fieldId || ""}
        options={[{ value: "", label: "Pick a question above" }, ...parents.map((p) => ({ value: p.id, label: p.label || "Untitled question" }))]}
        onChange={(e) => update({ showIf: { fieldId: e.target.value, optionIds: [] } })}
      />
      {parent && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--spacing-2) var(--spacing-4)" }}>
          <SmallLabel>is answered with any of:</SmallLabel>
          {choices.map((option) => (
            <Checkbox
              key={option.id}
              size="small"
              label={option.label || "(blank)"}
              checked={optionIds.includes(option.id)}
              onChange={(e) => update({ showIf: { fieldId: parent.id, optionIds: e.target.checked ? [...optionIds, option.id] : optionIds.filter((id) => id !== option.id) } })}
            />
          ))}
        </div>
      )}
    </div>
  )
}

const QuestionCard = ({ field, index, total, active, onActivate, update, move, duplicate, remove, parents }) => {
  const meta = FIELD_TYPE_BY_VALUE[field.type] || FIELD_TYPES[0]
  const Icon = meta.icon
  const isSection = field.type === "section"

  if (!active) {
    return (
      <div className="fm-q" data-type={field.type}>
        <button type="button" className="fm-q-summary" onClick={onActivate}>
          <span className="fm-q-icon">
            <Icon size={16} aria-hidden="true" />
          </span>
          <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "var(--spacing-0-5)" }}>
            <span className="fm-q-title" style={{ fontSize: isSection ? "var(--font-size-lg)" : undefined }}>
              {field.label || <span style={{ color: "var(--color-text-placeholder)" }}>{isSection ? "Untitled section" : "Untitled question"}</span>}
              {field.required && <span className="fm-required">*</span>}
            </span>
            <span style={{ display: "flex", gap: "var(--spacing-3)", flexWrap: "wrap", fontSize: "var(--font-size-xs)", color: "var(--color-text-muted)" }}>
              <span>{meta.label}</span>
              {CHOICE_TYPES.has(field.type) && <span>{field.options?.length || 0} options</span>}
              {field.showIf?.fieldId && (
                <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                  <GitBranch size={12} /> conditional
                </span>
              )}
              {field.showInTable && (
                <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                  <Table2 size={12} /> shown in table
                </span>
              )}
            </span>
          </span>
          <span style={{ fontSize: "var(--font-size-xs)", color: "var(--color-text-muted)" }}>{index + 1}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="fm-q" data-active="true" data-type={field.type}>
      <div className="fm-q-body" style={{ paddingTop: "var(--spacing-4)" }}>
        <div style={{ display: "flex", gap: "var(--spacing-3)", flexWrap: "wrap", alignItems: "flex-start" }}>
          <div style={{ flex: "1 1 320px", minWidth: 0 }}>
            <Input
              value={field.label}
              autoFocus={!field.label}
              placeholder={isSection ? "Section title" : "Question"}
              maxLength={500}
              aria-label={isSection ? "Section title" : "Question"}
              onChange={(e) => update({ label: e.target.value })}
            />
          </div>
          <div style={{ flex: "0 1 220px", minWidth: 180 }}>
            <Select
              value={field.type}
              aria-label="Question type"
              options={FIELD_TYPES.map((t) => ({ value: t.value, label: t.label }))}
              onChange={(e) => update(retype(field, e.target.value), true)}
            />
          </div>
        </div>
        <Textarea
          rows={2}
          value={field.description || ""}
          placeholder={isSection ? "Description (optional)" : "Help text (optional)"}
          maxLength={2000}
          onChange={(e) => update({ description: e.target.value })}
        />
        <TypeSettings field={field} update={update} />
        <ConditionEditor field={field} parents={parents} update={update} />

        <div className="fm-q-tools">
          {!isSection && <Switch size="small" label="Required" checked={Boolean(field.required)} onChange={(e) => update({ required: e.target.checked })} />}
          {!isSection && (
            <Switch size="small" label="Column in table" checked={Boolean(field.showInTable)} onChange={(e) => update({ showInTable: e.target.checked })} />
          )}
          {!field.showIf && parents.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => update({ showIf: { fieldId: parents[parents.length - 1].id, optionIds: [] } })}>
              <GitBranch size={14} /> Add condition
            </Button>
          )}
          <span className="fm-spacer" />
          <IconButton size="sm" variant="ghost" aria-label="Move up" disabled={index === 0} onClick={() => move(-1)} icon={<ArrowUp size={16} />} />
          <IconButton size="sm" variant="ghost" aria-label="Move down" disabled={index === total - 1} onClick={() => move(1)} icon={<ArrowDown size={16} />} />
          <IconButton size="sm" variant="ghost" aria-label="Duplicate" onClick={duplicate} icon={<Copy size={16} />} />
          <IconButton size="sm" variant="ghost" aria-label="Delete" onClick={remove} icon={<Trash2 size={16} />} />
        </div>
      </div>
    </div>
  )
}

/** Type picker shown under the list (and between questions) to add a question. */
const AddQuestion = ({ onAdd, disabled }) => {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)} disabled={disabled} style={{ alignSelf: "center" }}>
        <Plus size={16} /> Add question
      </Button>
    )
  }
  return (
    <div className="fm-q" style={{ padding: "var(--spacing-4)", display: "flex", flexDirection: "column", gap: "var(--spacing-3)" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <SmallLabel>Pick a question type</SmallLabel>
        <span style={{ flex: 1 }} />
        <IconButton size="sm" variant="ghost" aria-label="Cancel" onClick={() => setOpen(false)} icon={<X size={14} />} />
      </div>
      <div className="fm-type-grid">
        {FIELD_TYPES.map((type) => {
          const Icon = type.icon
          return (
            <button
              key={type.value}
              type="button"
              className="fm-type-btn"
              onClick={() => {
                onAdd(type.value)
                setOpen(false)
              }}
            >
              <Icon size={16} aria-hidden="true" />
              {type.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Google-Forms-like question list: click a question to edit it, everything
 * else stays compact. Changes are local until the page's Save.
 */
const QuestionsEditor = ({ fields, onChange, locked }) => {
  const [activeId, setActiveId] = useState(fields[0]?.id || null)

  const setAt = (index, next) => onChange(fields.map((f, i) => (i === index ? next : f)))
  const add = (type) => {
    const field = blankField(type)
    const index = fields.findIndex((f) => f.id === activeId)
    const insertAt = index >= 0 ? index + 1 : fields.length
    const next = [...fields]
    next.splice(insertAt, 0, field)
    onChange(next)
    setActiveId(field.id)
  }

  return (
    <div className="fm-builder">
      {locked && (
        <div style={{ padding: "var(--spacing-3) var(--spacing-4)", borderRadius: "var(--radius-md)", background: "var(--color-warning-bg)", color: "var(--color-warning-text)", fontSize: "var(--font-size-sm)" }}>
          This form already has responses. You can still edit it — existing answers keep the question text they were given with, but avoid
          deleting questions or options people have already answered.
        </div>
      )}
      {fields.map((field, index) => (
        <QuestionCard
          key={field.id}
          field={field}
          index={index}
          total={fields.length}
          active={field.id === activeId}
          onActivate={() => setActiveId(field.id)}
          parents={fields.slice(0, index).filter((f) => CHOICE_TYPES.has(f.type))}
          update={(patch, replace) => setAt(index, replace ? patch : { ...field, ...patch })}
          move={(delta) => {
            const next = [...fields]
            const target = index + delta
            ;[next[index], next[target]] = [next[target], next[index]]
            onChange(cleanFields(next))
          }}
          duplicate={() => {
            const copy = { ...structuredClone(field), id: newId("q"), label: field.label ? `${field.label} (copy)` : "" }
            if (copy.options) copy.options = copy.options.map((o) => ({ ...o, id: newId("o") }))
            const next = [...fields]
            next.splice(index + 1, 0, copy)
            onChange(next)
            setActiveId(copy.id)
          }}
          remove={() => {
            const next = fields.filter((f) => f.id !== field.id)
            onChange(cleanFields(next))
            setActiveId(next[Math.min(index, next.length - 1)]?.id || null)
          }}
        />
      ))}
      {fields.length === 0 && (
        <p className="fm-help" style={{ textAlign: "center", padding: "var(--spacing-6)" }}>
          No questions yet.
        </p>
      )}
      <AddQuestion onAdd={add} disabled={fields.length >= MAX_FIELDS} />
    </div>
  )
}

export default QuestionsEditor
