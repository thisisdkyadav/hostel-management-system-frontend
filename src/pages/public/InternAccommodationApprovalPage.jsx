import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useParams } from "react-router-dom"
import { Alert, Badge, Button, Checkbox, HStack, Text, Textarea, VStack } from "hzero"
import { h4Api } from "@/service/modules/intern-accommodation.api"
import { date, labels } from "@/components/intern-accommodation/h4.format"
import "@/components/intern-accommodation/h4.css"

// Faculty approval of office-made intern requests, opened from the email
// button. No login: the link is personal to the faculty. Approve is the
// default, one click; sending back needs a reason.
const nightsText = (n) => `${n} night${n === 1 ? "" : "s"}`

function RequestRow({ request: r, selectable, checked, onToggle }) {
  const study = [r.course, r.department].filter(Boolean).join(", ")
  return (
    <div className="h4-approve-row">
      <HStack justify="between" align="start" gap={3} wrap>
        <HStack gap={3} align="start">
          {selectable && (
            <Checkbox checked={checked} onChange={onToggle} aria-label={`Select ${r.applicantName}`} />
          )}
          <VStack gap={1}>
            <Text weight="semibold">{r.applicantName}</Text>
            <Text size="sm" color="muted">
              {[r.gender, r.institute].filter(Boolean).join(" · ")}
            </Text>
            {study && <Text size="sm" color="muted">{study}</Text>}
          </VStack>
        </HStack>
        {!r.pending && <Badge>{labels[r.status] || r.status}</Badge>}
      </HStack>
      <VStack gap={1} className="h4-approve-meta">
        <Text size="sm">
          {date(r.stay.fromDate)} to {date(r.stay.toDate)} · {nightsText(r.nights)}
          {r.mess === "with" ? " · with mess" : ""}
        </Text>
        {r.stay.purpose && <Text size="sm" color="muted">{r.stay.purpose}</Text>}
      </VStack>
    </div>
  )
}

export default function InternAccommodationApprovalPage() {
  const { token } = useParams()
  const query = useQuery({
    queryKey: ["h4-faculty-approval", token],
    queryFn: () => h4Api.facultyLink(token),
    select: (res) => res?.data,
    retry: false,
    refetchOnWindowFocus: false,
  })
  const [unchecked, setUnchecked] = useState(() => new Set())
  const [sendBack, setSendBack] = useState(false)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [done, setDone] = useState(null)

  const data = query.data
  const requests = data?.requests || []
  const pending = requests.filter((r) => r.pending)
  const handled = requests.filter((r) => !r.pending)
  const selected = pending.filter((r) => !unchecked.has(r._id))
  const many = pending.length > 1

  const toggle = (id) =>
    setUnchecked((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  const submit = async (action) => {
    setBusy(true)
    setError("")
    try {
      const res = await h4Api.facultyLinkDecide(token, {
        action,
        reason: reason.trim(),
        requests: selected.map((r) => ({ id: r._id, revision: r.revision })),
      })
      const results = res?.data?.results || []
      const failed = results.filter((x) => !x.success)
      const ok = results.length - failed.length
      if (failed.length) setError(failed.map((x) => x.message).join(" "))
      if (ok) setDone({ action, count: ok })
      setSendBack(false)
      setReason("")
      setUnchecked(new Set())
      await query.refetch()
    } catch (e) {
      setError(e.message || "Could not save. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="h4-public">
      <div className="h4-public-card h4-approve-card">
        <VStack gap={5}>
          <VStack gap={1}>
            <Text size="xs" color="muted">IIT Indore · Hostel accommodation</Text>
            <Text as="h1" size="xl" weight="bold">
              {many ? `Approve accommodation for ${pending.length} students` : "Approve accommodation"}
            </Text>
            {data && (
              <Text size="sm" color="muted">
                {data.creatorName || "The office"} requested hostel accommodation under your supervision
                {data.facultyName ? ` (${data.facultyName})` : ""}. It goes to the Chief Warden Office once you
                approve, and the student is emailed then.
              </Text>
            )}
          </VStack>

          {query.isLoading && <Text>Loading…</Text>}
          {query.error && <Alert type="error" title="Link unavailable">{query.error.message}</Alert>}
          {done && (
            <Alert type="success" title={done.action === "approve" ? "Approved" : "Sent back"}>
              {done.action === "approve"
                ? `Thank you. ${done.count === 1 ? "The request has" : `${done.count} requests have`} gone to the Chief Warden Office, and the ${done.count === 1 ? "student has" : "students have"} been emailed with you in copy.`
                : `${done.count === 1 ? "The request has" : `${done.count} requests have`} been sent back to the office with your reason. The student has not been emailed.`}
            </Alert>
          )}
          {error && <Alert type="error">{error}</Alert>}

          {pending.length > 0 && (
            <VStack gap={3}>
              {pending.map((r) => (
                <RequestRow
                  key={r._id}
                  request={r}
                  selectable={many}
                  checked={!unchecked.has(r._id)}
                  onToggle={() => toggle(r._id)}
                />
              ))}
            </VStack>
          )}

          {pending.length > 0 &&
            (sendBack ? (
              <VStack gap={3}>
                <Textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  placeholder="What should the office correct? (required)"
                  autoFocus
                />
                <HStack gap={2} wrap>
                  <Button
                    variant="danger"
                    onClick={() => submit("send_back")}
                    loading={busy}
                    disabled={busy || !reason.trim() || !selected.length}
                  >
                    Send back{many ? ` ${selected.length}` : ""}
                  </Button>
                  <Button variant="ghost" onClick={() => setSendBack(false)} disabled={busy}>
                    Cancel
                  </Button>
                </HStack>
              </VStack>
            ) : (
              <VStack gap={2}>
                <Button
                  size="lg"
                  fullWidth
                  onClick={() => submit("approve")}
                  loading={busy}
                  disabled={busy || !selected.length}
                >
                  {many ? `Approve ${selected.length} of ${pending.length}` : "Approve"}
                </Button>
                <HStack justify="center">
                  <Button variant="ghost" size="sm" onClick={() => setSendBack(true)} disabled={busy}>
                    Not approving? Send back to the office
                  </Button>
                </HStack>
              </VStack>
            ))}

          {data && !pending.length && !done && (
            <Alert type="info" title="Nothing to approve">
              {requests.length === 1 ? "This request has" : "These requests have"} already been handled.
            </Alert>
          )}

          {handled.length > 0 && (
            <VStack gap={3}>
              <Text size="sm" weight="semibold" color="muted">Already handled</Text>
              {handled.map((r) => (
                <RequestRow key={r._id} request={r} />
              ))}
            </VStack>
          )}

          {data && (
            <Text size="xs" color="muted">
              Personal link, no login needed · valid until {date(data.expiresAt)}
            </Text>
          )}
        </VStack>
      </div>
    </main>
  )
}
