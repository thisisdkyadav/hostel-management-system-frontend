import { useEffect, useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Alert, Button, EmptyState, ErrorState, Field, FilterTabs, HStack, Input, Label, LoadingState, Modal, Page, Select,
  StatusBadge, Surface, Switch, Text, Textarea, VStack, useToast,
} from "hzero"
import { Check, ExternalLink, ImagePlus, Wallet, X } from "lucide-react"
import PageHeader from "@/components/common/PageHeader"
import { diningPayEatApi } from "@/service"
import { useAuth } from "@/contexts/AuthProvider"
import { formatDayMonth, formatRange, getErrorMessage, pluralize } from "@/components/dining/caterer/catererHelpers"
import { formatCurrency } from "@/components/dining/diningBillingHelpers"
import { RollNumberCsvInput } from "@/components/dining/PeriodFormModal"
import { PAY_EAT_STATUS } from "@/components/dining/student/payEatHelpers"

const KEY = ["dining-pay-eat"]
const AUDIENCES = [
  { value: "all-hostellers", label: "All hostellers" },
  { value: "all-active", label: "All active students" },
  { value: "custom", label: "Roll number CSV" },
]
const STATUS_TABS = ["submitted", "verified", "rejected", "cancelled"]
const cell = { padding: "var(--spacing-2) var(--spacing-3)", whiteSpace: "nowrap", textAlign: "left" }

/** Object URL for a fetched Blob; revoked on change. */
const useBlob = (key, load) => {
  const [state, setState] = useState({ key: null, url: "", type: "", error: "" })
  useEffect(() => {
    if (!key) return undefined
    let url = ""
    let live = true
    load()
      .then((blob) => {
        url = URL.createObjectURL(blob)
        if (live) setState({ key, url, type: blob.type || "", error: "" })
      })
      .catch((error) => live && setState({ key, url: "", type: "", error: getErrorMessage(error, "Couldn't load the file") }))
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state.key === key ? state : { url: "", type: "", error: "" }
}

const periodLabel = (period) => `${formatRange(period.fromKey, period.toKey)}${period.current ? " · running now" : ""}`

/** Pay and Eat settings of one period (Admin / Dining Office). */
const SettingsCard = ({ period, onSaved }) => {
  const { toast } = useToast()
  const initial = period.settings
  const [form, setForm] = useState({
    enabled: initial.enabled,
    fromKey: initial.fromKey || "",
    toKey: initial.toKey || "",
    audience: initial.audience || "all-hostellers",
    rollNumbers: initial.rollNumbers || [],
    instructions: initial.instructions || "",
  })
  const [qrFileRef, setQrFileRef] = useState(undefined)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const qr = useBlob(initial.hasQr && qrFileRef === undefined ? `qr-${period.id}-${initial.updatedAt}` : null, () => diningPayEatApi.qrBlob(period.id))
  const [newQrUrl, setNewQrUrl] = useState("")
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))

  const save = useMutation({
    mutationFn: () => diningPayEatApi.saveSettings(period.id, {
      ...form,
      fromKey: form.fromKey || null,
      toKey: form.toKey || null,
      ...(qrFileRef !== undefined ? { qrFileRef } : {}),
    }),
    onSuccess: () => {
      setError("")
      toast.success(form.enabled ? "Pay and Eat is on for this period" : "Settings saved")
      onSaved()
    },
    onError: (saveError) => setError(getErrorMessage(saveError, "Couldn't save the settings")),
  })

  const pickQr = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    setUploading(true)
    setError("")
    try {
      const stored = await diningPayEatApi.uploadQr(file)
      setQrFileRef(stored.fileRef)
      setNewQrUrl((old) => {
        if (old) URL.revokeObjectURL(old)
        return URL.createObjectURL(file)
      })
    } catch (uploadError) {
      setError(getErrorMessage(uploadError, "Couldn't upload the QR. Use a PNG, JPG or WEBP image."))
    } finally {
      setUploading(false)
    }
  }

  const qrSrc = newQrUrl || qr.url
  return (
    <Surface padding={5} radius="xl" border="1px solid var(--color-border-primary)">
      <VStack gap="medium">
        <HStack justify="between" align="center" gap={3} wrap>
          <span>
            <Text as="span" weight="semibold" style={{ display: "block", color: "var(--color-text-heading)" }}>Settings</Text>
            <Text as="span" size="sm" color="muted">
              {formatCurrency(period.dailyRate)} a day · {period.caterers.map((caterer) => caterer.name).join(", ") || "no caterers"}
            </Text>
          </span>
          <Switch checked={form.enabled} onChange={(event) => set("enabled", event.target.checked)} label={form.enabled ? "On" : "Off"} />
        </HStack>
        {error && <Alert type="error" icon>{error}</Alert>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "var(--spacing-3)" }}>
          <Field label="From" htmlFor="pe-from" help={`Empty = ${formatDayMonth(period.fromKey)} (period start)`}>
            <Input id="pe-from" type="date" min={period.fromKey} max={period.toKey} value={form.fromKey} onChange={(event) => set("fromKey", event.target.value)} />
          </Field>
          <Field label="To" htmlFor="pe-to" help={`Empty = ${formatDayMonth(period.toKey)} (period end)`}>
            <Input id="pe-to" type="date" min={form.fromKey || period.fromKey} max={period.toKey} value={form.toKey} onChange={(event) => set("toKey", event.target.value)} />
          </Field>
        </div>
        <VStack gap="small">
          <Label>Who sees it</Label>
          <HStack gap="small" wrap>
            {AUDIENCES.map((item) => (
              <Button key={item.value} type="button" size="sm" variant={form.audience === item.value ? "primary" : "secondary"} onClick={() => set("audience", item.value)}>
                {item.label}
              </Button>
            ))}
          </HStack>
          {form.audience === "custom" && <RollNumberCsvInput rollNumbers={form.rollNumbers} onChange={(rolls) => set("rollNumbers", rolls)} />}
          <Text size="xs" color="muted">Students already allocated a caterer can pay only for days their allocation doesn&apos;t cover.</Text>
        </VStack>
        <HStack gap={4} align="start" wrap>
          <VStack gap="small" style={{ minWidth: 0 }}>
            <Label required>Payment QR</Label>
            <div style={{ width: 160, height: 160, border: "1px solid var(--color-border-primary)", borderRadius: "var(--radius-lg)", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--color-bg-secondary)", overflow: "hidden" }}>
              {qrSrc ? <img src={qrSrc} alt="Payment QR" style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <Text size="xs" color="muted">{qr.error || "No QR yet"}</Text>}
            </div>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: "var(--font-size-sm)", color: "var(--color-primary)" }}>
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pickQr} disabled={uploading} />
              <ImagePlus size={16} /> {uploading ? "Uploading…" : qrSrc ? "Replace QR" : "Upload QR"}
            </label>
          </VStack>
          <div style={{ flex: 1, minWidth: 220 }}>
            <Field label="Instructions for students (optional)" htmlFor="pe-instructions">
              <Textarea id="pe-instructions" rows={5} maxLength={1000} value={form.instructions} onChange={(event) => set("instructions", event.target.value)}
                placeholder="e.g. Account name, or 'Write your roll number in the payment remarks'" />
            </Field>
          </div>
        </HStack>
        <HStack justify="end">
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={save.isPending || uploading}>Save settings</Button>
        </HStack>
      </VStack>
    </Surface>
  )
}

/** One request: proof, details, and Verify / Reject for the Accountant. */
const RequestModal = ({ request, period, accountant, onClose, onDone }) => {
  const { toast } = useToast()
  const [catererId, setCatererId] = useState(request.suggestedCaterer?.id || "")
  const [note, setNote] = useState("")
  const [rejecting, setRejecting] = useState(false)
  const [error, setError] = useState("")
  const proof = useBlob(`proof-${request.id}`, () => diningPayEatApi.proofBlob(request.id))
  const pending = request.status === "submitted"
  const isPdf = proof.type === "application/pdf" || request.payment.contentType === "application/pdf"

  const act = useMutation({
    mutationFn: () => (rejecting
      ? diningPayEatApi.reject(request.id, { reason: note })
      : diningPayEatApi.verify(request.id, { catererId, note })),
    onSuccess: () => {
      toast.success(rejecting ? "Payment rejected" : "Payment verified: the student can eat on the paid days")
      onDone()
    },
    onError: (actError) => setError(getErrorMessage(actError, "Couldn't save that")),
  })

  const status = PAY_EAT_STATUS[request.status] || { label: request.status, tone: "neutral" }
  const row = (label, value) => (
    <HStack justify="between" gap={3} style={{ fontSize: "var(--font-size-sm)" }}>
      <Text as="span" color="muted" size="sm">{label}</Text>
      <Text as="span" size="sm" style={{ textAlign: "right" }}>{value || "—"}</Text>
    </HStack>
  )

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`${request.student.name || request.rollNumber} · ${formatRange(request.fromKey, request.toKey)}`}
      width={880}
      footer={pending && accountant ? (
        rejecting ? (
          <>
            <Button variant="secondary" onClick={() => { setRejecting(false); setError("") }}>Back</Button>
            <Button variant="danger" onClick={() => act.mutate()} loading={act.isPending} disabled={act.isPending || !note.trim()}><X size={16} /> Reject payment</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={() => { setRejecting(true); setNote(""); setError("") }}>Reject…</Button>
            <Button onClick={() => act.mutate()} loading={act.isPending} disabled={act.isPending || !catererId}><Check size={16} /> Verify payment</Button>
          </>
        )
      ) : <Button variant="secondary" onClick={onClose}>Close</Button>}
    >
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "var(--spacing-5)" }}>
        <VStack gap="small">
          <Label>Payment proof</Label>
          <div style={{ border: "1px solid var(--color-border-primary)", borderRadius: "var(--radius-lg)", background: "var(--color-bg-secondary)", minHeight: 320, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            {!proof.url ? (
              <Text size="sm" color="muted">{proof.error || "Loading…"}</Text>
            ) : isPdf ? (
              <iframe title="Payment proof" src={proof.url} style={{ width: "100%", height: 460, border: 0 }} />
            ) : (
              <img src={proof.url} alt="Payment proof" style={{ maxWidth: "100%", maxHeight: 520, objectFit: "contain" }} />
            )}
          </div>
          {proof.url && (
            <a href={proof.url} target="_blank" rel="noreferrer" style={{ fontSize: "var(--font-size-sm)", display: "inline-flex", gap: 4, alignItems: "center" }}>
              <ExternalLink size={14} /> Open in a new tab
            </a>
          )}
        </VStack>
        <VStack gap="small">
          <HStack justify="between" align="center"><Label>Details</Label><StatusBadge status={status.label} tone={status.tone} /></HStack>
          {row("Student", `${request.student.name} · ${request.rollNumber}`)}
          {row("Email", request.student.email)}
          {row("Hostel", [request.student.hostel, request.student.room].filter(Boolean).join(" · "))}
          {row("Days", `${formatRange(request.fromKey, request.toKey)} · ${pluralize(request.days, "day")}`)}
          {row("Amount due", `${formatCurrency(request.amount)} (${request.days} × ${formatCurrency(request.dailyRate)})`)}
          {row("UTR", <span style={{ fontFamily: "var(--font-mono, monospace)" }}>{request.payment.utr}</span>)}
          {row("Paid on", formatDayMonth(request.payment.paidOn))}
          {request.payment.note && row("Student's note", request.payment.note)}
          {row("Preferences", request.preferences.map((caterer, index) => `${index + 1}. ${caterer.name}${index >= request.chosenPreferences ? " (default)" : ""}`).join("  "))}
          {request.caterer && row("Eats at", request.caterer.name)}
          {request.reviewNote && row(request.status === "rejected" ? "Reason" : "Accountant's note", request.reviewNote)}
          {error && <Alert type="error" icon>{error}</Alert>}
          {pending && !accountant && (
            <Alert type="info" icon>Only an Admin with the Accountant role can verify or reject this payment.</Alert>
          )}
          {pending && accountant && !rejecting && (
            <VStack gap="small" style={{ marginTop: "var(--spacing-2)" }}>
              <Field label="Caterer" htmlFor="pe-caterer" help={request.suggestedCaterer ? `Suggested: ${request.suggestedCaterer.name} (most preferred with seats)` : undefined}>
                <Select id="pe-caterer" value={catererId} onChange={(event) => setCatererId(event.target.value)}
                  options={[{ value: "", label: "Pick a caterer" }, ...period.caterers.map((caterer) => ({ value: caterer.id, label: caterer.name }))]} />
              </Field>
              <Field label="Note (optional)" htmlFor="pe-note">
                <Input id="pe-note" value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} />
              </Field>
              <Text size="xs" color="muted">Check that {formatCurrency(request.amount)} with UTR {request.payment.utr} reached the account before verifying.</Text>
            </VStack>
          )}
          {pending && accountant && rejecting && (
            <Field label="Why is it rejected?" htmlFor="pe-reason" required help="The student sees this">
              <Textarea id="pe-reason" rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder="e.g. No payment with this UTR, or the amount is short" />
            </Field>
          )}
        </VStack>
      </div>
    </Modal>
  )
}

/**
 * Pay and Eat: students not allocated for some days pay per day and eat.
 * Admin and the Dining Office set it up per period; only Admin + Accountant
 * verifies payments. Mounted at /admin/dining-pay-eat and /dining-office/pay-eat.
 */
const DiningPayEatPage = () => {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const accountant = user?.role === "Admin" && user?.subRole === "Accountant"
  const [pickedId, setPickedId] = useState("")
  const [status, setStatus] = useState("submitted")
  const [openId, setOpenId] = useState(null)

  const periodsQuery = useQuery({ queryKey: [...KEY, "periods"], queryFn: () => diningPayEatApi.periods() })
  const periods = useMemo(() => periodsQuery.data?.periods || [], [periodsQuery.data])
  const period = periods.find((item) => item.id === pickedId)
    || periods.find((item) => item.current)
    || periods.find((item) => item.settings.enabled)
    || periods[0]
  const requestsQuery = useQuery({
    queryKey: [...KEY, "requests", period?.id, status],
    queryFn: () => diningPayEatApi.requests(period.id, status === "all" ? "" : status),
    enabled: Boolean(period),
  })
  const requests = requestsQuery.data?.requests || []
  const open = requests.find((row) => row.id === openId) || null
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY })

  if (periodsQuery.isLoading) return <LoadingState message="Loading dining periods..." />
  if (periodsQuery.isError) return <ErrorState message={getErrorMessage(periodsQuery.error, "Couldn't load dining periods")} onRetry={() => periodsQuery.refetch()} />

  const counts = period?.counts || {}
  const tabs = [...STATUS_TABS.map((value) => ({
    value,
    label: `${{ submitted: "To verify", verified: "Verified", rejected: "Rejected", cancelled: "Cancelled" }[value]}${counts[value] ? ` (${counts[value]})` : ""}`,
  })), { value: "all", label: "All" }]

  return (
    <Page>
      <PageHeader title="Pay and Eat" subtitle={accountant ? "Verify student payments for days they pay to eat." : "Let students pay per day to eat on days they aren't allocated."} />
      <Page.Body>
        {!period ? (
          <EmptyState icon={Wallet} title="No dining periods" message="Create a dining period first, then turn on Pay and Eat for it." />
        ) : (
          <VStack gap="large">
            <HStack gap={3} align="end" wrap>
              <div style={{ minWidth: 260 }}>
                <Field label="Dining period" htmlFor="pe-period">
                  <Select id="pe-period" value={period.id} onChange={(event) => { setPickedId(event.target.value); setOpenId(null) }}
                    options={periods.map((item) => ({ value: item.id, label: `${periodLabel(item)}${item.settings.enabled ? " · Pay and Eat on" : ""}` }))} />
                </Field>
              </div>
              <StatusBadge status={period.settings.enabled ? `On · ${formatRange(period.settings.window?.fromKey, period.settings.window?.toKey)}` : "Off"} tone={period.settings.enabled ? "success" : "neutral"} />
            </HStack>

            <SettingsCard key={`${period.id}-${period.settings.updatedAt || ""}`} period={period} onSaved={refresh} />

            <VStack gap="small">
              <HStack justify="between" align="center" wrap gap={3}>
                <Text as="span" weight="semibold" style={{ color: "var(--color-text-heading)" }}>Requests</Text>
                <FilterTabs tabs={tabs} activeTab={status} setActiveTab={setStatus} size="sm" />
              </HStack>
              {requestsQuery.isLoading ? (
                <LoadingState message="Loading requests..." />
              ) : requestsQuery.isError ? (
                <ErrorState message={getErrorMessage(requestsQuery.error, "Couldn't load requests")} onRetry={() => requestsQuery.refetch()} />
              ) : requests.length === 0 ? (
                <Text size="sm" color="muted">No requests here.</Text>
              ) : (
                <div style={{ overflowX: "auto", border: "1px solid var(--color-border-primary)", borderRadius: "var(--radius-lg)" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "var(--font-size-sm)" }}>
                    <thead>
                      <tr style={{ background: "var(--color-bg-secondary)" }}>
                        <th style={cell}>Student</th>
                        <th style={cell}>Days</th>
                        <th style={{ ...cell, textAlign: "right" }}>Amount</th>
                        <th style={cell}>UTR</th>
                        <th style={cell}>Paid on</th>
                        <th style={cell}>Caterer</th>
                        <th style={cell}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {requests.map((row) => {
                        const tone = PAY_EAT_STATUS[row.status] || { label: row.status, tone: "neutral" }
                        return (
                          <tr key={row.id} onClick={() => setOpenId(row.id)} style={{ borderTop: "1px solid var(--color-border-primary)", cursor: "pointer" }}>
                            <td style={{ ...cell, whiteSpace: "normal" }}>
                              <strong>{row.student.name || "—"}</strong>
                              <Text as="span" size="xs" color="muted" style={{ display: "block" }}>{[row.rollNumber, row.student.hostel].filter(Boolean).join(" · ")}</Text>
                            </td>
                            <td style={cell}>{formatRange(row.fromKey, row.toKey)} · {row.days}</td>
                            <td style={{ ...cell, textAlign: "right" }}>{formatCurrency(row.amount)}</td>
                            <td style={{ ...cell, fontFamily: "var(--font-mono, monospace)" }}>{row.payment.utr}</td>
                            <td style={cell}>{formatDayMonth(row.payment.paidOn)}</td>
                            <td style={cell}>{row.caterer?.name || (row.suggestedCaterer ? `${row.suggestedCaterer.name}?` : "—")}</td>
                            <td style={cell}><StatusBadge status={tone.label} tone={tone.tone} /></td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </VStack>
          </VStack>
        )}
      </Page.Body>
      {open && period && (
        <RequestModal
          key={open.id}
          request={open}
          period={period}
          accountant={accountant}
          onClose={() => setOpenId(null)}
          onDone={() => { setOpenId(null); refresh() }}
        />
      )}
    </Page>
  )
}

export default DiningPayEatPage
