import { useState } from "react"
import { Alert, Button, Field, Grid, HStack, Input, Modal, Text, ToggleButtonGroup, VStack } from "hzero"
import CsvUploader from "@/components/common/CsvUploader"
import { FUND_MODES, FUND_SOURCES, getErrorMessage } from "./diningBillingHelpers"

const METHODS = [
  { value: "one", label: "One student" },
  { value: "csv", label: "Upload CSV" },
]

const blankOne = { rollNumber: "", amount: "", reference: "", paidOn: "", note: "" }

/**
 * Add to, take from or set a student's semester funds: the Institute fund
 * (semester fee) or the HCU fund (paid to the Hostel Coordination Unit, with
 * a payment reference). One student by hand, or many from a CSV.
 * Conditional-mounted so each open starts fresh (no reset effect).
 */
const ManageFundsModal = ({ isOpen, onClose, onSubmit, initialFund = "institute", initialRoll = "" }) => {
  const [fund, setFund] = useState(initialFund)
  const [mode, setMode] = useState("add")
  const [method, setMethod] = useState("one")
  const [one, setOne] = useState({ ...blankOne, rollNumber: initialRoll })
  const [entries, setEntries] = useState([])
  const [error, setError] = useState("")
  const [report, setReport] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const activeMode = FUND_MODES.find((item) => item.id === mode) || FUND_MODES[0]
  const activeFund = FUND_SOURCES.find((item) => item.id === fund) || FUND_SOURCES[0]

  const handleDataParsed = (rows) => {
    setReport(null)
    setError("")
    const parsed = (Array.isArray(rows) ? rows : [])
      .map((row) => ({
        rollNumber: String(row.rollNumber || "").trim().toUpperCase(),
        amount: Number(String(row.amount ?? "").trim()),
        reference: String(row.reference || "").trim(),
        paidOn: String(row.paidOn || "").trim(),
        note: String(row.note || "").trim(),
      }))
      .filter((row) => row.rollNumber)
    setEntries(parsed)
  }

  const oneEntry = () => ({
    rollNumber: one.rollNumber.trim().toUpperCase(),
    amount: Number(one.amount),
    reference: one.reference.trim(),
    paidOn: one.paidOn,
    note: one.note.trim(),
  })

  const rows = method === "one" ? (one.rollNumber.trim() && one.amount !== "" ? [oneEntry()] : []) : entries

  const handleApply = async () => {
    if (rows.length === 0) {
      setError(method === "one" ? "Enter a roll number and an amount." : "Upload a CSV with rollNumber and amount columns first.")
      return
    }
    setIsSubmitting(true)
    setError("")
    try {
      const result = await onSubmit({ fund, mode, entries: rows })
      setReport(result || { updated: rows.length, skipped: [], total: rows.length })
      if (method === "one") setOne(blankOne)
      else setEntries([])
    } catch (submitError) {
      setError(getErrorMessage(submitError, "Unable to apply fund changes. Please try again."))
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!isOpen) return null

  const setField = (field) => (event) => { setOne((prev) => ({ ...prev, [field]: event.target.value })); setReport(null) }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Manage Funds"
      width={640}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>Close</Button>
          <Button type="button" variant="primary" onClick={handleApply} loading={isSubmitting} disabled={isSubmitting || rows.length === 0}>
            {isSubmitting ? "Applying..." : `${activeMode.label} ${activeFund.label} funds${rows.length > 1 ? ` (${rows.length})` : ""}`}
          </Button>
        </>
      }
    >
      <VStack gap="large">
        {error && <Alert type="error" icon>{error}</Alert>}

        <Grid min={240} gap={4}>
          <Field label="Fund" help={activeFund.hint}>
            <ToggleButtonGroup
              options={FUND_SOURCES.map((item) => ({ value: item.id, label: item.label }))}
              value={fund}
              onChange={(value) => { setFund(value); setReport(null) }}
              shape="rounded"
              size="small"
              hideLabelsOnMobile={false}
            />
          </Field>
          <Field label="Change" help={activeMode.hint}>
            <ToggleButtonGroup
              options={FUND_MODES.map((item) => ({ value: item.id, label: item.label }))}
              value={mode}
              onChange={(value) => { setMode(value); setReport(null) }}
              shape="rounded"
              size="small"
              hideLabelsOnMobile={false}
            />
          </Field>
        </Grid>

        <HStack gap={2}>
          <ToggleButtonGroup options={METHODS} value={method} onChange={(value) => { setMethod(value); setReport(null); setError("") }} shape="rounded" size="small" hideLabelsOnMobile={false} />
        </HStack>

        {method === "one" ? (
          <Grid min={200} gap={4}>
            <Field label="Roll number" htmlFor="fund-roll" required>
              <Input id="fund-roll" value={one.rollNumber} onChange={setField("rollNumber")} placeholder="e.g. 2301CS01" />
            </Field>
            <Field label="Amount (₹)" htmlFor="fund-amount" required>
              <Input id="fund-amount" type="number" min="0" step="0.01" value={one.amount} onChange={setField("amount")} placeholder="0" />
            </Field>
            <Field label="Payment reference" htmlFor="fund-ref" help={fund === "hcu" ? "UTR or receipt number" : "Optional"}>
              <Input id="fund-ref" value={one.reference} onChange={setField("reference")} placeholder={fund === "hcu" ? "UTR number" : ""} />
            </Field>
            <Field label="Paid on" htmlFor="fund-paid">
              <Input id="fund-paid" type="date" value={one.paidOn} onChange={setField("paidOn")} />
            </Field>
            <Field label="Note" htmlFor="fund-note">
              <Input id="fund-note" value={one.note} onChange={setField("note")} placeholder="Optional" />
            </Field>
          </Grid>
        ) : (
          <>
            <CsvUploader
              onDataParsed={handleDataParsed}
              requiredFields={["rollNumber", "amount"]}
              templateHeaders={["rollNumber", "amount", "reference", "paidOn", "note"]}
              templateFileName={`dining_${fund}_funds_template.csv`}
              instructionText="Each row needs a rollNumber and a non-negative amount. reference (UTR), paidOn (YYYY-MM-DD) and note are optional. Unknown roll numbers are skipped and reported."
            />
            {entries.length > 0 && (
              <Alert type="info" icon>
                {entries.length} row{entries.length === 1 ? "" : "s"} ready for the {activeFund.label} fund.
              </Alert>
            )}
          </>
        )}

        {report && (
          <Alert type={report.skipped?.length ? "warning" : "success"} icon>
            <VStack gap={1}>
              <span><strong>{report.updated}</strong> student{report.updated === 1 ? "" : "s"} updated{report.skipped?.length ? `, ${report.skipped.length} skipped` : ""}.</span>
              {report.skipped?.length > 0 && (
                <Text as="span" size="xs">
                  Skipped: {report.skipped.slice(0, 10).map((row) => `${row.rollNumber} (${row.reason})`).join(", ")}
                  {report.skipped.length > 10 ? ` and ${report.skipped.length - 10} more` : ""}
                </Text>
              )}
            </VStack>
          </Alert>
        )}
      </VStack>
    </Modal>
  )
}

export default ManageFundsModal
