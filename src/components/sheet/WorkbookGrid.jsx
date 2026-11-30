import { useMemo, useRef } from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import "./WorkbookGrid.css"

const ROW_HEIGHT = 26
const ROWNUM_WIDTH = 44

/**
 * Read-only spreadsheet grid in the mess-workbook style.
 *
 * columns: [{
 *   key, label, width, align ("left"|"right"|"center"),
 *   group: { id, label, tone ("master"|"period"|"date"|"identity"|"bill"|"plain") },
 *   fill ("navy"|"blue"|"identity"|"grey"|"bill"|"funds"|"total") behind the rows,
 *   headFill (same names) behind the column's label, frozen (leading columns only),
 *   render(row, index) -> node, total(totals) -> node, title(row) -> string
 * }]
 * Consecutive columns sharing a group id get one coloured group header.
 * Rows are virtualised; the leading `frozen` columns stay put on scroll.
 */
const WorkbookGrid = ({ columns, rows, getRowId, totals = null, emptyMessage = "Nothing to show" }) => {
  const scrollRef = useRef(null)

  const layout = useMemo(() => {
    let left = ROWNUM_WIDTH
    const placed = columns.map((column) => {
      const width = column.width || 90
      const entry = { ...column, width, left: column.frozen ? left : null }
      left += width
      return entry
    })
    const lastFrozen = placed.reduce((index, column, i) => (column.frozen ? i : index), -1)
    placed.forEach((column, i) => { column.edge = i === lastFrozen })
    const width = left

    const spans = []
    placed.forEach((column) => {
      const id = column.group?.id || `__${column.key}`
      const last = spans[spans.length - 1]
      if (last && last.id === id) {
        last.width += column.width
        last.frozen = last.frozen && Boolean(column.frozen)
        last.edge = last.edge || column.edge
      } else {
        spans.push({ id, group: column.group || null, width: column.width, left: column.left, frozen: Boolean(column.frozen), edge: column.edge })
      }
    })
    return { placed, width, spans }
  }, [columns])

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
  })

  const frozenStyle = (column) => (column.left == null ? undefined : { left: column.left })
  const cellClass = (column, extra = "") =>
    `wb-cell${column.left != null ? " wb-frozen" : ""}${column.edge ? " wb-frozen-edge" : ""}${extra ? ` ${extra}` : ""}`

  if (!rows.length) {
    return (
      <div className="wb">
        <div className="wb-empty">{emptyMessage}</div>
      </div>
    )
  }

  return (
    <div className="wb">
      <div className="wb-scroll" ref={scrollRef}>
        <div className="wb-head" style={{ width: layout.width }}>
          <div className="wb-row">
            <div className="wb-cell wb-group wb-frozen" data-tone="plain" style={{ width: ROWNUM_WIDTH, left: 0 }} />
            {layout.spans.map((span) => (
              <div
                key={span.id}
                className={`wb-cell wb-group${span.frozen ? " wb-frozen" : ""}${span.frozen && span.edge ? " wb-frozen-edge" : ""}`}
                data-tone={span.group?.tone || "plain"}
                style={{ width: span.width, ...(span.frozen ? { left: span.left } : {}) }}
                title={span.group?.title || span.group?.label || ""}
              >
                {span.group?.label || ""}
              </div>
            ))}
          </div>
          <div className="wb-row">
            <div className="wb-cell wb-label wb-rownum wb-frozen" style={{ width: ROWNUM_WIDTH, left: 0 }} />
            {layout.placed.map((column) => (
              <div
                key={column.key}
                className={cellClass(column, "wb-label")}
                data-align={column.align || "left"}
                data-fill={column.headFill || undefined}
                style={{ width: column.width, ...frozenStyle(column) }}
                title={column.hint || column.label}
              >
                {column.label}
              </div>
            ))}
          </div>
        </div>

        <div className="wb-body" style={{ height: virtualizer.getTotalSize(), width: layout.width }}>
          {virtualizer.getVirtualItems().map((item) => {
            const row = rows[item.index]
            return (
              <div className="wb-row" key={getRowId(row)} style={{ top: item.start, width: layout.width }}>
                <div className="wb-cell wb-rownum wb-frozen" style={{ width: ROWNUM_WIDTH, left: 0 }}>{item.index + 1}</div>
                {layout.placed.map((column) => (
                  <div
                    key={column.key}
                    className={cellClass(column)}
                    data-align={column.align || "left"}
                    data-fill={column.fill || undefined}
                    style={{ width: column.width, ...frozenStyle(column) }}
                    title={column.title ? column.title(row) : undefined}
                  >
                    {column.render(row, item.index)}
                  </div>
                ))}
              </div>
            )
          })}
        </div>

        {totals && (
          <div className="wb-foot" style={{ width: layout.width }}>
            <div className="wb-row">
              <div className="wb-cell wb-rownum wb-frozen" style={{ width: ROWNUM_WIDTH, left: 0 }} />
              {layout.placed.map((column) => (
                <div
                  key={column.key}
                  className={cellClass(column)}
                  data-align={column.align || "left"}
                  style={{ width: column.width, ...frozenStyle(column) }}
                >
                  {column.total ? column.total(totals) : ""}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** Workbook tabs along the bottom. tabs: [{ id, label, tone }] */
export const WorkbookTabs = ({ tabs, activeId, onChange }) => (
  <div className="wb-tabs" role="tablist">
    {tabs.map((tab) => (
      <button
        key={tab.id}
        type="button"
        role="tab"
        className="wb-tab"
        data-tone={tab.tone || undefined}
        aria-selected={tab.id === activeId}
        title={tab.title || tab.label}
        onClick={() => onChange(tab.id)}
      >
        {tab.label}
      </button>
    ))}
  </div>
)

export default WorkbookGrid
