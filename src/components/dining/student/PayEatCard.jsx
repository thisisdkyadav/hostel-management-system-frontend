import { useEffect, useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AdaptiveConfirmDialog as ConfirmDialog } from "@/components/common/AdaptiveConfirm"
import { Alert, Button, Field, Input, Select, StatusBadge, Textarea } from "hzero"
import Modal from "@/components/common/AdaptiveModal"
import { FileCheck2, QrCode, Upload, Wallet } from "lucide-react"
import { studentApi } from "@/service"
import { queryKeys } from "@/lib/query"
import { formatRange, getErrorMessage, localTodayKey, pluralize } from "../caterer/catererHelpers"
import { formatCurrency } from "../diningBillingHelpers"
import { useInPhoneShell } from "@/components/student-phone/phoneShellContext"
import { PAY_EAT_STATUS, payEatQuery } from "./payEatHelpers"

const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th"]
const MAX_PROOF_MB = 10
const ACCEPT = ".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"

/** An object URL for a Blob fetched by `load`, revoked when it changes. */
const useBlobUrl = (key, load) => {
  const [state, setState] = useState({ key: null, url: "", error: "" })
  useEffect(() => {
    if (!key) return undefined
    let url = ""
    let live = true
    load()
      .then((blob) => {
        url = URL.createObjectURL(blob)
        if (live) setState({ key, url, error: "" })
      })
      .catch((error) => live && setState({ key, url: "", error: getErrorMessage(error, "Couldn't load it") }))
    return () => {
      live = false
      if (url) URL.revokeObjectURL(url)
    }
    // `load` is recreated each render; the key decides when to refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state.key === key ? state : { url: "", error: "" }
}

const utcDay = (key) => Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)))
const dayCount = (fromKey, toKey) => Math.round((utcDay(toKey) - utcDay(fromKey)) / 86400000) + 1

const blockedIn = (blocked, fromKey, toKey) =>
  (blocked || []).find((run) => run.fromKey <= toKey && run.toKey >= fromKey) || null

/** The student's "pay for meals" form for one or more offering periods. */
const PayEatModal = ({ offers, onClose, onDone }) => {
  const [periodId, setPeriodId] = useState(offers[0]?.period.id || "")
  const offer = offers.find((item) => item.period.id === periodId) || offers[0]
  const [form, setForm] = useState({ fromKey: "", toKey: "", utr: "", paidOn: "", note: "" })
  const [prefs, setPrefs] = useState([])
  const [proof, setProof] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const qr = useBlobUrl(offer ? `qr-${offer.period.id}` : null, () => studentApi.getPayEatQr(offer.period.id))
  const today = localTodayKey()
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))

  const datesSet = form.fromKey && form.toKey && form.fromKey <= form.toKey
  const days = datesSet ? dayCount(form.fromKey, form.toKey) : 0
  const amount = Math.round(days * (offer?.dailyRate || 0) * 100) / 100
  const clash = datesSet ? blockedIn(offer?.blocked, form.fromKey, form.toKey) : null
  const slots = offer?.preferenceSlots || 0
  const rest = (offer?.caterers || []).filter((caterer) => !prefs.includes(caterer.id))

  const submit = useMutation({
    mutationFn: (payload) => studentApi.submitPayEat(payload),
    onSuccess: () => onDone("Sent to the Accountant. You can eat on those days once your payment is verified."),
    onError: (submitError) => setError(getErrorMessage(submitError, "Couldn't send that. Please check the details.")),
  })

  const pickPeriod = (value) => {
    setPeriodId(value)
    setPrefs([])
    setForm((prev) => ({ ...prev, fromKey: "", toKey: "" }))
  }

  const pickPref = (index, value) => {
    setPrefs((prev) => {
      const next = prev.slice(0, index)
      if (value) next[index] = value
      return next
    })
  }

  const pickFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (file.size > MAX_PROOF_MB * 1024 * 1024) return setError(`The file is larger than ${MAX_PROOF_MB} MB.`)
    setError("")
    setUploading(true)
    try {
      const stored = await studentApi.uploadPayEatProof(file)
      setProof({ ...stored, fileName: stored.fileName || file.name })
    } catch (uploadError) {
      setError(getErrorMessage(uploadError, "Couldn't upload that file. Try a PNG, JPG or PDF."))
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!datesSet) return setError("Pick the first and last day you want to eat.")
    if (clash) return setError(`You can't pay for ${formatRange(clash.fromKey, clash.toKey)}: you already eat or have a request on those days.`)
    if (slots > 0 && !prefs[0]) return setError("Pick your 1st choice of caterer.")
    if (!proof?.fileRef) return setError("Upload the payment screenshot or PDF.")
    if (!/^\d{12}$/.test(form.utr)) return setError("Enter the 12-digit UTR of your payment.")
    if (!form.paidOn) return setError("Enter the date you paid.")
    setError("")
    submit.mutate({
      periodId: offer.period.id,
      fromKey: form.fromKey,
      toKey: form.toKey,
      preferences: prefs.filter(Boolean),
      fileRef: proof.fileRef,
      contentType: proof.contentType,
      fileName: proof.fileName,
      utr: form.utr,
      paidOn: form.paidOn,
      note: form.note,
    })
  }

  if (!offer) return null
  const ready = datesSet && !clash && (slots === 0 || prefs[0]) && proof?.fileRef && form.utr.length === 12 && form.paidOn

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Pay and eat"
      width={560}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="sd-payeat-form" variant="primary" loading={submit.isPending} disabled={submit.isPending || uploading || !ready}>
            Send for verification
          </Button>
        </>
      }
    >
      <form id="sd-payeat-form" className="sd-form" onSubmit={handleSubmit}>
        <p className="sd-form__note">
          Pay for the days you want to eat at the mess: {formatCurrency(offer.dailyRate)} a day. Pick the days, pay the amount to the QR below,
          then upload the proof with the UTR. The Accountant checks the payment; once verified, the scanner lets you in on those days.
        </p>
        {error && <Alert type="error" icon>{error}</Alert>}
        {offers.length > 1 && (
          <Field label="Dining period" htmlFor="sd-payeat-period" required>
            <Select
              id="sd-payeat-period"
              value={periodId}
              onChange={(event) => pickPeriod(event.target.value)}
              options={offers.map((item) => ({ value: item.period.id, label: formatRange(item.period.startDate, item.period.endDate) }))}
            />
          </Field>
        )}
        <p className="sd-form__note">
          Open for {formatRange(offer.openFrom, offer.openTo)}.
          {offer.blocked.length > 0 && ` Not open on ${offer.blocked.map((run) => formatRange(run.fromKey, run.toKey)).join(", ")} (you already eat or have a request then).`}
        </p>
        <div className="sd-form__dates">
          <Field label="First day" htmlFor="sd-payeat-from" required>
            <Input id="sd-payeat-from" type="date" min={offer.openFrom} max={offer.openTo} value={form.fromKey} onChange={set("fromKey")} required />
          </Field>
          <Field label="Last day" htmlFor="sd-payeat-to" required>
            <Input id="sd-payeat-to" type="date" min={form.fromKey || offer.openFrom} max={offer.openTo} value={form.toKey} onChange={set("toKey")} required />
          </Field>
        </div>
        {datesSet && (
          <div className="sd-preview">
            <p className="sd-preview__summary" data-type={clash ? "long-term" : undefined}>
              {clash
                ? `${formatRange(clash.fromKey, clash.toKey)} is not open. Pick other days.`
                : `${pluralize(days, "day")} × ${formatCurrency(offer.dailyRate)} = ${formatCurrency(amount)}`}
            </p>
          </div>
        )}

        <div className="sd-payeat__qr">
          {qr.url ? (
            <img src={qr.url} alt="Payment QR code" />
          ) : (
            <span className="sd-payeat__qr-empty"><QrCode size={28} aria-hidden="true" />{qr.error || "Loading QR…"}</span>
          )}
          <div>
            <strong>{datesSet && !clash ? `Pay ${formatCurrency(amount)}` : "Scan to pay"}</strong>
            {offer.instructions && <p className="sd-form__note" style={{ whiteSpace: "pre-line" }}>{offer.instructions}</p>}
          </div>
        </div>

        {slots > 0 && (
          <div className="sd-form__dates">
            {Array.from({ length: slots }, (_, index) => {
              const taken = prefs.slice(0, index)
              const options = offer.caterers.filter((caterer) => !taken.includes(caterer.id))
              const disabled = index > 0 && !prefs[index - 1]
              return (
                <Field key={index} label={`${ORDINAL[index] || `${index + 1}th`} choice of caterer`} htmlFor={`sd-payeat-pref-${index}`} required={index === 0}>
                  <Select
                    id={`sd-payeat-pref-${index}`}
                    value={prefs[index] || ""}
                    disabled={disabled}
                    onChange={(event) => pickPref(index, event.target.value)}
                    options={[{ value: "", label: index === 0 ? "Pick a caterer" : "No preference" }, ...options.map((caterer) => ({ value: caterer.id, label: caterer.name }))]}
                  />
                </Field>
              )
            })}
          </div>
        )}
        {slots > 0 && prefs[0] && rest.length > 0 && (
          <p className="sd-form__note">If your choices are full, you&apos;ll be placed with {rest.map((caterer) => caterer.name).join(", then ")}.</p>
        )}

        <Field label="Payment screenshot or PDF" required help={`PNG, JPG, WEBP or PDF, up to ${MAX_PROOF_MB} MB`}>
          <label className="sd-payeat__file">
            <input type="file" accept={ACCEPT} onChange={pickFile} disabled={uploading} hidden />
            {proof?.fileRef ? <FileCheck2 size={16} aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />}
            <span>{uploading ? "Uploading…" : proof?.fileRef ? `${proof.fileName || "Uploaded"} · change` : "Choose file"}</span>
          </label>
        </Field>
        <div className="sd-form__dates">
          <Field label="UTR" htmlFor="sd-payeat-utr" required help="The 12-digit reference number of the payment">
            <Input
              id="sd-payeat-utr"
              value={form.utr}
              inputMode="numeric"
              maxLength={12}
              placeholder="12-digit number"
              onChange={(event) => setForm((prev) => ({ ...prev, utr: event.target.value.replace(/\D/g, "").slice(0, 12) }))}
            />
          </Field>
          <Field label="Date of payment" htmlFor="sd-payeat-paid" required>
            <Input id="sd-payeat-paid" type="date" max={today} value={form.paidOn} onChange={set("paidOn")} />
          </Field>
        </div>
        <Field label="Note (optional)" htmlFor="sd-payeat-note">
          <Textarea id="sd-payeat-note" rows={2} maxLength={500} value={form.note} onChange={set("note")} placeholder="Anything the Accountant should know" />
        </Field>
      </form>
    </Modal>
  )
}

/**
 * Pay and Eat on the student dining page: shown when a period offers it to
 * the student or they have requests. Lists requests, opens the pay form.
 */
const PayEatCard = ({ onMessage }) => {
  const queryClient = useQueryClient()
  const inPhone = useInPhoneShell()
  const [open, setOpen] = useState(false)
  const [cancelling, setCancelling] = useState(null)
  const query = useQuery(payEatQuery())
  const offers = useMemo(() => query.data?.offers || [], [query.data])
  const requests = query.data?.requests || []
  const live = requests.filter((row) => row.status !== "cancelled")

  const cancel = useMutation({
    mutationFn: (id) => studentApi.cancelPayEat(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.dining.payEat() })
      setCancelling(null)
      onMessage?.({ type: "success", text: "Request cancelled." })
    },
    onError: (error) => {
      setCancelling(null)
      onMessage?.({ type: "error", text: getErrorMessage(error, "Couldn't cancel that request.") })
    },
  })

  if (!offers.length && !live.length) return null

  const done = (text) => {
    setOpen(false)
    for (const key of [queryKeys.dining.payEat(), queryKeys.dining.billing()]) queryClient.invalidateQueries({ queryKey: key })
    onMessage?.({ type: "success", text })
  }

  return (
    <section className="sd-card">
      <header className="sd-card__head">
        <h2 className="sd-card__title">Pay and eat</h2>
        {offers.length > 0 && !inPhone && (
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            <Wallet size={15} /> Pay for days
          </Button>
        )}
      </header>
      <p className="sd-card__note">
        {offers.length > 0
          ? `Not allocated a caterer for some days? Pay ${formatCurrency(offers[0].dailyRate)} a day and eat at the mess.`
          : "Days you paid for separately."}
      </p>
      {offers.length > 0 && inPhone && (
        <button type="button" className="mk-btn mk-btn--primary sd-away__ask" onClick={() => setOpen(true)}>
          <Wallet size={18} aria-hidden="true" /> Pay for days
        </button>
      )}
      {live.length > 0 && (
        <ul className="sd-away">
          {live.map((row) => {
            const status = PAY_EAT_STATUS[row.status] || { label: row.status, tone: "neutral" }
            return (
              <li key={row.id} className="sd-away__row" data-ahead={row.toKey >= localTodayKey() || undefined}>
                <div className="sd-away__when">
                  <span className="sd-away__dates">{formatRange(row.fromKey, row.toKey)}</span>
                  <span className="sd-away__meta">
                    {pluralize(row.days, "day")} · {formatCurrency(row.amount)} · UTR {row.payment.utr}
                  </span>
                  {row.caterer && <span className="sd-away__where">Eat at {row.caterer.name}</span>}
                  {row.status === "rejected" && row.reviewNote && <span className="sd-away__where">{row.reviewNote}</span>}
                </div>
                <div className="sd-away__side">
                  {row.status === "submitted" && (
                    <button type="button" className="sd-link" onClick={() => setCancelling(row)}>Cancel</button>
                  )}
                  <StatusBadge status={status.label} tone={status.tone} showDot={!inPhone} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {open && offers.length > 0 && <PayEatModal offers={offers} onClose={() => setOpen(false)} onDone={done} />}
      <ConfirmDialog
        isOpen={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        onConfirm={() => cancel.mutate(cancelling.id)}
        title="Cancel this request?"
        message={cancelling ? `Your request for ${formatRange(cancelling.fromKey, cancelling.toKey)} will be withdrawn. Ask the dining office about a refund if you already paid.` : ""}
        confirmText="Cancel request"
        cancelText="Keep it"
        isDestructive
      />
    </section>
  )
}

export default PayEatCard
