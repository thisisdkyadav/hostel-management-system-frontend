import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import { Alert, Button, DataTable, EmptyState, HStack, InfoRow, LoadingState, Modal, Page, SearchInput, StatCards, StatusBadge, Surface, Text, VStack } from "hzero"
import { ArrowLeft, Sheet, Upload, Users, Wallet } from "lucide-react"
import PageHeader from "../../components/common/PageHeader"
import { adminApi } from "../../service"
import ManageFundsModal from "@/components/dining/ManageFundsModal"
import {
  balanceTone,
  billingDateRange,
  clearanceTone,
  formatClearance,
  formatCurrency,
  formatDateRange,
  fundLabel,
} from "@/components/dining/diningBillingHelpers"

const CLEARANCE_FILTERS = [
  { id: "all", label: "All" },
  { id: "cleared", label: "Cleared" },
  { id: "dues", label: "Dues" },
]

const emptySummary = { totalInstitute: 0, totalHcu: 0, totalAllocated: 0, totalCharged: 0, totalProjected: 0, totalBalance: 0, studentCount: 0, duesCount: 0 }

const shortDay = (key) => (key ? new Date(`${key}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "")

const FundHistory = ({ billingPeriodId, studentUserId }) => {
  const [state, setState] = useState({ loading: true, rows: [], error: "" })
  useEffect(() => {
    let live = true
    adminApi.getBillingAccountHistory(billingPeriodId, studentUserId)
      .then((res) => live && setState({ loading: false, rows: res?.adjustments || [], error: "" }))
      .catch(() => live && setState({ loading: false, rows: [], error: "Unable to load the fund history." }))
    return () => { live = false }
  }, [billingPeriodId, studentUserId])
  if (state.loading) return <Text size="xs" color="muted">Loading history…</Text>
  if (state.error) return <Text size="xs" color="danger">{state.error}</Text>
  if (state.rows.length === 0) return <Text size="xs" color="muted">No fund changes yet.</Text>
  return (
    <VStack gap={1}>
      {state.rows.map((row, index) => (
        <HStack key={`${row.performedAt}-${index}`} justify="between" gap={3} size="xs">
          <Text as="span" size="xs" color="secondary">
            {fundLabel(row.fund)} · {row.mode === "set" ? "set to" : row.mode === "deduct" ? "−" : "+"}{formatCurrency(row.amount)}
            {row.reference ? ` · ${row.reference}` : ""}
            {row.paidOn ? ` · paid ${new Date(row.paidOn).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""}
            {row.note ? ` · ${row.note}` : ""}
          </Text>
          <Text as="span" size="xs" color="muted" style={{ whiteSpace: "nowrap" }}>
            {row.performedBy ? `${row.performedBy}, ` : ""}{row.performedAt ? new Date(row.performedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}
          </Text>
        </HStack>
      ))}
    </VStack>
  )
}

const BreakdownModal = ({ account, billingPeriodId, onClose }) => {
  if (!account) return null
  return (
    <Modal isOpen={Boolean(account)} onClose={onClose} title={`${account.rollNumber || "Student"}: funds and charges`} width={660}>
      <VStack gap="large">
        <HStack gap={3} justify="between" wrap>
          <Text as="span" size="sm" color="muted">{account.name || "—"}</Text>
          <StatusBadge status={formatClearance(account.clearance)} tone={clearanceTone(account.clearance)} />
        </HStack>

        <Surface bg="secondary" padding={3} radius="lg" border="1px solid var(--color-border-primary)">
          <InfoRow label="Institute fund" value={formatCurrency(account.instituteAmount)} />
          <InfoRow label="HCU fund" value={formatCurrency(account.hcuAmount)} />
          <InfoRow label="Charged so far" value={`− ${formatCurrency(account.totalCharged)}`} />
          <InfoRow label="Balance today" value={<Text as="strong" color={account.balance < 0 ? "var(--color-danger)" : "secondary"}>{formatCurrency(account.balance)}</Text>} />
          <InfoRow label="Balance at the end" value={formatCurrency(account.projectedBalance)} />
        </Surface>

        {account.perPeriod.length === 0 ? (
          <Alert type="info" icon>No charges: the student isn&apos;t allocated in any dining period of this semester.</Alert>
        ) : (
          <VStack gap={2}>
            {account.perPeriod.map((row) => (
              <Surface bg="secondary" padding={3} radius="lg" border="1px solid var(--color-border-primary)" key={row.periodId}>
                <InfoRow label={formatDateRange(row.startDate, row.endDate)} value={formatCurrency(row.amount)} style={{ marginBottom: "var(--spacing-1)" }} />
                <Text as="div" size="xs" color="muted">
                  In the mess {shortDay(row.fromKey)} – {shortDay(row.toKey)}: {row.totalDays} day{row.totalDays === 1 ? "" : "s"}
                  {row.rebateDays > 0 ? ` − ${row.rebateDays} on rebate (${row.longRebateDays} long, ${row.shortRebateDays} short)` : ""}
                  {` = ${row.chargeableDays} × ${formatCurrency(row.dailyRate)}`}
                </Text>
                <Text as="div" size="xs" color="muted">
                  So far: {row.toDate.chargeableDays} day{row.toDate.chargeableDays === 1 ? "" : "s"}, {formatCurrency(row.toDate.amount)}
                </Text>
                {row.byCaterer.length > 1 && (
                  <Text as="div" size="xs" color="muted">
                    {row.byCaterer.map((part) => `${part.catererName} ${shortDay(part.fromKey)}–${shortDay(part.toKey)}: ${formatCurrency(part.amount)}`).join(" · ")}
                  </Text>
                )}
              </Surface>
            ))}
          </VStack>
        )}

        <div>
          <Text size="sm" weight="semibold" color="secondary" style={{ margin: "0 0 var(--spacing-2)" }}>Fund history</Text>
          <FundHistory billingPeriodId={billingPeriodId} studentUserId={account.studentUserId} />
        </div>
      </VStack>
    </Modal>
  )
}

const DiningBillingDetailPage = () => {
  const { billingPeriodId } = useParams()
  const navigate = useNavigate()
  // Same component renders under /admin and /dining-office; keep links in-portal.
  const billingBase = useLocation().pathname.startsWith("/dining-office") ? "/dining-office/dining-billing" : "/admin/dining-billing"

  const [billingPeriod, setBillingPeriod] = useState(null)
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [clearanceFilter, setClearanceFilter] = useState("all")
  const [showManageFunds, setShowManageFunds] = useState(false)
  const [breakdownAccount, setBreakdownAccount] = useState(null)

  const fetchAccounts = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const response = await adminApi.getBillingAccounts(billingPeriodId)
      setBillingPeriod(response?.billingPeriod || null)
      setAccounts(Array.isArray(response?.accounts) ? response.accounts : [])
      setNotFound(false)
    } catch (error) {
      console.error("Error fetching billing accounts:", error)
      setNotFound(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAccounts()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billingPeriodId])

  const filtered = useMemo(() => {
    const search = searchTerm.trim().toLowerCase()
    return accounts.filter((account) => {
      if (clearanceFilter !== "all" && account.clearance !== clearanceFilter) return false
      if (!search) return true
      return (
        String(account.rollNumber || "").toLowerCase().includes(search) ||
        String(account.name || "").toLowerCase().includes(search)
      )
    })
  }, [accounts, searchTerm, clearanceFilter])

  const summary = billingPeriod?.summary ? { ...emptySummary, ...billingPeriod.summary } : emptySummary

  const handleManageFunds = async ({ fund, mode, entries }) => {
    const result = await adminApi.bulkUpdateBillingAccounts(billingPeriodId, { fund, mode, entries })
    setFeedback({ type: "success", message: result?.message || "Funds updated." })
    await fetchAccounts({ silent: true })
    return result
  }

  const stats = [
    { title: "Funds In", value: formatCurrency(summary.totalAllocated), subtitle: `Institute ${formatCurrency(summary.totalInstitute)} · HCU ${formatCurrency(summary.totalHcu)}`, icon: <Wallet size={20} />, color: "var(--color-primary)" },
    { title: "Charged So Far", value: formatCurrency(summary.totalCharged), subtitle: `Whole semester ${formatCurrency(summary.totalProjected)}`, icon: <Wallet size={20} />, color: "var(--color-warning)" },
    { title: "Balance", value: formatCurrency(summary.totalBalance), subtitle: "Funds − charged so far", icon: <Wallet size={20} />, color: "var(--color-success)" },
    { title: "Students", value: summary.studentCount, subtitle: `${summary.duesCount} in dues`, icon: <Users size={20} />, color: "var(--color-danger)" },
  ]

  const columns = [
    { key: "rollNumber", header: "Roll No", render: (row) => <Text as="span" weight="semibold" color="secondary">{row.rollNumber || "—"}</Text> },
    { key: "name", header: "Name", render: (row) => <Text as="span" color="muted">{row.name || "—"}</Text> },
    { key: "instituteAmount", header: "Institute", align: "right", render: (row) => formatCurrency(row.instituteAmount) },
    { key: "hcuAmount", header: "HCU", align: "right", render: (row) => formatCurrency(row.hcuAmount) },
    { key: "totalCharged", header: "Charged so far", align: "right", render: (row) => formatCurrency(row.totalCharged) },
    {
      key: "balance",
      header: "Balance",
      align: "right",
      render: (row) => (
        <Text as="span" weight="semibold" color={balanceTone(row.balance) === "danger" ? "var(--color-danger)" : "var(--color-text-secondary)"}>
          {formatCurrency(row.balance)}
        </Text>
      ),
    },
    { key: "clearance", header: "Status", render: (row) => <StatusBadge status={formatClearance(row.clearance)} tone={clearanceTone(row.clearance)} /> },
  ]

  if (loading) return <LoadingState message="Loading semester..." />

  if (notFound || !billingPeriod) {
    return (
      <Page>
        <PageHeader title="Semesters">
          <Button variant="secondary" onClick={() => navigate(billingBase)}>
            <ArrowLeft size={18} /> Back
          </Button>
        </PageHeader>
        <Page.Body padded={false} className="px-[var(--spacing-6)] py-[var(--spacing-6)]">
          <EmptyState icon={Wallet} title="Semester Not Found" message="This semester may have been removed or archived." />
        </Page.Body>
      </Page>
    )
  }

  const rateChips = (billingPeriod.diningPeriods || []).map((period) => (
    <Surface as="span" bg="var(--color-bg-hover)" padding="var(--spacing-1) var(--spacing-2)" radius="full" color="muted" size="xs" style={{ display: "inline-flex", alignItems: "center", gap: "var(--spacing-1)" }} key={period.id}>
      {formatDateRange(period.startDate, period.endDate)} · {period.dailyRate > 0 ? `${formatCurrency(period.dailyRate)}/day` : "no rate"}
    </Surface>
  ))

  return (
    <>
      <Page>
        <PageHeader title={billingPeriod.name} subtitle={billingDateRange(billingPeriod)}>
          <Button variant="secondary" onClick={() => navigate(billingBase)}>
            <ArrowLeft size={18} /> Back
          </Button>
          <Button variant="secondary" onClick={() => navigate(`${billingBase}/${billingPeriodId}/sheet`)}>
            <Sheet size={18} /> Dining Sheet
          </Button>
          <Button variant="primary" onClick={() => setShowManageFunds(true)}>
            <Upload size={18} /> Manage Funds
          </Button>
        </PageHeader>

        <Page.Body>
          {feedback && (
            <Alert type={feedback.type} icon dismissible onDismiss={() => setFeedback(null)} style={{ marginBottom: "var(--spacing-4)" }}>
              {feedback.message}
            </Alert>
          )}

          {rateChips.length > 0 && (
            <HStack gap={2} wrap style={{ marginBottom: "var(--spacing-4)" }}>
              {rateChips}
            </HStack>
          )}

          <StatCards columns={4} stats={stats} />

          <HStack align="center" justify="between" gap={3} wrap className="mt-[var(--spacing-6)]">
            <HStack gap={2}>
              {CLEARANCE_FILTERS.map((filter) => (
                <Button
                  key={filter.id}
                  variant={clearanceFilter === filter.id ? "primary" : "secondary"}
                  size="sm"
                  onClick={() => setClearanceFilter(filter.id)}
                >
                  {filter.label}
                </Button>
              ))}
            </HStack>
            <div className="w-full sm:w-[18rem]">
              <SearchInput value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search roll / name..." />
            </div>
          </HStack>

          <div className="mt-[var(--spacing-4)]">
            {filtered.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No Students Found"
                message="No students match this filter. Allocate students in this semester's dining periods, or add their funds."
              />
            ) : (
              <DataTable
                data={filtered}
                columns={columns}
                getRowId={(row) => row.studentUserId}
                onRowClick={setBreakdownAccount}
                pagination
                pageSize={15}
              />
            )}
          </div>
        </Page.Body>
      </Page>

      {showManageFunds && (
        <ManageFundsModal
          isOpen
          onClose={() => setShowManageFunds(false)}
          onSubmit={handleManageFunds}
        />
      )}

      <BreakdownModal account={breakdownAccount} billingPeriodId={billingPeriodId} onClose={() => setBreakdownAccount(null)} />
    </>
  )
}

export default DiningBillingDetailPage
