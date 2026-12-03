import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Alert, Badge, Button, Field, HStack, Modal, Text, Textarea, VStack, useToast } from "hzero"
import { h4Api } from "@/service/modules/intern-accommodation.api"

// What CW Office writes to the student by default when asking for a new photo.
export const DEFAULT_PHOTO_MESSAGE = `The face scanner at the mess could not read your photo, so it cannot identify you at meals. Please upload a new photo that follows these requirements:
- Only your face (head and shoulders), looking straight at the camera
- Neutral expression: no smiling, mouth closed, eyes open
- Full face visible: hair away from the eyes; no sunglasses, cap, mask or headphones
- Even light on your face and a plain background
- Not blurred, no filters, not a photo of a photo or of an ID card`

const CHECK = {
  checking: { type: "info", label: "Checking on the machine…" },
  works: { type: "success", label: "Works: the machine made a face from this photo" },
  refused: { type: "error", label: "Doesn't work" },
  noAnswer: { type: "warning", label: "The machine didn't answer. Try again." },
}

/**
 * CW Office tools for an intern's mess photo: whether the face machines can
 * read it ("Check on machine", plus what the machines said for interns already
 * on them) and "Ask for a new photo" (emails the student the upload link with a
 * message). The existing approve / reject stays in H4Detail.
 */
export default function H4MessFace({ request, onRefresh }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState(DEFAULT_PHOTO_MESSAGE)
  const photo = request.h4.messPhoto
  const key = ["h4", "photo-status", request._id]
  const status = useQuery({
    queryKey: key,
    queryFn: () => h4Api.photoStatus(request._id).then((res) => res.data),
    refetchInterval: (query) => (query.state.data?.check?.status === "checking" ? 4000 : false),
  })
  const data = status.data || {}
  const check = data.check || { status: "none" }
  const machines = data.machines || []
  const refused = machines.filter((m) => m.faceOk === false)
  const ok = machines.filter((m) => m.faceOk === true)

  const runCheck = async () => {
    setError("")
    setBusy(true)
    try {
      const res = await h4Api.action(request._id, "photo-check", {})
      queryClient.setQueryData(key, res.data)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const askForPhoto = async () => {
    setError("")
    setBusy(true)
    try {
      const res = await h4Api.action(request._id, "photo-request", { revision: request.h4.revision, message })
      toast.success(res.message || "Email sent to the student")
      setAsking(false)
      await onRefresh()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const shown = CHECK[check.status]
  return (
    <VStack gap={2}>
      {data.pin && <Text size="xs" color="muted">Face machine ID: {data.pin}</Text>}
      {machines.length > 0 && (
        <HStack gap={2} wrap>
          {refused.length > 0 && <Badge variant="danger">Face not read on {refused.length} of {machines.length} machines</Badge>}
          {!refused.length && ok.length > 0 && <Badge variant="success">On the machines: face works</Badge>}
          {!refused.length && !ok.length && <Badge>Being added to the machines</Badge>}
        </HStack>
      )}
      {refused[0]?.message && <Text size="xs" color="muted">Machine says: {refused[0].message}</Text>}
      {shown && (
        <Alert type={shown.type}>
          {shown.label}
          {check.status === "refused" && check.message ? `: ${check.message}` : ""}
          {check.outdated ? " (checked an earlier photo)" : ""}
        </Alert>
      )}
      {photo?.reupload?.requestedAt && (
        <Text size="xs" color="muted">New photo asked for on {new Date(photo.reupload.requestedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}; waiting for the student.</Text>
      )}
      {error && <Alert type="error">{error}</Alert>}
      <HStack gap={2} wrap>
        {photo?.fileRef && (
          <Button size="sm" variant="secondary" disabled={busy || check.status === "checking"} onClick={runCheck}>
            Check on machine
          </Button>
        )}
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => setAsking(true)}>
          Ask for a new photo
        </Button>
      </HStack>
      <Modal
        isOpen={asking}
        onClose={() => setAsking(false)}
        title="Ask for a new photo"
        footer={
          <HStack gap={2} justify="end">
            <Button variant="ghost" onClick={() => setAsking(false)}>Cancel</Button>
            <Button disabled={busy || !message.trim()} onClick={askForPhoto}>Send email</Button>
          </HStack>
        }
      >
        <VStack gap={3}>
          <Text size="sm">
            {request.applicantName} gets an email with the upload link and your message. Their current photo stays in use until you approve the new one.
          </Text>
          <Field label="Message to the student" required>
            <Textarea rows={8} value={message} onChange={(e) => setMessage(e.target.value)} />
          </Field>
        </VStack>
      </Modal>
    </VStack>
  )
}
