import { useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Button, DataTable, ErrorState, LoadingState, Modal, SearchInput } from "hzero"
import { Download } from "lucide-react"
import { queryKeys } from "@/lib/query"
import { formsApi } from "@/service"
import { downloadCsv, safeFileName } from "./formsShared"

const Figure = ({ label, value, tone }) => (
  <div style={{ flex: "1 1 120px", padding: "var(--spacing-3) var(--spacing-4)", borderRadius: "var(--radius-lg)", background: "var(--color-bg-secondary)" }}>
    <div className="fm-kv-k">{label}</div>
    <div style={{ fontSize: "var(--font-size-xl)", fontWeight: "var(--font-weight-bold)", color: tone || "var(--color-text-heading)", fontVariantNumeric: "tabular-nums" }}>{value}</div>
  </div>
)

/** Who the form is for, how many answered, and the list of who hasn't. */
const AudienceModal = ({ form, onClose }) => {
  const [search, setSearch] = useState("")
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: queryKeys.forms.audience(form._id), queryFn: () => formsApi.audience(form._id) })

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    const list = data?.pending || []
    if (!term) return list
    return list.filter((s) => [s.name, s.rollNumber, s.email, s.hostel, s.department].some((v) => String(v || "").toLowerCase().includes(term)))
  }, [data, search])

  const exportCsv = () =>
    downloadCsv(`${safeFileName(form.title)}-not-answered.csv`, [
      ["Name", "Roll number", "Email", "Hostel", "Room", "Degree", "Department", "Batch", "Gender"],
      ...(data?.pending || []).map((s) => [s.name, s.rollNumber, s.email, s.hostel, s.room, s.degree, s.department, s.batch, s.gender]),
    ])

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="xl"
      title="Who hasn't answered"
      description={data ? (data.restricted ? "Active students matching this form's audience." : "Every active student (the form isn't limited to an audience).") : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button variant="secondary" disabled={!data?.pendingCount} onClick={exportCsv}>
            <Download size={16} /> Export list
          </Button>
        </>
      }
    >
      {isLoading ? (
        <LoadingState message="Checking the audience…" />
      ) : isError ? (
        <ErrorState message={error?.message} onRetry={refetch} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--spacing-4)" }}>
          <div style={{ display: "flex", gap: "var(--spacing-3)", flexWrap: "wrap" }}>
            <Figure label="Eligible students" value={data.eligible.toLocaleString()} />
            <Figure label="Answered" value={data.answered.toLocaleString()} tone="var(--color-success-text)" />
            <Figure label="Not answered" value={data.pendingCount.toLocaleString()} tone={data.pendingCount ? "var(--color-warning-text)" : undefined} />
            <Figure label="Done" value={`${data.eligible ? Math.round((data.answered / data.eligible) * 100) : 0}%`} />
          </div>
          <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, roll, hostel…" />
          <DataTable
            data={rows}
            getRowId={(row) => row.rollNumber || row.email}
            sortable
            pagination
            pageSize={25}
            emptyTitle={data.pendingCount ? "No match" : "Everyone has answered"}
            emptyMessage={data.pendingCount ? "Try another search." : "Every eligible student has responded."}
            columns={[
              { key: "name", header: "Name", sortable: true },
              { key: "rollNumber", header: "Roll", sortable: true },
              { key: "hostel", header: "Hostel", sortable: true, render: (row) => [row.hostel, row.room].filter(Boolean).join(" · ") || "—" },
              { key: "department", header: "Department", sortable: true },
              { key: "batch", header: "Batch", sortable: true },
            ]}
          />
        </div>
      )}
    </Modal>
  )
}

export default AudienceModal
