import { useEffect, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Button, IconButton, LoadingState, Modal, Textarea, useConfirm, useToast } from "hzero"
import { ChevronLeft, ChevronRight, Download, FileText, Paperclip, Trash2 } from "lucide-react"
import AttachmentViewerModal from "@/components/expenditure/AttachmentViewerModal"
import { queryKeys } from "@/lib/query"
import { formsApi } from "@/service"
import { getMediaDownloadUrl, getMediaUrl } from "@/utils/mediaUtils"
import { TagToggleRow } from "./TagChip"
import { formatBytes, formatDateTime, isImageFile, isPdfFile, orderedAnswers } from "./formsShared"

const ACTIVITY_TEXT = {
  submitted: "submitted the form",
  edited: "edited the response",
  tag_added: "added",
  tag_removed: "removed",
  note: "updated the note",
}

const KV = ({ k, v }) => (
  <div>
    <div className="fm-kv-k">{k}</div>
    <div className="fm-kv-v">{v || "—"}</div>
  </div>
)

/** Files of one answer: image thumbnails, PDFs open in the viewer, other documents download. */
export const AnswerFiles = ({ files = [], onView }) => (
  <div className="fm-files">
    {files.map((file) =>
      isImageFile(file) ? (
        <button key={file.fileRef} type="button" className="fm-thumb" title={file.originalName} onClick={() => onView(file)}>
          <img src={getMediaUrl(file.fileRef)} alt={file.originalName || "Uploaded image"} loading="lazy" />
        </button>
      ) : isPdfFile(file) ? (
        <button key={file.fileRef} type="button" className="fm-file" onClick={() => onView(file)}>
          <FileText size={15} aria-hidden="true" />
          <span className="fm-file-name">{file.originalName || "Document.pdf"}</span>
          {file.size ? <span style={{ color: "var(--color-text-muted)", fontSize: "var(--font-size-xs)" }}>{formatBytes(file.size)}</span> : null}
        </button>
      ) : (
        <a key={file.fileRef} className="fm-file" href={getMediaDownloadUrl(file.fileRef)} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
          <Paperclip size={15} aria-hidden="true" />
          <span className="fm-file-name">{file.originalName || "File"}</span>
          <Download size={14} aria-hidden="true" />
        </a>
      )
    )}
  </div>
)

/**
 * One response in a pop-up: the student, every answer (files open inline),
 * tag toggles, an internal note and the activity log. ← / → step through
 * the rows of the table.
 */
const ResponseDetailModal = ({ form, responseId, onClose, onPrev, onNext, position, onToggleTag, busyTagId }) => {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const confirm = useConfirm()
  const [viewing, setViewing] = useState(null)
  const [noteState, setNoteState] = useState({ key: null, text: "" })

  const { data, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.forms.response(form._id, responseId),
    queryFn: () => formsApi.response(form._id, responseId),
    enabled: Boolean(responseId),
  })
  const response = data?.response
  // The note box follows the saved note until the admin types in it.
  const noteKey = response ? `${response._id}:${response.note || ""}` : null
  const note = noteState.key === noteKey ? noteState.text : response?.note || ""
  const setNote = (text) => setNoteState({ key: noteKey, text })

  useEffect(() => {
    const onKey = (event) => {
      if (viewing) return
      const tag = event.target?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA" || event.target?.isContentEditable) return
      if (event.key === "ArrowLeft" && onPrev) onPrev()
      if (event.key === "ArrowRight" && onNext) onNext()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onPrev, onNext, viewing])

  const saveNote = useMutation({
    mutationFn: () => formsApi.setNote(form._id, responseId, note.trim()),
    onSuccess: (result) => {
      queryClient.setQueryData(queryKeys.forms.response(form._id, responseId), { response: result.response })
      toast.success("Note saved")
    },
    onError: (err) => toast.error(err?.message || "Could not save the note"),
  })

  const remove = useMutation({
    mutationFn: () => formsApi.removeResponse(form._id, responseId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.forms.all })
      toast.success("Response deleted")
      onClose()
    },
    onError: (err) => toast.error(err?.message || "Could not delete the response"),
  })

  const student = response?.student || {}
  const noteDirty = (response?.note || "") !== note.trim()

  return (
    <>
      <Modal
        isOpen
        onClose={onClose}
        size="xl"
        fullHeight
        title={response ? `#${response.number} · ${student.name || "Student"}` : "Response"}
        description={response ? `Submitted ${formatDateTime(response.submittedAt)}${response.editedAt ? ` · edited ${formatDateTime(response.editedAt)}` : ""}` : undefined}
        headerExtra={
          response && (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-2)", paddingTop: "var(--spacing-2)" }}>
              <TagToggleRow tags={form.tags} activeIds={response.tagIds} busyTagId={busyTagId} onToggle={(tag, on) => onToggleTag(response, tag, on)} />
            </div>
          )
        }
        footer={
          <div style={{ display: "flex", alignItems: "center", gap: "var(--spacing-2)", width: "100%" }}>
            <IconButton
              variant="ghost"
              ariaLabel="Delete response"
              icon={<Trash2 size={16} />}
              isLoading={remove.isPending}
              disabled={!response}
              onClick={async () => {
                const ok = await confirm({
                  title: `Delete response #${response.number}?`,
                  message: `${student.name || "This student"}'s answers, tags and note are removed for good.${form.settings?.oneResponsePerStudent !== false ? " They can then answer the form again while it is open." : ""}`,
                  confirmText: "Delete",
                  isDestructive: true,
                })
                if (ok) remove.mutate()
              }}
            />
            <span style={{ flex: 1 }} />
            {position && <span style={{ fontSize: "var(--font-size-xs)", color: "var(--color-text-muted)" }}>{position}</span>}
            <IconButton variant="secondary" ariaLabel="Previous response" icon={<ChevronLeft size={16} />} disabled={!onPrev} onClick={onPrev} />
            <IconButton variant="secondary" ariaLabel="Next response" icon={<ChevronRight size={16} />} disabled={!onNext} onClick={onNext} />
            <Button variant="ghost" onClick={onClose}>
              Close
            </Button>
          </div>
        }
      >
        {isLoading ? (
          <LoadingState message="Loading response…" />
        ) : isError ? (
          <p className="fm-error">{error?.message || "Could not load this response."}</p>
        ) : response ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-5)" }}>
            <div className="fm-student-grid" style={{ padding: "var(--spacing-4)", borderRadius: "var(--radius-lg)", background: "var(--color-bg-secondary)" }}>
              <KV k="Name" v={student.name} />
              <KV k="Roll number" v={student.rollNumber} />
              <KV k="Email" v={student.email} />
              <KV k="Hostel / room" v={[student.hostel, student.room].filter(Boolean).join(" · ")} />
              <KV k="Degree" v={student.degree} />
              <KV k="Department" v={student.department} />
              <KV k="Batch" v={student.batch} />
              <KV k="Gender" v={student.gender} />
            </div>

            <div>
              {orderedAnswers(form.fields, response.answers).map((row) =>
                row.section ? (
                  <div key={row.key} style={{ padding: "var(--spacing-4) 0 var(--spacing-1)", fontWeight: "var(--font-weight-semibold)", color: "var(--color-primary)" }}>
                    {row.label}
                  </div>
                ) : (
                  <div key={row.key} className="fm-answer">
                    <div className="fm-answer-q">{row.label}</div>
                    {row.answer?.files?.length ? (
                      <AnswerFiles files={row.answer.files} onView={setViewing} />
                    ) : (
                      <div className="fm-answer-a" data-empty={row.answer ? undefined : "true"}>
                        {row.answer ? row.answer.text || "—" : "No answer"}
                      </div>
                    )}
                  </div>
                )
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-2)" }}>
              <div style={{ fontWeight: "var(--font-weight-semibold)", color: "var(--color-text-heading)" }}>Internal note</div>
              <Textarea rows={3} value={note} maxLength={2000} placeholder="Only admins see this (e.g. receipt verified, called the student…)" onChange={(e) => setNote(e.target.value)} />
              <div style={{ display: "flex", alignItems: "center", gap: "var(--spacing-2)" }}>
                {response.noteUpdatedAt && <span className="fm-help" style={{ fontSize: "var(--font-size-xs)" }}>Last saved {formatDateTime(response.noteUpdatedAt)}</span>}
                <span style={{ flex: 1 }} />
                <Button size="sm" variant="secondary" disabled={!noteDirty} loading={saveNote.isPending} onClick={() => saveNote.mutate()}>
                  Save note
                </Button>
              </div>
            </div>

            {response.activity?.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-2)" }}>
                <div style={{ fontWeight: "var(--font-weight-semibold)", color: "var(--color-text-heading)" }}>Activity</div>
                <div className="fm-activity">
                  {[...response.activity].reverse().map((item, index) => (
                    <div key={`${item.at}-${index}`}>
                      <span style={{ color: "var(--color-text-body)", fontWeight: "var(--font-weight-medium)" }}>{item.byName || "Someone"}</span> {ACTIVITY_TEXT[item.action] || item.action}
                      {item.tagName ? ` “${item.tagName}”` : ""} · {formatDateTime(item.at)}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Modal>
      {viewing && <AttachmentViewerModal attachment={viewing} onClose={() => setViewing(null)} />}
    </>
  )
}

export default ResponseDetailModal
