import { Check } from "lucide-react"

/** A form tag as a read-only coloured chip. */
export const TagChip = ({ tag, count, size }) => (
  <span className="fm-tag" data-color={tag?.color || "gray"} style={size === "sm" ? { fontSize: "var(--font-size-2xs, 10px)" } : undefined}>
    <span className="fm-tag-dot" aria-hidden="true" />
    {tag?.name}
    {count !== undefined && <span style={{ opacity: 0.75, fontVariantNumeric: "tabular-nums" }}>{count}</span>}
  </span>
)

/** One tag as an on/off toggle: filled when on, dashed when off. */
export const TagToggle = ({ tag, on, onToggle, busy, count, title }) => (
  <button
    type="button"
    className="fm-tag"
    data-color={tag.color || "gray"}
    aria-pressed={on ? "true" : "false"}
    disabled={busy}
    title={title || (on ? `Remove “${tag.name}”` : `Add “${tag.name}”`)}
    onClick={(event) => {
      event.stopPropagation()
      onToggle(!on)
    }}
  >
    {on ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : <span className="fm-tag-dot" aria-hidden="true" />}
    {tag.name}
    {count !== undefined && <span style={{ opacity: 0.75, fontVariantNumeric: "tabular-nums" }}>{count}</span>}
  </button>
)

/** Every tag of a form as toggles for one response. */
export const TagToggleRow = ({ tags = [], activeIds = [], onToggle, busyTagId }) => {
  const active = new Set((activeIds || []).map(String))
  return (
    <div className="fm-tag-row" onClick={(event) => event.stopPropagation()}>
      {tags.map((tag) => (
        <TagToggle
          key={tag._id}
          tag={tag}
          on={active.has(String(tag._id))}
          busy={busyTagId === String(tag._id)}
          onToggle={(on) => onToggle(tag, on)}
        />
      ))}
    </div>
  )
}

export default TagChip
