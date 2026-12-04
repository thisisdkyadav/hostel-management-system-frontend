import { useMemo, useState } from "react"
import { Alert, Button, HStack, Input, Label, Surface, Text, VStack } from "hzero"
import { Download, Loader2, UserX } from "lucide-react"
import { ELIGIBILITY_MODE_ALL_ACTIVE, ELIGIBILITY_MODE_ALL_HOSTELLERS, ELIGIBILITY_MODE_CUSTOM } from "./diningPeriodHelpers"

const rupees = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
const count = (value) => Number(value || 0).toLocaleString("en-IN")

const cell = { padding: "var(--spacing-2) var(--spacing-3)", whiteSpace: "nowrap" }
const ROW_LIMIT = 300

const FILTERS = [
  { id: "all", label: "All" },
  { id: "eligible", label: "Allowed" },
  { id: "funds", label: "Not enough funds" },
  { id: "problem", label: "Not in SMS / not active" },
]

const matchesFilter = (row, filter) => {
  if (filter === "eligible") return row.eligible
  if (filter === "funds") return !row.eligible && row.problem === "Not enough funds"
  if (filter === "problem") return !row.eligible && row.problem && row.problem !== "Not enough funds"
  return true
}

const Tile = ({ label, value, hint, tone }) => (
  <Surface bg="var(--color-bg-secondary)" padding={3} radius="lg" border="1px solid var(--color-border-primary)" style={{ minWidth: 0 }}>
    <Text as="span" size="xs" color="muted" style={{ display: "block" }}>{label}</Text>
    <Text as="span" weight="semibold" style={{ display: "block", fontSize: "var(--font-size-xl)", color: tone || "var(--color-text-heading)" }}>{value}</Text>
    {hint && <Text as="span" size="xs" color="muted" style={{ display: "block" }}>{hint}</Text>}
  </Surface>
)

/**
 * Eligibility tab of the dining-period form: who is in, with counts per
 * category, the funds rule, the uploaded-CSV breakdown and the export.
 * `preview` comes from POST /admin/dining-periods/eligibility-preview.
 */
const PeriodEligibilityPanel = ({
  formData,
  onModeChange,
  onRequireFundsChange,
  onRemoveRolls,
  csvInput,
  preview,
  loading,
  error,
  onExport,
  exporting,
}) => {
  const [filter, setFilter] = useState("all")
  const [search, setSearch] = useState("")
  const mode = formData.eligibilityMode
  const counts = preview?.counts
  const custom = mode === ELIGIBILITY_MODE_CUSTOM
  const csv = preview?.csv
  const days = preview?.periodDays || 0
  const needed = (preview?.rate || 0) * days

  const rows = useMemo(() => {
    if (!custom || !preview?.students) return []
    const query = search.trim().toUpperCase()
    return preview.students.filter((row) => matchesFilter(row, filter) &&
      (!query || row.rollNumber.includes(query) || String(row.name || "").toUpperCase().includes(query)))
  }, [custom, preview, filter, search])

  const modeButton = (value, label, total) => (
    <Button type="button" variant={mode === value ? "primary" : "secondary"} onClick={() => onModeChange(value)}>
      {label}{total != null && <span style={{ opacity: 0.8, marginLeft: 6 }}>· {count(total)}</span>}
    </Button>
  )

  const notUsable = csv ? [...csv.notFound, ...csv.inactive] : []

  return (
    <VStack gap="large">
      <VStack gap="small">
        <Label required>Who can take part</Label>
        <HStack gap="small" style={{ flexWrap: "wrap" }}>
          {modeButton(ELIGIBILITY_MODE_ALL_HOSTELLERS, "All Hostellers", counts?.allHostellers)}
          {modeButton(ELIGIBILITY_MODE_ALL_ACTIVE, "All Active Students", counts?.allActive)}
          {modeButton(ELIGIBILITY_MODE_CUSTOM, "Custom Roll Number CSV", custom ? csv?.uploaded ?? formData.eligibleRollNumbers.length : null)}
        </HStack>
        <Text color="muted" size="sm">
          {mode === ELIGIBILITY_MODE_ALL_HOSTELLERS
            ? "Every active student except day scholars."
            : mode === ELIGIBILITY_MODE_ALL_ACTIVE
              ? "Every active student, day scholars included."
              : "Only the active students on the uploaded roll list."}
        </Text>
        {custom && csvInput}
      </VStack>

      <Surface bg="var(--color-bg-secondary)" padding={4} radius="lg" border="1px solid var(--color-border-primary)">
        <HStack justify="between" align="start" gap={3}>
          <span style={{ flex: 1 }}>
            <Label htmlFor="requireFunds" style={{ cursor: "pointer" }}>Only students with enough funds</Label>
            <Text as="span" color="muted" size="sm" style={{ display: "block" }}>
              A student is allowed only if their semester funds (institute + HCU) minus what their earlier periods
              cost cover every day of this period at the daily rate. Earlier periods count every allocated day:
              rebates are not taken into account here, so money left over from rebates doesn’t buy a new period.
              Applies to self-selection, manual and bulk assignment, and auto-allocation.
            </Text>
          </span>
          <label style={{ display: "inline-flex", alignItems: "center", gap: "var(--spacing-2)", whiteSpace: "nowrap", cursor: "pointer" }}>
            <input id="requireFunds" type="checkbox" checked={formData.requireFunds} onChange={(e) => onRequireFundsChange(e.target.checked)} />
            <Text as="span" color="secondary" size="sm" weight="medium">{formData.requireFunds ? "On" : "Off"}</Text>
          </label>
        </HStack>
      </Surface>

      {error && <Alert type="warning" icon>{error}</Alert>}
      {!preview && !error && (
        <Text color="muted" size="sm">
          {loading ? <><Loader2 size={14} style={{ animation: "spin 1s linear infinite", verticalAlign: "middle" }} /> Counting students…</> : "Pick the semester and dates on the Schedule tab to see the counts."}
        </Text>
      )}

      {preview && (
        <VStack gap="small">
          <HStack justify="between" align="center" gap={3} wrap>
            <Label>Eligible students {loading && <Loader2 size={14} style={{ animation: "spin 1s linear infinite", verticalAlign: "middle" }} />}</Label>
            <Button type="button" variant="secondary" size="sm" onClick={onExport} loading={exporting} disabled={exporting || !preview.mode.eligible}>
              <Download size={16} /> Export eligible (CSV)
            </Button>
          </HStack>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "var(--spacing-2)" }}>
            <Tile label={custom ? "Active on the list" : "In this category"} value={count(preview.mode.inCategory)} />
            <Tile label="Allowed" value={count(preview.mode.eligible)} tone="var(--color-success)"
              hint={preview.fundsChecked ? "funds cover the period" : "funds not checked"} />
            {preview.fundsChecked && (
              <Tile label="Not enough funds" value={count(preview.mode.withoutFunds)} tone={preview.mode.withoutFunds ? "var(--color-danger)" : undefined} />
            )}
            {preview.fundsChecked && (
              <Tile label="Needed per student" value={rupees(needed)} hint={`${days} days × ${rupees(preview.rate)}`} />
            )}
          </div>
          {formData.requireFunds && !preview.fundsChecked && (
            <Alert type="info" icon>Funds aren’t checked until the period has a semester and a daily rate above ₹0.</Alert>
          )}
        </VStack>
      )}

      {custom && csv && (
        <VStack gap="small">
          <Label>Uploaded list</Label>
          <Text size="sm" color="secondary">
            {count(csv.uploaded)} roll numbers · {count(csv.active)} active students
            {csv.notFound.length > 0 && <> · <strong>{count(csv.notFound.length)} not in SMS</strong></>}
            {csv.inactive.length > 0 && <> · <strong>{count(csv.inactive.length)} not active</strong></>}
          </Text>
          {notUsable.length > 0 && (
            <Alert type="warning" icon>
              <HStack justify="between" align="center" gap={3} wrap>
                <span>The period can’t be saved with roll numbers that aren’t active students.</span>
                <Button type="button" size="sm" variant="secondary" onClick={() => onRemoveRolls(notUsable)}>
                  <UserX size={16} /> Remove these {notUsable.length}
                </Button>
              </HStack>
            </Alert>
          )}
          <HStack gap="small" wrap align="center">
            {FILTERS.map((item) => (
              <Button key={item.id} type="button" size="sm" variant={filter === item.id ? "primary" : "ghost"} onClick={() => setFilter(item.id)}>
                {item.label} ({count(preview.students.filter((row) => matchesFilter(row, item.id)).length)})
              </Button>
            ))}
            <div style={{ flex: 1, minWidth: 160 }}>
              <Input placeholder="Search roll or name" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </HStack>
          <div style={{ maxHeight: 320, overflow: "auto", border: "1px solid var(--color-border-primary)", borderRadius: "var(--radius-lg)" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--font-size-sm)" }}>
              <thead>
                <tr style={{ background: "var(--color-bg-secondary)", textAlign: "left", position: "sticky", top: 0 }}>
                  <th style={cell}>Roll number</th>
                  <th style={cell}>Name</th>
                  {preview.fundsChecked && <th style={{ ...cell, textAlign: "right" }}>Funds left (no rebates)</th>}
                  {preview.fundsChecked && <th style={{ ...cell, textAlign: "right" }}>Needed</th>}
                  <th style={cell}>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, ROW_LIMIT).map((row) => (
                  <tr key={row.rollNumber} style={{ borderTop: "1px solid var(--color-border-primary)" }}>
                    <td style={{ ...cell, fontFamily: "var(--font-mono, monospace)" }}>{row.rollNumber}</td>
                    <td style={{ ...cell, whiteSpace: "normal" }}>{row.name || "—"}</td>
                    {preview.fundsChecked && <td style={{ ...cell, textAlign: "right" }}>{row.problem === "Not in SMS" ? "—" : rupees(row.available)}</td>}
                    {preview.fundsChecked && <td style={{ ...cell, textAlign: "right" }}>{row.problem === "Not in SMS" ? "—" : rupees(row.required)}</td>}
                    <td style={{ ...cell, color: row.eligible ? "var(--color-success)" : "var(--color-danger)" }}>
                      {row.eligible ? "Allowed" : row.problem === "Not enough funds" ? `Short by ${rupees(row.shortBy)}` : row.problem}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td style={{ ...cell, color: "var(--color-text-muted)" }} colSpan={5}>No students here.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {rows.length > ROW_LIMIT && (
            <Text size="xs" color="muted">Showing {ROW_LIMIT} of {count(rows.length)}. Search or export for the rest.</Text>
          )}
        </VStack>
      )}
    </VStack>
  )
}

export default PeriodEligibilityPanel
