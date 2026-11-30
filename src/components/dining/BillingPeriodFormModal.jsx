import { useState } from "react"
import { Alert, Button, Field, Grid, Input, Modal, StatusBadge, Text, Textarea, VStack } from "hzero"
import { CalendarClock } from "lucide-react"
import { formatCurrency, formatDateRange, getErrorMessage } from "./diningBillingHelpers"
import { toDateInputValue } from "./diningPeriodHelpers"

/**
 * Create / edit a semester: a name, its first and last day, and a note.
 * Dining periods join a semester from the dining period form (each period
 * belongs to exactly one semester and must sit inside its dates).
 * Conditional-mounted with a `key` so the useState initializer seeds edit
 * values without a reset effect.
 */
const BillingPeriodFormModal = ({ isOpen, title, submitLabel, initialData = {}, onClose, onSubmit }) => {
  const [name, setName] = useState(() => initialData.name || "")
  const [startDate, setStartDate] = useState(() => toDateInputValue(initialData.startDate))
  const [endDate, setEndDate] = useState(() => toDateInputValue(initialData.endDate))
  const [note, setNote] = useState(() => initialData.note || "")
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const periods = Array.isArray(initialData.diningPeriods) ? initialData.diningPeriods : []

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!name.trim()) return setError("Semester name is required.")
    if (!startDate || !endDate) return setError("Choose the semester's first and last day.")
    if (startDate > endDate) return setError("The first day must be on or before the last day.")
    setIsSubmitting(true)
    try {
      await onSubmit({ name: name.trim(), startDate, endDate, note: note.trim() })
      onClose()
    } catch (submitError) {
      setError(getErrorMessage(submitError, "Unable to save the semester. Please try again."))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen) return null

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      width={600}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="billing-period-form" variant="primary" loading={isSubmitting} disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : submitLabel}
          </Button>
        </>
      }
    >
      <form id="billing-period-form" onSubmit={handleSubmit}>
        <VStack gap="large">
          {error && <Alert type="error" icon>{error}</Alert>}

          <Field label="Semester name" htmlFor="billing-name" required>
            <Input
              id="billing-name"
              value={name}
              onChange={(e) => { setName(e.target.value); if (error) setError("") }}
              placeholder="e.g. Autumn 2026"
              required
            />
          </Field>

          <Grid min={200} gap={4}>
            <Field label="First day" htmlFor="billing-start" required>
              <Input id="billing-start" type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); if (error) setError("") }} required />
            </Field>
            <Field label="Last day" htmlFor="billing-end" required>
              <Input id="billing-end" type="date" value={endDate} min={startDate || undefined} onChange={(e) => { setEndDate(e.target.value); if (error) setError("") }} required />
            </Field>
          </Grid>

          {periods.length > 0 && (
            <Field label="Dining periods in this semester" help="Their dates must stay inside the semester's dates.">
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-2)", maxHeight: "220px", overflowY: "auto" }}>
                {periods.map((period) => (
                  <div
                    key={period.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "var(--spacing-3)",
                      padding: "var(--spacing-2) var(--spacing-3)",
                      border: "1px solid var(--color-border-primary)",
                      borderRadius: "var(--radius-lg)",
                    }}
                  >
                    <CalendarClock size={16} style={{ color: "var(--color-text-muted)", flexShrink: 0 }} />
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <Text as="span" size="sm" weight="medium" color="secondary" style={{ display: "block" }}>
                        {formatDateRange(period.startDate, period.endDate)}
                      </Text>
                      <Text as="span" size="xs" color="muted" style={{ display: "block" }}>
                        {period.dailyRate > 0 ? `${formatCurrency(period.dailyRate)}/day` : "No daily rate set"}
                      </Text>
                    </span>
                    {period.isArchived && <StatusBadge status="Archived" tone="neutral" showDot={false} />}
                  </div>
                ))}
              </div>
            </Field>
          )}

          <Field label="Note (optional)" htmlFor="billing-note">
            <Textarea id="billing-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Any internal note about this semester" rows={2} />
          </Field>

          <Alert type="info" icon>
            Students&apos; institute (semester fee) and HCU funds are kept per semester. Each dining period in it
            charges its daily rate for every day a student is in the mess, skipping approved rebate days.
          </Alert>
        </VStack>
      </form>
    </Modal>
  )
}

export default BillingPeriodFormModal
