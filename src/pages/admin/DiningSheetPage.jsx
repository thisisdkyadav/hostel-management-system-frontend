import { useEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, ChevronDown, Download, FileSpreadsheet, FileText, Search } from "lucide-react"
import { adminApi } from "../../service"
import WorkbookGrid, { WorkbookTabs } from "@/components/sheet/WorkbookGrid"
import { escapeCsvValue } from "@/utils/csvExport"

/*
 * Dining Sheet: the college mess workbook, computed live and read-only.
 * "Master" = each student's funds (institute + HCU), bill per dining period,
 * total and balance. One tab per dining period = days, long / short rebates,
 * payable days and bill per caterer, then the student's total; the last row
 * adds each column up (what each caterer is owed).
 */

const MASTER = "master"

const money = (value) => {
  const amount = Number(value || 0)
  if (!amount) return "0"
  return amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })
}
const count = (value) => (value ? String(value) : "0")
const dayLabel = (key) => (key ? new Date(`${key}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "")
const rangeLabel = (fromKey, toKey) => (fromKey ? `${dayLabel(fromKey)} – ${dayLabel(toKey)}` : "")

/** Short markers on a student's period cell; `title` explains them. */
const flagsOf = (entry) => {
  if (!entry) return []
  const flags = []
  if (entry.partial) flags.push({ code: "P", text: `Own dates: ${entry.partial.startDay ? `from ${dayLabel(entry.partial.startDay)}` : "from the start"} ${entry.partial.endDay ? `until ${dayLabel(entry.partial.endDay)}` : "to the end"}` })
  if (entry.movedMidPeriod) flags.push({ code: "M", text: "Changed caterer during the period" })
  if (entry.stoppedAfter) flags.push({ code: "S", text: `Stopped after ${dayLabel(entry.stoppedAfter)}` })
  const pay = entry.catererPay?.basis
  if (pay === "eaten") flags.push({ code: "A", text: `Auto-allocated: student billed every day (no rebates); caterer paid only for the ${entry.catererDays} days they ate` })
  else if (entry.unregistered) flags.push({ code: "A", text: "Auto-allocated: no rebates until marked registered" })
  if (pay === "from-day") flags.push({ code: "L", text: `Card taken late: caterer paid from ${dayLabel(entry.catererPay.fromDay)}${entry.catererPay.note ? ` (${entry.catererPay.note})` : ""}` })
  if (pay === "none") flags.push({ code: "N", text: `No card taken: caterer not paid${entry.catererPay.note ? ` (${entry.catererPay.note})` : ""}` })
  return flags
}

const Flags = ({ entry }) => flagsOf(entry).map((flag) => <span key={flag.code} className="wb-flag">{flag.code}</span>)

// fill/headFill: the master paints these navy; the period tabs light blue.
const identityColumns = (group, fill = "identity", headFill) => [
  { key: "roll", label: "Roll No", width: 104, frozen: true, fill, headFill, group, render: (r) => r.rollNumber, value: (r) => r.rollNumber, total: () => "Total" },
  { key: "name", label: "Name", width: 190, frozen: true, fill, headFill, group, render: (r) => r.name, value: (r) => r.name, title: (r) => r.email },
  { key: "hostel", label: "Hostel", width: 96, fill, headFill, group, render: (r) => r.hostel, value: (r) => r.hostel },
  { key: "room", label: "Room", width: 70, fill, headFill, group, render: (r) => [r.unit, r.room].filter(Boolean).join("-"), value: (r) => [r.unit, r.room].filter(Boolean).join("-") },
  { key: "course", label: "Course", width: 80, fill, headFill, group, render: (r) => r.course, value: (r) => r.course },
  { key: "dept", label: "Department", width: 150, fill, headFill, group, render: (r) => r.department, value: (r) => r.department },
]

const buildMasterColumns = (sheet) => {
  const identity = { id: "identity", label: "Student", tone: "master" }
  const funds = { id: "funds", label: "Funds", tone: "master" }
  const bills = { id: "bills", label: "Bill per dining period", tone: "period" }
  const totals = { id: "totals", label: "Semester", tone: "master" }
  const sum = (field) => sheet.rows.reduce((acc, row) => acc + Number(row[field] || 0), 0)
  return [
    ...identityColumns(identity, "navy", "navy"),
    { key: "institute", label: "Institute fee", width: 112, align: "right", fill: "navy", headFill: "navy", group: funds, render: (r) => money(r.instituteAmount), value: (r) => r.instituteAmount, total: () => money(sheet.summary.institute), totalValue: () => sheet.summary.institute },
    { key: "hcu", label: "HCU", width: 86, align: "right", fill: "navy", headFill: "navy", group: funds, render: (r) => money(r.hcuAmount), value: (r) => r.hcuAmount, total: () => money(sheet.summary.hcu), totalValue: () => sheet.summary.hcu },
    { key: "funds", label: "Total funds", width: 112, align: "right", fill: "navy", headFill: "navy", group: funds, render: (r) => money(r.funds), value: (r) => r.funds, total: () => money(sheet.summary.institute + sheet.summary.hcu), totalValue: () => sheet.summary.institute + sheet.summary.hcu },
    ...sheet.periods.map((period) => ({
      key: `p-${period.id}`,
      label: `${rangeLabel(period.fromKey, period.toKey)} · ₹${period.dailyRate}`,
      hint: `${rangeLabel(period.fromKey, period.toKey)}: ${period.days} days at ₹${period.dailyRate}/day`,
      width: 124,
      align: "right",
      fill: "blue",
      headFill: "blue",
      group: bills,
      render: (r) => {
        const entry = r.periods[period.id]
        if (!entry) return <span className="wb-muted">—</span>
        return <>{money(entry.amount)}<Flags entry={entry} /></>
      },
      title: (r) => {
        const entry = r.periods[period.id]
        if (!entry) return "Not in this period"
        return [`${entry.caterer} · ${rangeLabel(entry.fromKey, entry.toKey)}`, `${entry.days} days − ${entry.rebateDays} rebate = ${entry.payableDays} × ₹${period.dailyRate}`, ...flagsOf(entry).map((flag) => flag.text)].join("\n")
      },
      value: (r) => r.periods[period.id]?.amount ?? "",
      total: () => money(sheet.totals[period.id]?.amount),
      totalValue: () => sheet.totals[period.id]?.amount || 0,
    })),
    { key: "bill", label: "Bill total", width: 100, align: "right", fill: "navy", headFill: "navy", group: totals, render: (r) => money(r.billTotal), value: (r) => r.billTotal, total: () => money(sheet.summary.bills), totalValue: () => sheet.summary.bills },
    { key: "todate", label: "Charged so far", width: 104, align: "right", fill: "navy", headFill: "navy", group: totals, render: (r) => money(r.chargedToDate), value: (r) => r.chargedToDate, total: () => money(sum("chargedToDate")), totalValue: () => sum("chargedToDate") },
    {
      key: "balance",
      label: "Balance",
      hint: "Total funds − bill total (for the whole semester)",
      width: 100,
      align: "right",
      fill: "navy",
      headFill: "navy",
      group: totals,
      render: (r) => <span className={r.balance < 0 ? "wb-negative" : undefined}>{money(r.balance)}</span>,
      value: (r) => r.balance,
      total: () => money(sheet.summary.balance),
      totalValue: () => sheet.summary.balance,
    },
  ]
}

const TALLY = [
  { field: "days", label: "Days", width: 60, fill: "identity" },
  { field: "longDays", label: "Long rebate", width: 62, fill: "identity" },
  { field: "shortDays", label: "Short rebate", width: 62, fill: "identity" },
  { field: "rebateDays", label: "Total rebate", width: 62 },
  { field: "payableDays", label: "Payable days", width: 64 },
]

const buildPeriodColumns = (sheet, period) => {
  const identity = { id: "identity", label: "Student", tone: "date" }
  const stay = { id: "stay", label: rangeLabel(period.fromKey, period.toKey), tone: "date" }
  const total = sheet.totals[period.id] || {}
  const columns = [
    ...identityColumns(identity).filter((column) => ["roll", "name", "hostel", "room"].includes(column.key)),
    {
      key: "caterer",
      label: "Caterer",
      width: 130,
      fill: "grey",
      headFill: "grey-head",
      group: stay,
      render: (r) => <>{r.periods[period.id]?.caterer}<Flags entry={r.periods[period.id]} /></>,
      title: (r) => flagsOf(r.periods[period.id]).map((flag) => flag.text).join("\n"),
      value: (r) => r.periods[period.id]?.caterer || "",
      total: () => `${total.students || 0} students`,
      totalValue: () => `${total.students || 0} students`,
    },
    {
      key: "inmess",
      label: "In the mess",
      width: 118,
      fill: "identity",
      group: stay,
      render: (r) => rangeLabel(r.periods[period.id]?.fromKey, r.periods[period.id]?.toKey),
      value: (r) => rangeLabel(r.periods[period.id]?.fromKey, r.periods[period.id]?.toKey),
    },
  ]

  period.caterers.forEach((caterer) => {
    const group = {
      id: `c-${caterer.id}`,
      label: caterer.name,
      title: `${caterer.name}: serves ${rangeLabel(caterer.fromKey, caterer.toKey)} (${caterer.days} days)`,
      tone: "plain",
    }
    const part = (r) => r.periods[period.id]?.byCaterer?.[caterer.id]
    const catererTotal = total.byCaterer?.[caterer.id] || {}
    TALLY.forEach((tally) => columns.push({
      key: `c-${caterer.id}-${tally.field}`,
      label: tally.label,
      width: tally.width,
      align: "center",
      fill: tally.fill,
      group,
      render: (r) => (part(r) ? count(part(r)[tally.field]) : ""),
      value: (r) => (part(r) ? part(r)[tally.field] : ""),
      total: () => count(catererTotal[tally.field]),
      totalValue: () => catererTotal[tally.field] || 0,
    }))
    columns.push({
      key: `c-${caterer.id}-amount`,
      label: "Student Bill",
      width: 88,
      align: "right",
      fill: "bill",
      group,
      render: (r) => (part(r) ? money(part(r).amount) : ""),
      value: (r) => (part(r) ? part(r).amount : ""),
      total: () => money(catererTotal.amount),
      totalValue: () => catererTotal.amount || 0,
    }, {
      key: `c-${caterer.id}-caterer`,
      label: "Caterer Bill",
      width: 88,
      align: "right",
      fill: "bill",
      group,
      title: (r) => (part(r) ? `${part(r).catererDays} paid days${part(r).catererDays !== part(r).payableDays ? ` (student billed ${part(r).payableDays})` : ""}` : ""),
      render: (r) => (part(r) ? money(part(r).catererAmount) : ""),
      value: (r) => (part(r) ? part(r).catererAmount : ""),
      total: () => money(catererTotal.catererAmount),
      totalValue: () => catererTotal.catererAmount || 0,
    })
  })

  const student = { id: "student", label: "Student total", tone: "bill" }
  TALLY.forEach((tally) => columns.push({
    key: `t-${tally.field}`,
    label: tally.label,
    width: tally.width,
    align: "center",
    group: student,
    render: (r) => count(r.periods[period.id]?.[tally.field]),
    value: (r) => r.periods[period.id]?.[tally.field] ?? "",
    total: () => count(total[tally.field]),
    totalValue: () => total[tally.field] || 0,
  }))
  columns.push(
    { key: "t-rate", label: "Rate", width: 56, align: "right", group: student, render: () => money(period.dailyRate), value: () => period.dailyRate },
    {
      key: "t-amount",
      label: "Bill",
      width: 96,
      align: "right",
      fill: "bill",
      group: student,
      render: (r) => money(r.periods[period.id]?.amount),
      value: (r) => r.periods[period.id]?.amount ?? "",
      total: () => money(total.amount),
      totalValue: () => total.amount || 0,
    },
    {
      key: "t-caterer",
      label: "Caterer Bill",
      width: 96,
      align: "right",
      fill: "bill",
      group: student,
      render: (r) => money(r.periods[period.id]?.catererAmount),
      value: (r) => r.periods[period.id]?.catererAmount ?? "",
      total: () => money(total.catererAmount),
      totalValue: () => total.catererAmount || 0,
    },
  )
  return columns
}

const download = (content, filename, type) => {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

const headerOf = (column) => (column.group?.label ? `${column.group.label} · ${column.label}` : column.label)

const toCsv = (columns, rows) => {
  const lines = [columns.map((column) => escapeCsvValue(headerOf(column))).join(",")]
  rows.forEach((row) => lines.push(columns.map((column) => escapeCsvValue(column.value ? column.value(row) : "")).join(",")))
  lines.push(columns.map((column) => escapeCsvValue(column.totalValue ? column.totalValue() : column.key === "roll" ? "Total" : "")).join(","))
  return `\uFEFF${lines.join("\n")}`
}

// Excel 2003 XML workbook: every tab as a sheet, with the workbook's fills.
// [background, text]: the workbook's own colours (see WorkbookGrid.css).
const XLS_FILLS = {
  navy: ["#215F9A", "#FFFFFF"],
  blue: ["#4E95D9", "#FFFFFF"],
  identity: ["#C1E5F5", "#000000"],
  grey: ["#A6A6A6", "#000000"],
  "grey-head": ["#D9D9D9", "#000000"],
  bill: ["#E8E8E8", "#000000"],
  funds: ["#E6EBF0", "#000000"],
  total: ["#F4F6F8", "#000000"],
}
const XLS_TONES = {
  master: ["#215F9A", "#FFFFFF"],
  period: ["#4E95D9", "#FFFFFF"],
  date: ["#0B76A0", "#FFFFFF"],
  identity: ["#0B76A0", "#FFFFFF"],
  bill: ["#E8E8E8", "#000000"],
  plain: ["#F2F2F2", "#1F2328"],
}
const xmlEscape = (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
const sheetName = (label) => label.replace(/[\\/?*[\]:]/g, " ").slice(0, 31)

const toXls = (tabs) => {
  const styles = [
    `<Style ss:ID="Default"><Font ss:FontName="Aptos Narrow" ss:Size="11"/><Alignment ss:Vertical="Center"/></Style>`,
    `<Style ss:ID="label"><Font ss:FontName="Aptos Narrow" ss:Bold="1"/><Interior ss:Color="#F2F2F2" ss:Pattern="Solid"/><Alignment ss:WrapText="1" ss:Vertical="Bottom"/></Style>`,
    `<Style ss:ID="foot"><Font ss:FontName="Aptos Narrow" ss:Bold="1"/><Interior ss:Color="#F2F2F2" ss:Pattern="Solid"/></Style>`,
    ...Object.entries(XLS_TONES).map(([tone, [bg, fg]]) => `<Style ss:ID="g-${tone}"><Font ss:FontName="Aptos Narrow" ss:Bold="1" ss:Color="${fg}"/><Interior ss:Color="${bg}" ss:Pattern="Solid"/><Alignment ss:Horizontal="Center"/></Style>`),
    ...Object.entries(XLS_FILLS).map(([fill, [bg, fg]]) => `<Style ss:ID="f-${fill}"><Font ss:FontName="Aptos Narrow" ss:Color="${fg}"/><Interior ss:Color="${bg}" ss:Pattern="Solid"/></Style>`),
    ...Object.entries(XLS_FILLS).map(([fill, [bg, fg]]) => `<Style ss:ID="l-${fill}"><Font ss:FontName="Aptos Narrow" ss:Bold="1" ss:Color="${fg}"/><Interior ss:Color="${bg}" ss:Pattern="Solid"/><Alignment ss:WrapText="1" ss:Vertical="Bottom"/></Style>`),
  ]
  const cell = (value, style) => {
    const isNumber = typeof value === "number" && Number.isFinite(value)
    return `<Cell${style ? ` ss:StyleID="${style}"` : ""}><Data ss:Type="${isNumber ? "Number" : "String"}">${xmlEscape(isNumber ? value : value ?? "")}</Data></Cell>`
  }
  const sheets = tabs.map(({ label, columns, rows }) => {
    const groupRow = []
    columns.forEach((column, index) => {
      const id = column.group?.id || `__${column.key}`
      const previous = columns[index - 1]
      if (previous && (previous.group?.id || `__${previous.key}`) === id) {
        groupRow[groupRow.length - 1].span += 1
      } else {
        groupRow.push({ label: column.group?.label || "", tone: column.group?.tone || "plain", span: 1 })
      }
    })
    const head1 = `<Row>${groupRow.map((g) => `<Cell ss:StyleID="g-${g.tone}"${g.span > 1 ? ` ss:MergeAcross="${g.span - 1}"` : ""}><Data ss:Type="String">${xmlEscape(g.label)}</Data></Cell>`).join("")}</Row>`
    const head2 = `<Row>${columns.map((column) => cell(column.label, column.headFill ? `l-${column.headFill}` : "label")).join("")}</Row>`
    const body = rows.map((row) => `<Row>${columns.map((column) => cell(column.value ? column.value(row) : "", column.fill ? `f-${column.fill}` : null)).join("")}</Row>`).join("")
    const foot = `<Row>${columns.map((column) => cell(column.totalValue ? column.totalValue() : column.key === "roll" ? "Total" : "", "foot")).join("")}</Row>`
    const widths = columns.map((column) => `<Column ss:Width="${Math.round((column.width || 90) * 0.75)}"/>`).join("")
    return `<Worksheet ss:Name="${xmlEscape(sheetName(label))}"><Table>${widths}${head1}${head2}${body}${foot}</Table><WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel"><FreezePanes/><FrozenNoSplit/><SplitHorizontal>2</SplitHorizontal><TopRowBottomPane>2</TopRowBottomPane><SplitVertical>2</SplitVertical><LeftColumnRightPane>2</LeftColumnRightPane></WorksheetOptions></Worksheet>`
  })
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles>${styles.join("")}</Styles>
${sheets.join("\n")}
</Workbook>`
}

const toolbarButton = {
  display: "inline-flex",
  alignItems: "center",
  gap: "var(--spacing-1)",
  padding: "var(--spacing-1-5) var(--spacing-2)",
  border: "var(--border-1) solid var(--color-border-input)",
  borderRadius: "var(--radius-sm)",
  backgroundColor: "var(--color-bg-primary)",
  fontSize: "var(--font-size-xs)",
  color: "var(--color-text-body)",
  cursor: "pointer",
  whiteSpace: "nowrap",
}

const fieldStyle = {
  padding: "var(--spacing-1-5) var(--spacing-2)",
  border: "var(--border-1) solid var(--color-border-input)",
  borderRadius: "var(--radius-sm)",
  backgroundColor: "var(--color-bg-secondary)",
  fontSize: "var(--font-size-xs)",
  color: "var(--color-text-primary)",
  outline: "none",
}

const DiningSheetPage = () => {
  const { billingPeriodId } = useParams()
  const navigate = useNavigate()
  const billingBase = useLocation().pathname.startsWith("/dining-office") ? "/dining-office/dining-billing" : "/admin/dining-billing"
  // The chosen tab belongs to one semester; switching semester starts on Master.
  const [tabPick, setTabPick] = useState({ semester: billingPeriodId, tab: MASTER })
  const tab = tabPick.semester === billingPeriodId ? tabPick.tab : MASTER
  const setTab = (next) => setTabPick({ semester: billingPeriodId, tab: next })
  const [search, setSearch] = useState("")
  const [hostel, setHostel] = useState("")
  const [exportOpen, setExportOpen] = useState(false)
  const exportRef = useRef(null)

  const sheetQuery = useQuery({
    queryKey: ["dining-sheet", billingPeriodId],
    queryFn: () => adminApi.getDiningSheet(billingPeriodId),
    enabled: Boolean(billingPeriodId),
  })
  const semestersQuery = useQuery({
    queryKey: ["dining-semester-options"],
    queryFn: () => adminApi.getDiningSemesterOptions(),
    staleTime: 60_000,
  })
  const sheet = sheetQuery.data

  useEffect(() => {
    if (!exportOpen) return undefined
    const close = (event) => { if (!exportRef.current?.contains(event.target)) setExportOpen(false) }
    document.addEventListener("mousedown", close)
    return () => document.removeEventListener("mousedown", close)
  }, [exportOpen])

  const tabs = useMemo(() => [
    { id: MASTER, label: "Master", tone: "master" },
    ...(sheet?.periods || []).map((period) => ({
      id: period.id,
      label: rangeLabel(period.fromKey, period.toKey),
      title: `${rangeLabel(period.fromKey, period.toKey)} · ₹${period.dailyRate}/day${period.isArchived ? " (archived)" : ""}`,
    })),
  ], [sheet])

  const activePeriod = sheet?.periods.find((period) => period.id === tab) || null

  const hostels = useMemo(() => [...new Set((sheet?.rows || []).map((row) => row.hostel).filter(Boolean))].sort(), [sheet])

  const columnsFor = (tabId) => {
    if (!sheet) return []
    const period = sheet.periods.find((entry) => entry.id === tabId)
    return period ? buildPeriodColumns(sheet, period) : buildMasterColumns(sheet)
  }
  const rowsFor = (tabId, { filtered = true } = {}) => {
    if (!sheet) return []
    const term = search.trim().toLowerCase()
    return sheet.rows.filter((row) => {
      if (tabId !== MASTER && !row.periods[tabId]) return false
      if (!filtered) return true
      if (hostel && row.hostel !== hostel) return false
      if (term && !String(row.rollNumber).toLowerCase().includes(term) && !String(row.name).toLowerCase().includes(term)) return false
      return true
    })
  }

  const columns = useMemo(() => columnsFor(tab), [sheet, tab]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = useMemo(() => rowsFor(tab), [sheet, tab, search, hostel]) // eslint-disable-line react-hooks/exhaustive-deps
  const isFiltered = Boolean(search.trim() || hostel)

  const fileBase = `dining_sheet_${(sheet?.semester?.name || "semester").replace(/\s+/g, "_")}`
  const exportCsv = () => {
    setExportOpen(false)
    const label = activePeriod ? `${activePeriod.fromKey}_to_${activePeriod.toKey}` : "master"
    download(toCsv(columns, rows), `${fileBase}_${label}.csv`, "text/csv;charset=utf-8;")
  }
  const exportXls = () => {
    setExportOpen(false)
    const workbook = tabs.map((entry) => ({ label: entry.label, columns: columnsFor(entry.id), rows: rowsFor(entry.id, { filtered: false }) }))
    download(toXls(workbook), `${fileBase}.xls`, "application/vnd.ms-excel;charset=utf-8;")
  }

  const semesterOptions = semestersQuery.data || []
  const info = sheet
    ? activePeriod
      ? `${rows.length}${isFiltered ? ` of ${rowsFor(tab, { filtered: false }).length}` : ""} students · ${activePeriod.days} days at ₹${activePeriod.dailyRate}/day · bills ₹${money(sheet.totals[activePeriod.id]?.amount)}`
      : `${rows.length}${isFiltered ? ` of ${sheet.rows.length}` : ""} students · funds ₹${money(sheet.summary.institute + sheet.summary.hcu)} · bills ₹${money(sheet.summary.bills)} · balance ₹${money(sheet.summary.balance)}`
    : ""

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", backgroundColor: "var(--color-bg-page)", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "var(--spacing-2)", padding: "var(--spacing-2) var(--spacing-3)", backgroundColor: "var(--color-bg-primary)", borderBottom: "var(--border-1) solid var(--color-border-primary)", flexShrink: 0 }}>
        <button type="button" style={toolbarButton} onClick={() => navigate(`${billingBase}/${billingPeriodId}`)} title="Back to the semester">
          <ArrowLeft size={14} /> Semester
        </button>
        <select
          aria-label="Semester"
          style={{ ...fieldStyle, fontWeight: 600, maxWidth: 220 }}
          value={billingPeriodId}
          onChange={(event) => navigate(`${billingBase}/${event.target.value}/sheet`)}
        >
          {!semesterOptions.some((option) => option.id === billingPeriodId) && <option value={billingPeriodId}>{sheet?.semester?.name || "Semester"}</option>}
          {semesterOptions.map((option) => (
            <option key={option.id} value={option.id}>{option.name}{option.isArchived ? " (archived)" : ""}</option>
          ))}
        </select>
        <div style={{ position: "relative", width: 200 }}>
          <Search size={13} style={{ position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)", color: "var(--color-text-muted)" }} />
          <input
            type="search"
            aria-label="Search roll number or name"
            placeholder="Roll number or name"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ ...fieldStyle, width: "100%", paddingLeft: 26 }}
          />
        </div>
        {hostels.length > 1 && (
          <select aria-label="Hostel" style={fieldStyle} value={hostel} onChange={(event) => setHostel(event.target.value)}>
            <option value="">All hostels</option>
            {hostels.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        )}
        <div ref={exportRef} style={{ position: "relative" }}>
          <button type="button" style={toolbarButton} onClick={() => setExportOpen((open) => !open)} disabled={!sheet} aria-expanded={exportOpen}>
            <Download size={14} /> Export <ChevronDown size={12} />
          </button>
          {exportOpen && (
            <div style={{ position: "absolute", top: "calc(100% + 4px)", left: 0, zIndex: 20, minWidth: 230, padding: "var(--spacing-1)", backgroundColor: "var(--color-bg-primary)", border: "var(--border-1) solid var(--color-border-primary)", borderRadius: "var(--radius-md)", boxShadow: "var(--shadow-lg)" }}>
              <button type="button" onClick={exportXls} style={{ ...toolbarButton, border: 0, width: "100%", padding: "var(--spacing-2)" }}>
                <FileSpreadsheet size={14} /> Whole workbook (Excel, all tabs)
              </button>
              <button type="button" onClick={exportCsv} style={{ ...toolbarButton, border: 0, width: "100%", padding: "var(--spacing-2)" }}>
                <FileText size={14} /> This tab as CSV{isFiltered ? " (filtered)" : ""}
              </button>
            </div>
          )}
        </div>
        <span style={{ flex: 1, minWidth: 160, textAlign: "right", fontSize: "var(--font-size-xs)", color: "var(--color-text-muted)" }}>
          {info}
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "var(--spacing-3)", padding: "var(--spacing-1) var(--spacing-3)", fontSize: "var(--font-size-2xs, 11px)", color: "var(--color-text-muted)", backgroundColor: "var(--color-bg-secondary)", borderBottom: "var(--border-1) solid var(--color-border-light)", flexShrink: 0 }}>
        <span>Read-only · computed live from allocations, rebates and funds.</span>
        <span><strong>P</strong> own dates</span>
        <span><strong>M</strong> changed caterer</span>
        <span><strong>S</strong> stopped early</span>
        <span><strong>A</strong> auto-allocated (caterer paid for days eaten)</span>
        <span><strong>L</strong> card taken late</span>
        <span><strong>N</strong> no card taken</span>
      </div>

      {sheetQuery.isLoading ? (
        <div className="wb"><div className="wb-empty">Loading the sheet…</div></div>
      ) : sheetQuery.isError ? (
        <div className="wb"><div className="wb-empty">Unable to load this semester&apos;s sheet.</div></div>
      ) : (
        <WorkbookGrid
          columns={columns}
          rows={rows}
          getRowId={(row) => row.studentUserId}
          totals={rows.length ? {} : null}
          emptyMessage={isFiltered ? "No students match the filters." : activePeriod ? "No students in this dining period yet." : "No students in this semester yet: allocate students or add funds."}
        />
      )}

      <WorkbookTabs tabs={tabs} activeId={tab} onChange={setTab} />
    </div>
  )
}

export default DiningSheetPage
