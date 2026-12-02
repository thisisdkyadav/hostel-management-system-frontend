import { useQuery } from "@tanstack/react-query"
import { Button, Card, Input, Switch, Textarea } from "hzero"
import { CalendarClock, Settings2, Users } from "lucide-react"
import MultiSelectDropdown from "@/components/common/MultiSelectDropdown"
import { queryKeys } from "@/lib/query"
import { formsApi } from "@/service"
import { formatDateTime, fromLocalInput, relativeTime, toLocalInput } from "./formsShared"

const Section = ({ icon, title, subtitle, children }) => {
  const Icon = icon
  return (
  <Card>
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-4)" }}>
      <div style={{ display: "flex", gap: "var(--spacing-3)", alignItems: "flex-start" }}>
        <span className="fm-q-icon">
          <Icon size={16} aria-hidden="true" />
        </span>
        <div>
          <div style={{ fontWeight: "var(--font-weight-semibold)", color: "var(--color-text-heading)" }}>{title}</div>
          {subtitle && <div className="fm-help">{subtitle}</div>}
        </div>
      </div>
      {children}
    </div>
  </Card>
  )
}

const Labelled = ({ label, help, children }) => (
  <label style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-1)" }}>
    <span style={{ fontSize: "var(--font-size-sm)", fontWeight: "var(--font-weight-medium)", color: "var(--color-text-body)" }}>{label}</span>
    {children}
    {help && <span className="fm-help" style={{ fontSize: "var(--font-size-xs)" }}>{help}</span>}
  </label>
)

/** Add hours/days to a local datetime value. */
const plus = (base, ms) => toLocalInput(new Date((base ? new Date(base).getTime() : Date.now()) + ms).toISOString())
const DURATIONS = [
  ["1 day", 86400000],
  ["3 days", 3 * 86400000],
  ["1 week", 7 * 86400000],
  ["2 weeks", 14 * 86400000],
  ["1 month", 30 * 86400000],
]

const durationText = (from, to) => {
  if (!from || !to) return ""
  const ms = new Date(to) - new Date(from)
  if (!(ms > 0)) return ""
  const days = Math.floor(ms / 86400000)
  const hours = Math.round((ms % 86400000) / 3600000)
  return [days && `${days} day${days === 1 ? "" : "s"}`, hours && `${hours} hour${hours === 1 ? "" : "s"}`].filter(Boolean).join(" ") || "under an hour"
}

/**
 * Schedule, audience and response settings for a form. Edits the page's
 * draft; nothing is saved until the page's Save.
 */
const FormSettingsPanel = ({ draft, onChange }) => {
  const { data: options } = useQuery({ queryKey: queryKeys.forms.audienceOptions(), queryFn: formsApi.audienceOptions, staleTime: 5 * 60000 })
  const settings = draft.settings || {}
  const audience = draft.audience || {}
  const setSettings = (patch) => onChange({ settings: { ...settings, ...patch } })
  const setAudience = (patch) => onChange({ audience: { ...audience, ...patch } })
  const rollText = (audience.rollNumbers || []).join("\n")
  const duration = durationText(draft.opensAt, draft.closesAt)
  const restricted = ["hostelIds", "degrees", "departments", "batches", "genders", "rollNumbers"].some((k) => (audience[k] || []).length)

  return (
    <div style={{ width: "100%", maxWidth: 820, margin: "0 auto", display: "flex", flexDirection: "column", gap: "var(--spacing-4)" }}>
      <Section icon={Settings2} title="Title & description" subtitle="Students see these at the top of the form.">
        <Labelled label="Title">
          <Input value={draft.title || ""} maxLength={200} onChange={(e) => onChange({ title: e.target.value })} />
        </Labelled>
        <Labelled label="Description" help="Instructions, deadlines, who to contact. Line breaks are kept.">
          <Textarea rows={4} value={draft.description || ""} maxLength={5000} onChange={(e) => onChange({ description: e.target.value })} />
        </Labelled>
      </Section>

      <Section icon={CalendarClock} title="When it accepts responses" subtitle="Leave a time empty for no limit. A published form only takes responses between these times.">
        <div className="fm-inline-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <Labelled label="Opens" help={draft.opensAt ? `${formatDateTime(draft.opensAt)} · ${relativeTime(draft.opensAt)}` : "As soon as it's published"}>
            <Input type="datetime-local" value={toLocalInput(draft.opensAt)} onChange={(e) => onChange({ opensAt: fromLocalInput(e.target.value) })} />
          </Labelled>
          <Labelled label="Closes" help={draft.closesAt ? `${formatDateTime(draft.closesAt)} · ${relativeTime(draft.closesAt)}` : "Until you close it"}>
            <Input type="datetime-local" value={toLocalInput(draft.closesAt)} min={toLocalInput(draft.opensAt) || undefined} onChange={(e) => onChange({ closesAt: fromLocalInput(e.target.value) })} />
          </Labelled>
        </div>
        <div style={{ display: "flex", gap: "var(--spacing-2)", flexWrap: "wrap", alignItems: "center" }}>
          <span className="fm-help" style={{ fontSize: "var(--font-size-xs)" }}>
            Open for:
          </span>
          {DURATIONS.map(([label, ms]) => (
            <Button key={label} size="sm" variant="ghost" onClick={() => onChange({ closesAt: fromLocalInput(plus(draft.opensAt, ms)) })}>
              {label}
            </Button>
          ))}
          {(draft.opensAt || draft.closesAt) && (
            <Button size="sm" variant="ghost" onClick={() => onChange({ opensAt: null, closesAt: null })}>
              Clear times
            </Button>
          )}
        </div>
        {duration && (
          <div className="fm-help">
            Open for <strong style={{ color: "var(--color-text-heading)" }}>{duration}</strong>
            {draft.opensAt ? "" : " from now"}.
          </div>
        )}
        {draft.opensAt && draft.closesAt && new Date(draft.closesAt) <= new Date(draft.opensAt) && (
          <div className="fm-error">The closing time must be after the opening time.</div>
        )}
      </Section>

      <Section
        icon={Users}
        title="Who can answer"
        subtitle={restricted ? "Only active students matching ALL the filters below (any value within a filter)." : "Every active student. Add filters to narrow it down."}
      >
        <div className="fm-inline-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <MultiSelectDropdown
            label="Hostels"
            placeholder="All hostels"
            options={(options?.hostels || []).map((h) => ({ value: h._id, label: h.name }))}
            selectedValues={audience.hostelIds || []}
            onChange={(values) => setAudience({ hostelIds: values })}
          />
          <MultiSelectDropdown label="Degrees" placeholder="All degrees" options={options?.degrees || []} selectedValues={audience.degrees || []} onChange={(values) => setAudience({ degrees: values })} />
          <MultiSelectDropdown
            label="Departments"
            placeholder="All departments"
            options={options?.departments || []}
            selectedValues={audience.departments || []}
            onChange={(values) => setAudience({ departments: values })}
          />
          <MultiSelectDropdown label="Batches" placeholder="All batches" options={options?.batches || []} selectedValues={audience.batches || []} onChange={(values) => setAudience({ batches: values })} />
          <MultiSelectDropdown label="Gender" placeholder="Everyone" options={options?.genders || ["Male", "Female", "Other"]} selectedValues={audience.genders || []} onChange={(values) => setAudience({ genders: values })} />
        </div>
        <Labelled label="Specific roll numbers" help={`Optional. One per line (or comma separated). ${(audience.rollNumbers || []).length ? `${audience.rollNumbers.length} listed.` : ""}`}>
          <Textarea
            rows={3}
            value={rollText}
            placeholder="e.g. 2301CS01"
            onChange={(e) => setAudience({ rollNumbers: e.target.value.split(/[\n,]/).map((r) => r.trimStart()) })}
            onBlur={(e) => setAudience({ rollNumbers: [...new Set(e.target.value.split(/[\n,\s]+/).map((r) => r.trim().toUpperCase()).filter(Boolean))] })}
          />
        </Labelled>
      </Section>

      <Section icon={Settings2} title="Responses">
        <Switch
          label="One response per student"
          description="Turn off for forms a student may submit many times (e.g. requests)."
          checked={settings.oneResponsePerStudent !== false}
          onChange={(e) => setSettings({ oneResponsePerStudent: e.target.checked })}
        />
        <Switch
          label="Students can edit after submitting"
          description="While the form is open. Tags and notes you add stay."
          checked={Boolean(settings.allowEdit)}
          onChange={(e) => setSettings({ allowEdit: e.target.checked })}
        />
        <Labelled label="Stop after this many responses" help="Leave empty for no limit.">
          <Input
            type="number"
            min={1}
            value={settings.maxResponses ?? ""}
            placeholder="No limit"
            onChange={(e) => setSettings({ maxResponses: e.target.value === "" ? null : Math.max(1, Math.floor(Number(e.target.value))) })}
            style={{ maxWidth: 200 }}
          />
        </Labelled>
        <Labelled label="Confirmation message" help="Shown to the student after they submit.">
          <Textarea
            rows={2}
            value={settings.confirmationMessage || ""}
            maxLength={2000}
            placeholder="Your response has been recorded."
            onChange={(e) => setSettings({ confirmationMessage: e.target.value })}
          />
        </Labelled>
      </Section>
    </div>
  )
}

export default FormSettingsPanel
