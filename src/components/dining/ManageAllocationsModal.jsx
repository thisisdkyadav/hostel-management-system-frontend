import { useEffect, useState } from "react"
import { Alert, Button, HStack, Input, Modal, StatusBadge, Surface, Text, VStack } from "hzero"
import { RefreshCw, Trash2, UserPlus, Users } from "lucide-react"
import { adminApi } from "@/service"
import AllocationAddPanel from "./AllocationAddPanel"
import { getErrorMessage } from "./diningPeriodHelpers"

const TABS = [
  { id: "lists", name: "Caterer Lists", icon: <Users size={14} /> },
  { id: "add", name: "Add / Bulk", icon: <UserPlus size={14} /> },
]

const selectStyle = {
  height: "32px",
  padding: "0 var(--spacing-2)",
  borderRadius: "var(--radius-md)",
  border: "1px solid var(--color-border-input)",
  backgroundColor: "var(--color-bg-primary)",
  color: "var(--color-text-secondary)",
  fontSize: "var(--font-size-sm)",
  maxWidth: "180px",
}

const localDayKey = (date = new Date()) => {
  const pad = (value) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const shortDay = (key) => {
  if (!key) return ""
  const date = new Date(`${key}T00:00:00`)
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
}

/** Little notes under a student: own dates, a move, a stop. */
const studentNotes = (student, catererName) => {
  const notes = []
  if (student.dateRange?.startDay && student.dateRange?.endDay) notes.push({ text: `${shortDay(student.dateRange.startDay)} – ${shortDay(student.dateRange.endDay)} only`, tone: "info" })
  else if (student.dateRange?.startDay) notes.push({ text: `From ${shortDay(student.dateRange.startDay)}`, tone: "info" })
  else if (student.dateRange?.endDay) notes.push({ text: `Until ${shortDay(student.dateRange.endDay)}`, tone: "info" })
  const lastMove = (student.catererHistory || []).at(-1)
  if (lastMove) notes.push({ text: `Was with ${catererName(lastMove.catererId)} until ${shortDay(lastMove.endDay)}`, tone: "neutral" })
  if (student.endDay) notes.push({ text: `Stopped after ${shortDay(student.endDay)}`, tone: "warning" })
  if (student.unregistered) notes.push({ text: "Auto-allocated", tone: "neutral" })
  return notes
}

const CatererOptions = ({ caterers }) =>
  caterers.map((caterer) => (
    <option key={caterer.catererId} value={caterer.catererId}>
      {caterer.name} ({caterer.actualCount}/{caterer.maxStudentCount})
    </option>
  ))

/**
 * Admin management of the caterer-wise student lists for one dining period.
 * All writes go through the backend allocation owner (atomic + capacity-guarded);
 * this modal just drives assign / move / remove / bulk-CSV / reconcile and
 * re-reads the live counts after each change.
 */
const ManageAllocationsModal = ({ isOpen, period, onClose, onChanged }) => {
  const periodId = period?.id
  const [activeTab, setActiveTab] = useState("lists")
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [busy, setBusy] = useState(false)
  // The move / stop being set up for one student: { type, studentUserId, rollNumber, catererId?, day }
  const [pending, setPending] = useState(null)

  const caterers = data?.caterers || []
  const catererName = (id) => caterers.find((caterer) => caterer.catererId === id)?.name || "another caterer"
  const periodFrom = data?.period?.startDate ? String(data.period.startDate).slice(0, 10) : undefined
  const periodTo = data?.period?.endDate ? String(data.period.endDate).slice(0, 10) : undefined

  const fetchData = async () => {
    if (!periodId) return
    setLoading(true)
    try {
      const response = await adminApi.getDiningPeriodAllocations(periodId)
      setData(response)
    } catch (error) {
      setFeedback({ type: "error", message: getErrorMessage(error, "Unable to load allocations.") })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isOpen) return
    setActiveTab("lists")
    setFeedback(null)
    setData(null)
    setPending(null)
    fetchData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, periodId])

  const runAction = async (fn, { keepFeedback = false } = {}) => {
    setBusy(true)
    if (!keepFeedback) setFeedback(null)
    try {
      const message = await fn()
      await fetchData()
      onChanged?.()
      if (message) setFeedback({ type: "success", message })
    } catch (error) {
      setFeedback({ type: "error", message: getErrorMessage(error, "Action failed.") })
    } finally {
      setBusy(false)
    }
  }

  const handleMove = ({ rollNumber, catererId, day }) => {
    setPending(null)
    runAction(async () => {
      await adminApi.assignDiningAllocation(periodId, { rollNumber, catererId, force: false, effectiveDate: day })
      return `Moved ${rollNumber} to ${catererName(catererId)} from ${shortDay(day)}. Each caterer is billed for its own days.`
    })
  }

  const handleRemove = ({ studentUserId, rollNumber, day }) => {
    setPending(null)
    runAction(async () => {
      const res = await adminApi.removeDiningAllocation(periodId, studentUserId, { lastDay: day })
      return res?.stopped
        ? `Stopped ${rollNumber}: charged up to ${shortDay(res.lastDay)}, nothing after.`
        : `Removed ${rollNumber} from the period.`
    })
  }

  const handleReconcile = () => {
    runAction(async () => {
      const res = await adminApi.reconcileDiningAllocations(periodId)
      return res?.message || "Seat counts reconciled"
    })
  }

  const seatCaterers = caterers.map((caterer) => ({
    id: caterer.catererId,
    name: caterer.name,
    allocated: caterer.actualCount,
    capacity: caterer.maxStudentCount,
  }))

  const handleAdded = async () => {
    await fetchData()
    onChanged?.()
  }

  if (!isOpen || !period) return null

  const footer = (
    <HStack justify="between" style={{ width: "100%" }}>
      <Text as="span" color="muted" size="sm">
        {data ? `${data.totalAssigned} assigned · ${data.totalCapacity} total seats` : ""}
      </Text>
      <Button variant="secondary" onClick={onClose}>Close</Button>
    </HStack>
  )

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Manage Students"
      width={820}
      minHeight="60vh"
      tabs={TABS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      footer={footer}
    >
      <VStack gap="large">
        {feedback && (
          <Alert type={feedback.type} icon dismissible onDismiss={() => setFeedback(null)}>
            {feedback.message}
          </Alert>
        )}

        {data?.hasDrift && (
          <Alert type="warning" icon>
            <HStack justify="between" align="center" gap={3} style={{ width: "100%" }}>
              <span>Some seat counters don’t match the actual lists. Reconcile to fix them.</span>
              <Button variant="secondary" size="sm" onClick={handleReconcile} disabled={busy}>
                <RefreshCw size={14} /> Reconcile
              </Button>
            </HStack>
          </Alert>
        )}

        {/* ===================== LISTS ===================== */}
        {activeTab === "lists" && (
          <VStack gap="large">
            {loading && <Text color="muted">Loading…</Text>}
            {!loading && caterers.length === 0 && <Text color="muted">No caterers configured for this period.</Text>}
            {!loading &&
              caterers.map((caterer) => (
                <Surface
                  key={caterer.catererId}
                  bg="var(--color-bg-primary)"
                  padding={4}
                  radius="lg"
                  border="1px solid var(--color-border-primary)"
                >
                  <HStack justify="between" align="center" style={{ marginBottom: "var(--spacing-3)" }}>
                    <HStack gap={2} align="center">
                      <Text as="span" weight="semibold" color="secondary">{caterer.name}</Text>
                      <StatusBadge
                        status={`${caterer.actualCount}/${caterer.maxStudentCount}`}
                        tone={caterer.isFull ? "danger" : "success"}
                        showDot={false}
                      />
                      {caterer.countDrift && (
                        <StatusBadge status="drift" tone="warning" showDot={false} />
                      )}
                    </HStack>
                    <Text as="span" color="muted" size="sm">
                      {caterer.remainingSeats} seat{caterer.remainingSeats === 1 ? "" : "s"} left
                    </Text>
                  </HStack>

                  {caterer.students.length === 0 ? (
                    <Text color="muted" size="sm">No students assigned.</Text>
                  ) : (
                    <VStack gap="small">
                      {caterer.students.map((student) => {
                        const notes = studentNotes(student, catererName)
                        const open = pending?.studentUserId === student.studentUserId ? pending : null
                        return (
                        <div
                          key={student.studentUserId}
                          style={{
                            padding: "var(--spacing-2) var(--spacing-3)",
                            borderRadius: "var(--radius-md)",
                            backgroundColor: "var(--color-bg-secondary)",
                            opacity: student.endDay ? 0.8 : 1,
                          }}
                        >
                        <HStack justify="between" align="center" gap={3}>
                          <span style={{ minWidth: 0 }}>
                            <Text as="span" weight="medium" color="secondary" style={{ display: "block" }}>
                              {student.rollNumber}
                              {student.name ? ` · ${student.name}` : ""}
                            </Text>
                            {(student.department || student.batch) && (
                              <Text as="span" color="muted" size="xs" style={{ display: "block" }}>
                                {[student.department, student.batch].filter(Boolean).join(" · ")}
                              </Text>
                            )}
                            {notes.length > 0 && (
                              <span style={{ display: "flex", flexWrap: "wrap", gap: "var(--spacing-1)", marginTop: "var(--spacing-1)" }}>
                                {notes.map((note) => (
                                  <StatusBadge key={note.text} status={note.text} tone={note.tone} showDot={false} size="sm" />
                                ))}
                              </span>
                            )}
                          </span>
                          <HStack gap={2} align="center">
                            <select
                              style={selectStyle}
                              value={caterer.catererId}
                              disabled={busy}
                              title="Move to another caterer"
                              onChange={(event) => {
                                if (event.target.value !== caterer.catererId) {
                                  setPending({
                                    type: "move",
                                    studentUserId: student.studentUserId,
                                    rollNumber: student.rollNumber,
                                    catererId: event.target.value,
                                    day: localDayKey(),
                                  })
                                }
                              }}
                            >
                              <CatererOptions caterers={caterers} />
                            </select>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={busy}
                              title="Stop or remove from period"
                              onClick={() => setPending({
                                type: "stop",
                                studentUserId: student.studentUserId,
                                rollNumber: student.rollNumber,
                                day: student.endDay || localDayKey(),
                              })}
                            >
                              <Trash2 size={15} />
                            </Button>
                          </HStack>
                        </HStack>
                        {open && (
                          <div
                            style={{
                              marginTop: "var(--spacing-2)",
                              paddingTop: "var(--spacing-2)",
                              borderTop: "1px solid var(--color-border-primary)",
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "flex-end",
                              gap: "var(--spacing-3)",
                            }}
                          >
                            <span style={{ flex: "1 1 220px", minWidth: 0 }}>
                              <Text as="span" size="sm" weight="medium" color="secondary" style={{ display: "block" }}>
                                {open.type === "move"
                                  ? `Move to ${catererName(open.catererId)} from`
                                  : "Last day in the mess"}
                              </Text>
                              <Text as="span" size="xs" color="muted" style={{ display: "block" }}>
                                {open.type === "move"
                                  ? "Days before this stay with the current caterer; this day onwards go to the new one."
                                  : "Charged up to and including this day, nothing after. Before the first day, the student is simply removed."}
                              </Text>
                            </span>
                            <span style={{ width: 170 }}>
                              <Input
                                type="date"
                                aria-label={open.type === "move" ? "Change date" : "Last day"}
                                value={open.day}
                                min={open.type === "stop" && periodFrom ? undefined : periodFrom}
                                max={periodTo}
                                onChange={(event) => setPending((prev) => ({ ...prev, day: event.target.value }))}
                              />
                            </span>
                            <HStack gap={2}>
                              <Button variant="secondary" size="sm" onClick={() => setPending(null)} disabled={busy}>
                                Cancel
                              </Button>
                              <Button
                                variant={open.type === "move" ? "primary" : "danger"}
                                size="sm"
                                disabled={busy || !open.day}
                                onClick={() => (open.type === "move" ? handleMove(open) : handleRemove(open))}
                              >
                                {open.type === "move" ? "Move" : "Stop here"}
                              </Button>
                            </HStack>
                          </div>
                        )}
                        </div>
                        )
                      })}
                    </VStack>
                  )}
                </Surface>
              ))}
          </VStack>
        )}

        {/* ===================== ADD / BULK ===================== */}
        {/* Stays mounted so a half-filled form survives a trip to the other tab. */}
        <div hidden={activeTab !== "add"}>
          <AllocationAddPanel periodId={periodId} caterers={seatCaterers} onChanged={handleAdded} />
        </div>
      </VStack>
    </Modal>
  )
}

export default ManageAllocationsModal
