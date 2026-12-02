import { useEffect, useMemo, useState } from "react"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Button, DataTable, ErrorState, Pagination, SearchInput, Select, useToast } from "hzero"
import { Download, Inbox, Paperclip, Tags, UserX, X } from "lucide-react"
import { queryKeys } from "@/lib/query"
import { formsApi } from "@/service"
import { getMediaUrl } from "@/utils/mediaUtils"
import ResponseDetailModal from "./ResponseDetailModal"
import { TagChip, TagToggle, TagToggleRow } from "./TagChip"
import { downloadCsv, formatDateTime, relativeTime, safeFileName } from "./formsShared"

const PAGE_SIZES = ["25", "50", "100", "200"]
const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name", label: "Name A–Z" },
  { value: "roll", label: "Roll number" },
]

const useDebounced = (value, ms = 300) => {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return debounced
}

const answerCell = (response, fieldId) => {
  const answer = response.answers?.find((a) => a.fieldId === fieldId)
  if (!answer) return <span style={{ color: "var(--color-text-placeholder)" }}>—</span>
  if (answer.files?.length) {
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--color-text-muted)" }}>
        <Paperclip size={13} aria-hidden="true" /> {answer.files.length} file{answer.files.length === 1 ? "" : "s"}
      </span>
    )
  }
  return (
    <span className="fm-cell-clip" title={answer.text}>
      {answer.text}
    </span>
  )
}

/** Build and download the whole form's responses as CSV. */
const exportAll = async (form) => {
  const { form: meta, responses } = await formsApi.exportResponses(form._id)
  const questions = meta.fields.filter((f) => f.type !== "section")
  const tagName = new Map(meta.tags.map((t) => [String(t._id), t.name]))
  const header = ["#", "Submitted", "Edited", "Name", "Roll number", "Email", "Hostel", "Room", "Degree", "Department", "Batch", "Gender", ...questions.map((q) => q.label), "Tags", "Internal note"]
  const rows = responses.map((r) => {
    const s = r.student || {}
    const byField = new Map((r.answers || []).map((a) => [a.fieldId, a]))
    return [
      r.number,
      formatDateTime(r.submittedAt),
      r.editedAt ? formatDateTime(r.editedAt) : "",
      s.name,
      s.rollNumber,
      s.email,
      s.hostel,
      s.room,
      s.degree,
      s.department,
      s.batch,
      s.gender,
      ...questions.map((q) => {
        const a = byField.get(q.id)
        if (!a) return ""
        if (a.files?.length) return a.files.map((f) => getMediaUrl(f.fileRef)).join("\n")
        return a.text || ""
      }),
      (r.tagIds || []).map((id) => tagName.get(String(id))).filter(Boolean).join(", "),
      r.note || "",
    ]
  })
  downloadCsv(`${safeFileName(meta.title)}-responses.csv`, [header, ...rows])
  return responses.length
}

/**
 * The main view of a form: every response in a table, tag filters with
 * counts, inline tag toggles, bulk tagging, and a pop-up per response.
 */
const ResponsesTab = ({ form, onOpenTags, onOpenAudience }) => {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [searchInput, setSearchInput] = useState("")
  const search = useDebounced(searchInput.trim())
  const [tagFilter, setTagFilter] = useState("")
  const [withoutTagId, setWithoutTagId] = useState("")
  const [sort, setSort] = useState("newest")
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(50)
  const [selected, setSelected] = useState([])
  const [allMatching, setAllMatching] = useState(false)
  const [openId, setOpenId] = useState(null)
  const [busy, setBusy] = useState(null) // `${responseId}:${tagId}`
  const [exporting, setExporting] = useState(false)

  const params = useMemo(() => ({ search: search || undefined, tagId: tagFilter || undefined, withoutTagId: withoutTagId || undefined, sort, page, limit }), [search, tagFilter, withoutTagId, sort, page, limit])
  // A new filter starts at page 1 with nothing selected.
  const filterKey = `${search}|${tagFilter}|${withoutTagId}`
  const [seenFilterKey, setSeenFilterKey] = useState(filterKey)
  if (seenFilterKey !== filterKey) {
    setSeenFilterKey(filterKey)
    setPage(1)
    setSelected([])
    setAllMatching(false)
  }

  const listKey = queryKeys.forms.responses(form._id, params)
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: listKey,
    queryFn: () => formsApi.responses(form._id, params),
    placeholderData: keepPreviousData,
  })
  const items = data?.items || []
  const total = data?.pagination?.total || 0
  const totalPages = data?.pagination?.totalPages || 1
  const tagCounts = data?.tagCounts || form.tagCounts || {}
  const tags = form.tags || []
  const tagById = new Map(tags.map((t) => [String(t._id), t]))
  const tableFields = (form.fields || []).filter((f) => f.showInTable && f.type !== "section")

  const refreshCounts = () => {
    queryClient.invalidateQueries({ queryKey: [...queryKeys.forms.all, "responses", form._id] })
    queryClient.invalidateQueries({ queryKey: queryKeys.forms.detail(form._id) })
    queryClient.invalidateQueries({ queryKey: queryKeys.forms.list() })
  }

  const toggle = useMutation({
    mutationFn: ({ response, tag, on }) => formsApi.toggleTag(form._id, response._id, tag._id, on),
    onMutate: ({ response, tag }) => setBusy(`${response._id}:${tag._id}`),
    onSuccess: (result, { response }) => {
      const updated = result.response
      queryClient.setQueryData(listKey, (old) => (old ? { ...old, items: old.items.map((r) => (r._id === response._id ? { ...r, tagIds: updated.tagIds } : r)) } : old))
      queryClient.setQueryData(queryKeys.forms.response(form._id, response._id), { response: updated })
      refreshCounts()
    },
    onError: (err) => toast.error(err?.message || "Could not change the tag"),
    onSettled: () => setBusy(null),
  })
  const onToggleTag = (response, tag, on) => toggle.mutate({ response, tag, on })

  const bulk = useMutation({
    mutationFn: ({ tagId, on }) =>
      formsApi.bulkTag(form._id, allMatching ? { tagId, on, filter: { search: search || undefined, tagId: tagFilter || undefined, withoutTagId: withoutTagId || undefined } } : { tagId, on, responseIds: selected }),
    onSuccess: (result) => {
      toast.success(result.message || "Done")
      queryClient.invalidateQueries({ queryKey: [...queryKeys.forms.all, "response", form._id] })
      refreshCounts()
    },
    onError: (err) => toast.error(err?.message || "Bulk tagging failed"),
  })

  const index = items.findIndex((r) => r._id === openId)
  const absolute = index >= 0 ? (page - 1) * limit + index + 1 : null

  const columns = [
    { key: "number", header: "#", width: "64px", render: (r) => <span style={{ color: "var(--color-text-muted)", fontVariantNumeric: "tabular-nums" }}>#{r.number}</span> },
    {
      key: "student",
      header: "Student",
      render: (r) => (
        <div style={{ minWidth: 150 }}>
          <div style={{ fontWeight: "var(--font-weight-medium)", color: "var(--color-text-heading)" }}>{r.student?.name || "—"}</div>
          <div style={{ fontSize: "var(--font-size-xs)", color: "var(--color-text-muted)" }}>{r.student?.rollNumber}</div>
        </div>
      ),
    },
    {
      key: "hostel",
      header: "Hostel",
      render: (r) => <span style={{ whiteSpace: "nowrap" }}>{[r.student?.hostel, r.student?.room].filter(Boolean).join(" · ") || "—"}</span>,
    },
    ...tableFields.map((f) => ({ key: `a:${f.id}`, header: f.label, render: (r) => answerCell(r, f.id) })),
    {
      key: "submittedAt",
      header: "Submitted",
      render: (r) => (
        <span title={formatDateTime(r.submittedAt)} style={{ whiteSpace: "nowrap", fontSize: "var(--font-size-sm)" }}>
          {relativeTime(r.submittedAt)}
          {r.editedAt && <span style={{ color: "var(--color-text-muted)" }}> · edited</span>}
        </span>
      ),
    },
    {
      key: "tags",
      header: "Tags",
      render: (r) => <div style={{ minWidth: Math.min(360, 40 + tags.length * 100) }}><TagToggleRow tags={tags} activeIds={r.tagIds} busyTagId={busy?.startsWith(`${r._id}:`) ? busy.split(":")[1] : null} onToggle={(tag, on) => onToggleTag(r, tag, on)} /></div>,
    },
  ]

  const selectionCount = allMatching ? total : selected.length

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-3)" }}>
      {/* Tag filters with counts */}
      <div className="fm-tag-row" style={{ gap: "var(--spacing-2)" }}>
        <button type="button" className="fm-tag" data-color="blue" aria-pressed={tagFilter === "" ? "true" : "false"} onClick={() => setTagFilter("")}>
          All <span style={{ opacity: 0.75 }}>{data?.totalAll ?? form.responseCount ?? 0}</span>
        </button>
        {tags.map((tag) => (
          <TagToggle
            key={tag._id}
            tag={tag}
            on={tagFilter === String(tag._id)}
            count={tagCounts[tag._id] || 0}
            title={`Show responses tagged “${tag.name}”`}
            onToggle={(on) => setTagFilter(on ? String(tag._id) : "")}
          />
        ))}
        <button type="button" className="fm-tag" data-color="gray" aria-pressed={tagFilter === "none" ? "true" : "false"} onClick={() => setTagFilter(tagFilter === "none" ? "" : "none")}>
          No tags <span style={{ opacity: 0.75 }}>{data?.untagged ?? 0}</span>
        </button>
        <Button size="sm" variant="ghost" onClick={onOpenTags}>
          <Tags size={14} /> Manage tags
        </Button>
      </div>

      {/* Search / filters / actions */}
      <div style={{ display: "flex", gap: "var(--spacing-2)", flexWrap: "wrap", alignItems: "center" }}>
        <SearchInput value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search name, roll, email, hostel or #" style={{ flex: "1 1 240px", maxWidth: 380 }} />
        <Select
          size="sm"
          value={withoutTagId}
          aria-label="Missing a tag"
          options={[{ value: "", label: "Missing tag: any" }, ...tags.map((t) => ({ value: String(t._id), label: `Without “${t.name}”` }))]}
          onChange={(e) => setWithoutTagId(e.target.value)}
          style={{ width: 200 }}
        />
        <Select size="sm" value={sort} aria-label="Sort" options={SORTS} onChange={(e) => setSort(e.target.value)} style={{ width: 150 }} />
        <span style={{ flex: 1 }} />
        <Button size="sm" variant="ghost" onClick={onOpenAudience}>
          <UserX size={14} /> Not answered
        </Button>
        <Button
          size="sm"
          variant="secondary"
          loading={exporting}
          disabled={!form.responseCount}
          onClick={async () => {
            setExporting(true)
            try {
              const n = await exportAll(form)
              toast.success(`Exported ${n} response${n === 1 ? "" : "s"}`)
            } catch (err) {
              toast.error(err?.message || "Export failed")
            } finally {
              setExporting(false)
            }
          }}
        >
          <Download size={14} /> Export CSV
        </Button>
      </div>

      {(search || tagFilter || withoutTagId) && (
        <div className="fm-help" style={{ fontSize: "var(--font-size-xs)", display: "flex", gap: "var(--spacing-2)", alignItems: "center", flexWrap: "wrap" }}>
          Showing {total} of {data?.totalAll ?? 0}
          {tagFilter && tagFilter !== "none" && tagById.get(tagFilter) && (
            <>
              {" "}
              tagged <TagChip tag={tagById.get(tagFilter)} />
            </>
          )}
          {tagFilter === "none" && " with no tags"}
          {withoutTagId && tagById.get(withoutTagId) && (
            <>
              {" "}
              without <TagChip tag={tagById.get(withoutTagId)} />
            </>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearchInput("")
              setTagFilter("")
              setWithoutTagId("")
            }}
          >
            <X size={12} /> Clear filters
          </Button>
        </div>
      )}

      {/* Bulk bar */}
      {selectionCount > 0 && (
        <div style={{ display: "flex", gap: "var(--spacing-2)", flexWrap: "wrap", alignItems: "center", padding: "var(--spacing-2) var(--spacing-3)", borderRadius: "var(--radius-lg)", background: "var(--color-primary-bg)", color: "var(--color-primary)" }}>
          <strong style={{ fontSize: "var(--font-size-sm)" }}>{selectionCount} selected</strong>
          {!allMatching && total > selected.length && selected.length >= items.length && (
            <Button size="sm" variant="ghost" onClick={() => setAllMatching(true)}>
              Select all {total} matching
            </Button>
          )}
          <span style={{ flex: 1 }} />
          <Select
            size="sm"
            value=""
            aria-label="Add a tag to the selected responses"
            disabled={bulk.isPending}
            options={[{ value: "", label: "Add tag…" }, ...tags.map((t) => ({ value: String(t._id), label: t.name }))]}
            onChange={(e) => e.target.value && bulk.mutate({ tagId: e.target.value, on: true })}
            style={{ width: 160 }}
          />
          <Select
            size="sm"
            value=""
            aria-label="Remove a tag from the selected responses"
            disabled={bulk.isPending}
            options={[{ value: "", label: "Remove tag…" }, ...tags.map((t) => ({ value: String(t._id), label: t.name }))]}
            onChange={(e) => e.target.value && bulk.mutate({ tagId: e.target.value, on: false })}
            style={{ width: 160 }}
          />
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSelected([])
              setAllMatching(false)
            }}
          >
            Clear
          </Button>
        </div>
      )}

      {isError ? (
        <ErrorState message={error?.message} onRetry={refetch} />
      ) : (
        <div style={{ opacity: isFetching && !isLoading ? 0.7 : 1, transition: "opacity var(--transition-fast)" }}>
          <DataTable
            data={items}
            columns={columns}
            loading={isLoading}
            selectable
            selectedRows={allMatching ? items.map((r) => r._id) : selected}
            onSelectionChange={(ids) => {
              setAllMatching(false)
              setSelected(ids)
            }}
            getRowId={(r) => r._id}
            onRowClick={(r) => setOpenId(r._id)}
            emptyState={
              <div style={{ padding: "var(--spacing-10)", textAlign: "center", color: "var(--color-text-muted)", display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--spacing-2)" }}>
                <Inbox size={28} aria-hidden="true" />
                <strong style={{ color: "var(--color-text-heading)" }}>{data?.totalAll ? "No responses match" : "No responses yet"}</strong>
                <span>{data?.totalAll ? "Try another search or tag." : "Responses show up here as students submit the form."}</span>
              </div>
            }
          />
        </div>
      )}

      {total > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: "var(--spacing-3)", flexWrap: "wrap" }}>
          <span className="fm-help" style={{ fontSize: "var(--font-size-xs)" }}>
            {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
          </span>
          <Select size="sm" value={String(limit)} aria-label="Rows per page" options={PAGE_SIZES.map((n) => ({ value: n, label: `${n} / page` }))} onChange={(e) => {
            setLimit(Number(e.target.value))
            setPage(1)
          }} style={{ width: 120 }} />
          <span style={{ flex: 1 }} />
          {totalPages > 1 && <Pagination compact currentPage={page} totalPages={totalPages} paginate={setPage} />}
        </div>
      )}

      {openId && (
        <ResponseDetailModal
          form={form}
          responseId={openId}
          onClose={() => setOpenId(null)}
          position={absolute ? `${absolute} of ${total}` : null}
          onPrev={index > 0 ? () => setOpenId(items[index - 1]._id) : null}
          onNext={index >= 0 && index < items.length - 1 ? () => setOpenId(items[index + 1]._id) : null}
          busyTagId={busy?.startsWith(`${openId}:`) ? busy.split(":")[1] : null}
          onToggleTag={onToggleTag}
        />
      )}
    </div>
  )
}

export default ResponsesTab
