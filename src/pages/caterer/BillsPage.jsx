import { useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { Alert, Button, Card, DataTable, ErrorState, FilterTabs, Heading, Page, SearchInput, Select, StatCards, Tag, Text } from "hzero"
import { CalendarDays, Download, IndianRupee, Users, UtensilsCrossed } from "lucide-react"
import PageHeader from "@/components/common/PageHeader"
import { catererApi } from "@/service"
import { queryKeys } from "@/lib/query"
import { downloadCsv, periodOptionLabel } from "@/components/dining/caterer/meal-records/mealRecordsHelpers"

const rupees = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`
const shortDay = (key) => (key ? new Date(`${key}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "")

// How the caterer is paid for a student. Order = order shown.
const BASES = {
  all: { label: "Regular", tone: "default", explain: "Paid for every day the student was with you, minus approved rebate days." },
  eaten: { label: "Auto-allocated", tone: "primary", explain: "The student never chose a caterer and was allocated to you. They are billed for every day, but you are paid only for the days they ate at least one meal." },
  "from-day": { label: "Card taken late", tone: "warning", explain: "Paid from the day the student took their mess card." },
  none: { label: "No card taken", tone: "danger", explain: "The student never took a mess card, so you are not paid for them." },
  intern: { label: "Interns/PRJ", tone: "success", explain: "Interns and project students staying in H4 with mess. Paid for every day of the stay they paid for." },
}

const basisDetail = (row) => {
  if (row.basis === "eaten") return `Ate on ${row.eatenDays} of ${row.days} days`
  if (row.basis === "from-day") return row.fromDay ? `Card from ${shortDay(row.fromDay)}` : "Card date not set"
  if (row.basis === "none") return "Not paid"
  if (row.basis === "intern") return `${row.days} day${row.days === 1 ? "" : "s"} of stay`
  return row.rebateDays ? `${row.rebateDays} rebate day${row.rebateDays === 1 ? "" : "s"}` : "No rebates"
}

const columns = [
  {
    key: "student",
    header: "Student",
    render: (row) => (
      <div>
        <Text size="sm" weight="medium">{row.student.name || "-"}</Text>
        <Text size="xs" color="muted">{row.student.rollNumber}{row.student.hostel?.name ? ` · ${row.student.hostel.name}` : ""}</Text>
      </div>
    ),
  },
  { key: "basis", header: "How paid", render: (row) => (
    <div>
      <Tag size="sm" color={BASES[row.basis]?.tone}>{BASES[row.basis]?.label || row.basis}</Tag>
      <Text size="xs" color="muted" style={{ marginTop: 2 }}>{basisDetail(row)}{row.note ? ` · ${row.note}` : ""}</Text>
    </div>
  ) },
  { key: "days", header: "Days with you", render: (row) => <Text size="sm">{row.days}</Text> },
  { key: "rebate", header: "Rebate days", render: (row) => <Text size="sm">{row.rebateDays ? `${row.rebateDays} (${row.longDays} long, ${row.shortDays} short)` : "-"}</Text> },
  { key: "paidDays", header: "Paid days", render: (row) => <Text size="sm" weight="medium">{row.catererDays}</Text> },
  { key: "amount", header: "Amount", render: (row) => <Text size="sm" weight="medium" style={{ whiteSpace: "nowrap" }}>{rupees(row.catererAmount)}</Text> },
]

const csvCell = (value) => {
  const text = String(value ?? "")
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const BillsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const [basis, setBasis] = useState("all-rows")
  const [search, setSearch] = useState("")

  const optionsQuery = useQuery({
    queryKey: [...queryKeys.caterer.all, "bill-options"],
    queryFn: () => catererApi.getBillOptions(),
    refetchOnWindowFocus: false,
  })
  const periods = useMemo(() => optionsQuery.data?.periods || [], [optionsQuery.data])
  const periodParam = searchParams.get("period")
  const period = periods.find((item) => item.id === periodParam)
    || periods.find((item) => item.id === optionsQuery.data?.currentPeriodId)
    || periods[0]
    || null
  const periodId = period?.id || ""

  const billQuery = useQuery({
    queryKey: [...queryKeys.caterer.all, "bill", periodId],
    queryFn: () => catererApi.getBill({ periodId }),
    enabled: Boolean(periodId),
    placeholderData: keepPreviousData,
  })
  const bill = billQuery.data
  const rows = useMemo(() => bill?.rows || [], [bill])
  const counts = useMemo(() => rows.reduce((acc, row) => ({ ...acc, [row.basis]: (acc[row.basis] || 0) + 1 }), {}), [rows])
  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return rows.filter((row) => (basis === "all-rows" || row.basis === basis)
      && (!needle || `${row.student.name} ${row.student.rollNumber}`.toLowerCase().includes(needle)))
  }, [rows, basis, search])

  const tabs = [
    { value: "all-rows", label: "All", count: rows.length },
    ...Object.entries(BASES).filter(([key]) => counts[key]).map(([value, item]) => ({ value, label: item.label, count: counts[value] })),
  ]
  const totals = bill?.totals
  const inProgress = bill && bill.today < bill.period.endDate
  const rate = bill?.period?.dailyRate || 0

  const pickPeriod = (id) => {
    const next = new URLSearchParams(searchParams)
    next.set("period", id)
    setSearchParams(next, { replace: true })
  }

  const exportCsv = () => {
    const header = ["Roll No", "Name", "Hostel", "How paid", "Detail", "Note", "Days with you", "Long rebate days", "Short rebate days", "Days ate (auto-allocated)", "Student billed days", "Paid days", "Amount"]
    const lines = rows.map((row) => [
      row.student.rollNumber, row.student.name, row.student.hostel?.name || "", BASES[row.basis]?.label || row.basis, basisDetail(row), row.note,
      row.days, row.longDays, row.shortDays, row.basis === "eaten" ? row.eatenDays : "", row.payableDays, row.catererDays, row.catererAmount,
    ].map(csvCell).join(","))
    downloadCsv(`bill-${bill.caterer.name}-${bill.period.startDate}-to-${bill.period.endDate}.csv`.replace(/\s+/g, "-"), [header.join(","), ...lines].join("\n"))
  }

  const stats = totals ? [
    { title: inProgress ? "Bill so far" : "Bill", value: rupees(inProgress ? totals.toDate.catererAmount : totals.catererAmount), subtitle: inProgress ? `${rupees(totals.catererAmount)} if every day runs as planned` : `${totals.catererDays} paid days × ${rupees(rate)}`, icon: <IndianRupee size={22} />, color: "var(--color-success)" },
    { title: "Students", value: totals.students, subtitle: "Allocated to you in this period", icon: <Users size={22} />, color: "var(--color-primary)" },
    { title: "Paid days", value: inProgress ? totals.toDate.catererDays : totals.catererDays, subtitle: `${totals.days} student-days with you, ${totals.rebateDays} on rebate`, icon: <CalendarDays size={22} />, color: "var(--color-info)" },
    { title: "Unpaid days", value: Math.max(0, totals.payableDays - totals.catererDays), subtitle: "Students billed, you not paid (see How paid)", icon: <UtensilsCrossed size={22} />, color: "var(--color-warning)" },
  ] : []

  return (
    <Page>
      <PageHeader title="Bills" subtitle="What you are paid for each dining period, and why">
        {bill && (
          <Button variant="secondary" onClick={exportCsv} disabled={!rows.length}>
            <Download size={18} /> Download CSV
          </Button>
        )}
      </PageHeader>
      <Page.Body>
        {optionsQuery.isError ? (
          <ErrorState message="Could not load dining periods." onRetry={() => optionsQuery.refetch()} />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-5)" }}>
            <div style={{ maxWidth: 360 }}>
              <Select
                value={periodId}
                onChange={(event) => pickPeriod(event.target.value)}
                options={periods.map((item) => ({ value: item.id, label: periodOptionLabel(item) }))}
                placeholder={optionsQuery.isPending ? "Loading periods..." : "No dining periods"}
              />
            </div>

            {billQuery.isError && !bill ? (
              <ErrorState message="Could not load the bill." onRetry={() => billQuery.refetch()} />
            ) : (
              <>
                {bill && inProgress && (
                  <Alert type="info" icon>
                    This period runs until {shortDay(bill.period.endDate)}. Figures marked "so far" count days up to today; the bill is final once the period ends.
                  </Alert>
                )}
                {totals && <StatCards stats={stats} columns={4} />}

                {bill && (
                  <Card>
                    <Heading as="h3" size="lg" weight="bold" color="heading" style={{ margin: "0 0 var(--spacing-2)" }}>How you are paid</Heading>
                    <Text size="sm" color="muted" style={{ margin: "0 0 var(--spacing-3)" }}>
                      {rupees(rate)} for each paid day. Which days are paid depends on the student:
                    </Text>
                    <div style={{ display: "grid", gap: "var(--spacing-3)", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
                      {Object.entries(BASES).map(([key, item]) => {
                        const group = bill.byBasis?.[key]
                        if (!group?.students && key !== "all" && key !== "eaten") return null
                        return (
                          <div key={key} style={{ border: "1px solid var(--color-border-primary)", borderRadius: "var(--radius-md)", padding: "var(--spacing-3)" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                              <Tag size="sm" color={item.tone}>{item.label}</Tag>
                              <Text size="sm" weight="medium">{rupees(group?.catererAmount)}</Text>
                            </div>
                            <Text size="xs" color="muted" style={{ margin: "var(--spacing-2) 0" }}>{item.explain}</Text>
                            <Text size="xs">
                              {group?.students || 0} student{group?.students === 1 ? "" : "s"} · {group?.catererDays || 0} paid days
                              {key === "eaten" && group?.students ? ` of ${group.days} days allocated` : ""}
                            </Text>
                          </div>
                        )
                      })}
                    </div>
                  </Card>
                )}

                <Card>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--spacing-3)", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--spacing-3)" }}>
                    <FilterTabs tabs={tabs} activeTab={basis} setActiveTab={setBasis} size="sm" />
                    <SearchInput value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or roll number" style={{ maxWidth: 280 }} />
                  </div>
                  <DataTable
                    data={visible}
                    columns={columns}
                    loading={billQuery.isPending && Boolean(periodId)}
                    getRowId={(row) => row.student.id}
                    emptyTitle="No students"
                    emptyMessage={search || basis !== "all-rows" ? "Try another filter or search." : "No students were allocated to you in this period."}
                  />
                </Card>
              </>
            )}
          </div>
        )}
      </Page.Body>
    </Page>
  )
}

export default BillsPage
