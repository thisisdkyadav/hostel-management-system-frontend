import { useEffect, useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { Alert, Button, ConfirmDialog, EmptyState, Grid, Heading, HStack, Page, SearchInput, StatCards, Text } from "hzero"
import { Archive, ArchiveRestore, ArrowLeft, ArrowRight, Pencil, Plus, Sheet, Users, Wallet } from "lucide-react"
import PageHeader from "../../components/common/PageHeader"
import { adminApi } from "../../service"
import CapacityBar from "@/components/dining/CapacityBar"
import BillingPeriodFormModal from "@/components/dining/BillingPeriodFormModal"
import { billingDateRange, formatCurrency, getErrorMessage } from "@/components/dining/diningBillingHelpers"

const emptySummary = { totalInstitute: 0, totalHcu: 0, totalAllocated: 0, totalCharged: 0, totalProjected: 0, totalBalance: 0, studentCount: 0, duesCount: 0 }

const normalizeBillingPeriod = (period = {}) => ({
  id: period.id || period._id,
  name: period.name || "Untitled",
  note: period.note || "",
  isArchived: Boolean(period.isArchived),
  diningPeriodIds: Array.isArray(period.diningPeriodIds) ? period.diningPeriodIds : [],
  diningPeriods: Array.isArray(period.diningPeriods) ? period.diningPeriods : [],
  startDate: period.startDate || null,
  endDate: period.endDate || null,
  summary: { ...emptySummary, ...(period.summary || {}) },
})

const BillingPeriodCard = ({ billingPeriod, onOpen, onSheet, onEdit, onArchive }) => {
  const { summary } = billingPeriod
  const periodCount = billingPeriod.diningPeriods.length

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(billingPeriod)}
      onKeyDown={(event) => { if (event.key === "Enter") onOpen(billingPeriod) }}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--spacing-3)",
        padding: "var(--spacing-4)",
        border: "1px solid var(--color-border-primary)",
        borderRadius: "var(--radius-card)",
        backgroundColor: "var(--color-bg-primary)",
        cursor: "pointer",
      }}
    >
      <HStack gap={2} justify="between">
        <div style={{ minWidth: 0 }}>
          <Heading as="h3" size="md" weight="bold" color="heading" style={{ margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {billingPeriod.name}
          </Heading>
          <Text size="xs" color="muted" style={{ margin: "var(--spacing-1) 0 0" }}>
            {billingDateRange(billingPeriod)} · {periodCount} dining period{periodCount === 1 ? "" : "s"}
          </Text>
        </div>
        <div style={{ display: "flex", gap: "var(--spacing-1)", flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="sm" onClick={() => onSheet(billingPeriod)} title="Open the dining sheet">
            <Sheet size={15} />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onEdit(billingPeriod)} title="Edit">
            <Pencil size={15} />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onArchive(billingPeriod)} title={billingPeriod.isArchived ? "Unarchive" : "Archive"}>
            {billingPeriod.isArchived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
          </Button>
        </div>
      </HStack>

      <HStack justify="between" gap={3} size="sm" wrap>
        <Text as="span" color="muted">Institute <Text as="strong" color="secondary">{formatCurrency(summary.totalInstitute)}</Text></Text>
        <Text as="span" color="muted">HCU <Text as="strong" color="secondary">{formatCurrency(summary.totalHcu)}</Text></Text>
        <Text as="span" color="muted">Charged <Text as="strong" color="secondary">{formatCurrency(summary.totalCharged)}</Text></Text>
      </HStack>

      <CapacityBar allocated={summary.totalCharged} total={summary.totalAllocated} showLabel={false} size="sm" />

      <HStack gap={2} align="center" justify="between">
        <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--spacing-1)", fontSize: "var(--font-size-xs)", color: "var(--color-text-muted)" }}>
          <Users size={13} /> {summary.studentCount} student{summary.studentCount === 1 ? "" : "s"}
          {summary.duesCount > 0 && (
            <Text as="span" color="danger" weight="semibold">· {summary.duesCount} in dues</Text>
          )}
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--spacing-1)", fontSize: "var(--font-size-xs)", color: "var(--color-primary)", fontWeight: "var(--font-weight-semibold)" }}>
          Open <ArrowRight size={13} />
        </span>
      </HStack>
    </div>
  )
}

const DiningBillingPage = () => {
  const navigate = useNavigate()
  // Same component renders under /admin and /dining-office; keep links in-portal.
  const billingBase = useLocation().pathname.startsWith("/dining-office") ? "/dining-office/dining-billing" : "/admin/dining-billing"
  const [billingPeriods, setBillingPeriods] = useState([])
  const [searchTerm, setSearchTerm] = useState("")
  const [fetchArchive, setFetchArchive] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingPeriod, setEditingPeriod] = useState(null)
  const [archiveTarget, setArchiveTarget] = useState(null)

  const filtered = useMemo(() => {
    const search = searchTerm.trim().toLowerCase()
    if (!search) return billingPeriods
    return billingPeriods.filter((period) => period.name.toLowerCase().includes(search))
  }, [billingPeriods, searchTerm])

  const fetchBillingPeriods = async (archive = fetchArchive) => {
    try {
      const response = await adminApi.getBillingPeriods(archive ? "archive=true" : "")
      setBillingPeriods(Array.isArray(response) ? response.map(normalizeBillingPeriod) : [])
    } catch (error) {
      console.error("Error fetching semesters:", error)
      setBillingPeriods([])
    }
  }

  useEffect(() => {
    fetchBillingPeriods(false)
  }, [])

  const handleArchiveToggle = () => {
    const next = !fetchArchive
    setFetchArchive(next)
    fetchBillingPeriods(next)
  }

  const handleAdd = async (payload) => {
    await adminApi.addBillingPeriod(payload)
    setFeedback({ type: "success", message: "Semester created." })
    await fetchBillingPeriods()
  }

  const handleUpdate = async (payload) => {
    if (!editingPeriod?.id) return
    await adminApi.updateBillingPeriod(editingPeriod.id, payload)
    setEditingPeriod(null)
    setFeedback({ type: "success", message: "Semester updated." })
    await fetchBillingPeriods()
  }

  const handleConfirmArchive = async () => {
    if (!archiveTarget?.id) return
    const action = archiveTarget.isArchived ? "unarchive" : "archive"
    try {
      await adminApi.changeBillingPeriodArchiveStatus(archiveTarget.id, !archiveTarget.isArchived)
      setArchiveTarget(null)
      setEditingPeriod(null)
      setFeedback({ type: "success", message: `Semester ${action}d.` })
      await fetchBillingPeriods()
    } catch (error) {
      setArchiveTarget(null)
      setFeedback({ type: "error", message: getErrorMessage(error, `Unable to ${action} semester.`) })
    }
  }

  const stats = useMemo(() => {
    const totals = billingPeriods.reduce(
      (acc, period) => {
        acc.allocated += period.summary.totalAllocated
        acc.charged += period.summary.totalCharged
        acc.students += period.summary.studentCount
        acc.dues += period.summary.duesCount
        return acc
      },
      { allocated: 0, charged: 0, students: 0, dues: 0 }
    )
    return [
      { title: "Funds In", value: formatCurrency(totals.allocated), subtitle: "Institute + HCU", icon: <Wallet size={20} />, color: "var(--color-primary)" },
      { title: "Charged So Far", value: formatCurrency(totals.charged), subtitle: "Days eaten up to today", icon: <Wallet size={20} />, color: "var(--color-warning)" },
      { title: "Balance", value: formatCurrency(totals.allocated - totals.charged), subtitle: "Funds − charged", icon: <Wallet size={20} />, color: "var(--color-success)" },
      { title: "Students in Dues", value: totals.dues, subtitle: "Negative balance", icon: <Users size={20} />, color: "var(--color-danger)" },
    ]
  }, [billingPeriods])

  return (
    <>
      <Page>
        <PageHeader title="All Semesters">
          <Button variant="secondary" onClick={() => navigate(billingBase)}>
            <ArrowLeft size={18} /> Back
          </Button>
          <Button variant="secondary" onClick={handleArchiveToggle}>
            {fetchArchive ? <ArchiveRestore size={18} /> : <Archive size={18} />}
            {fetchArchive ? "Show Active" : "Show Archived"}
          </Button>
          <Button variant="primary" onClick={() => setShowAddModal(true)}>
            <Plus size={18} /> New Semester
          </Button>
        </PageHeader>

        <Page.Body>
          {feedback && (
            <Alert type={feedback.type} icon dismissible onDismiss={() => setFeedback(null)} style={{ marginBottom: "var(--spacing-4)" }}>
              {feedback.message}
            </Alert>
          )}

          <StatCards columns={4} stats={stats} />

          <div className="mt-[var(--spacing-6)] flex justify-end">
            <div className="w-full sm:w-[18rem]">
              <SearchInput value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search semesters..." />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No Semesters Found"
              message={fetchArchive ? "No archived semesters match your search." : "Create a semester, then create its dining periods. Students' institute and HCU funds are kept per semester."}
            />
          ) : (
            <Grid cols={{ sm: 2, xl: 3 }} gap={4} className="mt-[var(--spacing-6)]">
              {filtered.map((period) => (
                <BillingPeriodCard
                  key={period.id}
                  billingPeriod={period}
                  onOpen={(bp) => navigate(`${billingBase}/${bp.id}`)}
                  onSheet={(bp) => navigate(`${billingBase}/${bp.id}/sheet`)}
                  onEdit={setEditingPeriod}
                  onArchive={setArchiveTarget}
                />
              ))}
            </Grid>
          )}
        </Page.Body>
      </Page>

      {showAddModal && (
        <BillingPeriodFormModal
          isOpen
          title="New Semester"
          submitLabel="Create"
          onClose={() => setShowAddModal(false)}
          onSubmit={handleAdd}
        />
      )}

      {editingPeriod && (
        <BillingPeriodFormModal
          key={editingPeriod.id}
          isOpen
          title="Edit Semester"
          submitLabel="Save Changes"
          initialData={editingPeriod}
          onClose={() => setEditingPeriod(null)}
          onSubmit={handleUpdate}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleConfirmArchive}
        title={archiveTarget?.isArchived ? "Unarchive Semester" : "Archive Semester"}
        message={
          archiveTarget?.isArchived
            ? "This semester will be visible to admins and students again."
            : "Archiving hides this semester from admins and students, and its funds can no longer be changed. Nothing is deleted."
        }
        confirmText={archiveTarget?.isArchived ? "Unarchive" : "Archive"}
        isDestructive={!archiveTarget?.isArchived}
      />
    </>
  )
}

export default DiningBillingPage
