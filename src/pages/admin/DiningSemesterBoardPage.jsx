import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate, useParams } from "react-router-dom"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { Button, Page } from "hzero"
import { ChevronLeft, ChevronRight, LayoutGrid, RefreshCw, Search, Sheet, Upload, X } from "lucide-react"
import PageHeader from "@/components/common/PageHeader"
import { adminApi } from "@/service"
import { useDebouncedValue } from "@/components/dining/caterer/rebates/rebateHelpers"
import { getErrorMessage } from "@/components/dining/diningBillingHelpers"
import ManageFundsModal from "@/components/dining/ManageFundsModal"
import { Photo } from "@/components/dining/rebate-board/RebateCard"
import { number, rangeText, toKey } from "@/components/dining/rebate-board/rebateBoardHelpers"
import SemesterPicker from "@/components/dining/semester-board/SemesterPicker"
import SemesterConsole from "@/components/dining/semester-board/SemesterConsole"
import StudentFundsCard from "@/components/dining/semester-board/StudentFundsCard"
import { FILTERS, SORTS, latestCaterer, matchesFilter, money, pickCurrentSemester, sortAccounts, todayKey, usedShare } from "@/components/dining/semester-board/semesterBoardHelpers"
import "@/components/dining/rebate-board/RebateBoard.css"
import "@/components/dining/semester-board/SemesterBoard.css"

const PAGE_SIZE = 50

/** Fill the space under the app bar exactly, so only the list and the card scroll (wide screens). */
const useFitHeight = () => {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const fit = () => {
      const node = ref.current
      if (!node) return
      if (window.innerWidth < 960) {
        node.style.height = ""
        return
      }
      const body = node.closest(".hz-page-body")
      const bottom = body ? body.getBoundingClientRect().bottom - parseFloat(getComputedStyle(body).paddingBottom || "0") : window.innerHeight - 20
      node.style.height = `${Math.max(560, Math.floor(bottom - node.getBoundingClientRect().top))}px`
    }
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [])
  return ref
}

/** Scroll `box` just enough to show `item` (no page scroll). */
const keepInView = (box, item) => {
  if (!box || !item) return
  const outer = box.getBoundingClientRect()
  const inner = item.getBoundingClientRect()
  if (inner.top < outer.top) box.scrollTop -= outer.top - inner.top
  else if (inner.bottom > outer.bottom) box.scrollTop += inner.bottom - outer.bottom
}

/**
 * Semesters (Admin + Dining Office): one semester's students, 50 a page, with
 * the semester's money on top and the picked student's funds and bills on the
 * right. Opens on the semester running today; All semesters lists them all.
 */
const DiningSemesterBoardPage = () => {
  const { billingPeriodId: semesterParam = "" } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  // Same component renders under /admin and /dining-office; keep links in-portal.
  const billingBase = useLocation().pathname.startsWith("/dining-office") ? "/dining-office/dining-billing" : "/admin/dining-billing"
  const fitRef = useFitHeight()
  const listBoxRef = useRef(null)
  const today = todayKey()

  const [filter, setFilter] = useState("all")
  const [sort, setSort] = useState("roll")
  const [period, setPeriod] = useState("")
  const [searchInput, setSearchInput] = useState("")
  const [page, setPage] = useState(1)
  const [picked, setPicked] = useState(null)
  const [status, setStatus] = useState(null)
  const [fundsFor, setFundsFor] = useState(null)
  const search = useDebouncedValue(searchInput.trim().toLowerCase(), 200)

  const semesters = useQuery({
    queryKey: ["dining-semester-options"],
    queryFn: () => adminApi.getDiningSemesterOptions(),
    staleTime: 60_000,
  })
  const semesterList = useMemo(() => semesters.data || [], [semesters.data])
  const semesterId = semesterParam || pickCurrentSemester(semesterList, today)?.id || ""

  const accounts = useQuery({
    queryKey: ["dining-billing-accounts", semesterId],
    queryFn: () => adminApi.getBillingAccounts(semesterId),
    enabled: Boolean(semesterId),
    placeholderData: keepPreviousData,
  })
  const semester = accounts.data?.billingPeriod || semesterList.find((entry) => entry.id === semesterId) || null
  const all = useMemo(() => accounts.data?.accounts || [], [accounts.data])
  const summary = accounts.data?.billingPeriod?.summary || null

  // Each dining period of the semester with what it bills, from the students' rows.
  const periods = useMemo(() => {
    const byId = new Map(
      (accounts.data?.billingPeriod?.diningPeriods || []).map((entry) => [
        entry.id,
        { id: entry.id, fromKey: toKey(entry.startDate), toKey: toKey(entry.endDate), dailyRate: entry.dailyRate, billed: 0, toDate: 0, students: 0 },
      ])
    )
    all.forEach((account) =>
      account.perPeriod.forEach((row) => {
        const entry = byId.get(row.periodId)
        if (!entry) return
        entry.billed += row.amount
        entry.toDate += row.toDate.amount
        entry.students += 1
      })
    )
    return [...byId.values()].sort((a, b) => a.fromKey.localeCompare(b.fromKey))
  }, [accounts.data, all])

  const scoped = useMemo(() => {
    const inPeriod = period ? all.filter((account) => account.perPeriod.some((row) => row.periodId === period)) : all
    if (!search) return inPeriod
    return inPeriod.filter((account) => String(account.rollNumber).toLowerCase().includes(search) || String(account.name).toLowerCase().includes(search))
  }, [all, period, search])
  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.value, scoped.filter((account) => matchesFilter(account, f.value)).length])), [scoped])
  const filtered = useMemo(() => sortAccounts(scoped.filter((account) => matchesFilter(account, filter)), sort), [scoped, filter, sort])

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const items = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const selected = items.find((account) => account.studentUserId === picked) || items[0] || null

  const reset = () => {
    setPage(1)
    setPicked(null)
  }
  const chooseSemester = (next) => {
    navigate(`${billingBase}/${next}`, { replace: true })
    setPeriod("")
    reset()
  }
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["dining-billing-accounts"] })
    queryClient.invalidateQueries({ queryKey: ["dining-fund-history"] })
    queryClient.invalidateQueries({ queryKey: ["dining-semester-options"] })
  }

  const applyFunds = async ({ fund, mode, entries }) => {
    const result = await adminApi.bulkUpdateBillingAccounts(semesterId, { fund, mode, entries })
    setStatus({ message: result?.message || "Funds updated." })
    refresh()
    return result
  }

  // Hovering a row shows it after a short pause; arrow keys move through the list.
  const hoverTimer = useRef(null)
  const hoverTo = (id) => {
    clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => setPicked(id), 120)
  }
  useEffect(() => () => clearTimeout(hoverTimer.current), [])
  const choose = (id) => {
    clearTimeout(hoverTimer.current)
    setPicked(id)
  }
  const onListKey = (event) => {
    if (!items.length || !["ArrowDown", "ArrowUp"].includes(event.key)) return
    event.preventDefault()
    const at = Math.max(0, items.indexOf(selected))
    const next = items[Math.min(items.length - 1, Math.max(0, at + (event.key === "ArrowDown" ? 1 : -1)))]
    choose(next.studentUserId)
  }
  useEffect(() => {
    const box = listBoxRef.current
    keepInView(box, box?.querySelector("[aria-selected='true']"))
  }, [selected?.studentUserId])

  const periodLabel = period ? periods.find((entry) => entry.id === period) : null
  const label = search ? `"${searchInput.trim()}"` : FILTERS.find((f) => f.value === filter)?.label
  const noSemesters = semesters.isSuccess && !semesterList.length

  return (
    <Page>
      <PageHeader title="Semesters" subtitle="Each student's funds, bills and balance for the semester.">
        <div className="rb-head">
          {semesterList.length > 0 && <SemesterPicker semesters={semesterList} value={semesterId} today={today} onChange={chooseSemester} />}
          <Button variant="ghost" size="sm" onClick={refresh} disabled={accounts.isFetching} aria-label="Refresh" title="Refresh">
            <RefreshCw size={16} className={accounts.isFetching ? "rb-spin" : undefined} />
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate(`${billingBase}/all`)}>
            <LayoutGrid size={16} /> All semesters
          </Button>
          <Button variant="secondary" size="sm" onClick={() => navigate(`${billingBase}/${semesterId}/sheet`)} disabled={!semesterId}>
            <Sheet size={16} /> Sheet view
          </Button>
          <Button variant="primary" size="sm" onClick={() => setFundsFor({ rollNumber: "" })} disabled={!semesterId}>
            <Upload size={16} /> Manage funds
          </Button>
        </div>
      </PageHeader>
      <Page.Body className="rb-page">
        {noSemesters ? (
          <div className="rb-detail sb-none">
            <p className="rb-empty">
              No semesters yet. Create one in <button type="button" onClick={() => navigate(`${billingBase}/all`)}>All semesters</button>, then link its dining periods.
            </p>
          </div>
        ) : (
          <div className="rb" ref={fitRef}>
            <aside className="rb-side">
              <div className="rb-filters">
                <div className="rb-states sb-states" role="tablist" aria-label="Balance">
                  {FILTERS.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      role="tab"
                      aria-selected={filter === f.value}
                      data-tone={f.tone}
                      onClick={() => {
                        setFilter(f.value)
                        reset()
                      }}
                    >
                      <span className="rb-states__name">
                        {f.tone && <i aria-hidden="true" />}
                        {f.label}
                      </span>
                      <small>{accounts.data ? number(counts[f.value]) : ""}</small>
                    </button>
                  ))}
                </div>
                <div className="rb-chips" role="group" aria-label="Sort">
                  {SORTS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={sort === option.value}
                      onClick={() => {
                        setSort(option.value)
                        reset()
                      }}
                    >
                      {option.label}
                    </button>
                  ))}
                  {periodLabel && (
                    <button
                      type="button"
                      className="rb-daychip"
                      onClick={() => {
                        setPeriod("")
                        reset()
                      }}
                      aria-label={`Stop showing only ${rangeText(periodLabel.fromKey, periodLabel.toKey)}`}
                    >
                      {rangeText(periodLabel.fromKey, periodLabel.toKey)} <X size={12} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <label className="rb-search">
                <Search size={16} aria-hidden="true" />
                <input
                  value={searchInput}
                  onChange={(event) => {
                    setSearchInput(event.target.value)
                    reset()
                  }}
                  onKeyDown={onListKey}
                  placeholder="Roll number or name"
                  aria-label="Find a student by roll number or name"
                />
                {searchInput && (
                  <button type="button" onClick={() => setSearchInput("")} aria-label="Clear search">
                    <X size={15} />
                  </button>
                )}
              </label>
              <p className="rb-showing">
                {label}
                <span>{number(total)}</span>
              </p>

              <div className="rb-list" ref={listBoxRef} data-stale={accounts.isPlaceholderData || undefined}>
                {accounts.isError ? (
                  <p className="rb-empty">{getErrorMessage(accounts.error, "Couldn't load the students.")}</p>
                ) : accounts.isLoading || !semesterId ? (
                  <p className="rb-empty">Loading…</p>
                ) : items.length ? (
                  <ul role="listbox" aria-label={label} tabIndex={0} onKeyDown={onListKey}>
                    {items.map((account) => {
                      const dues = account.balance < 0
                      const tone = dues ? "bad" : account.funds > 0 ? "ok" : "warn"
                      const caterer = latestCaterer(account, today)
                      return (
                        <li
                          key={account.studentUserId}
                          className="rb-row sb-row"
                          role="option"
                          aria-selected={account.studentUserId === selected?.studentUserId}
                          data-tone={tone}
                          onMouseEnter={() => hoverTo(account.studentUserId)}
                          onMouseLeave={() => clearTimeout(hoverTimer.current)}
                          onClick={() => choose(account.studentUserId)}
                        >
                          <Photo name={account.name} image={account.profileImage} />
                          <span className="rb-row__who">
                            <strong title={account.name || undefined}>{account.name || account.rollNumber}</strong>
                            <span>
                              {account.rollNumber}
                              {caterer ? ` · ${caterer}` : " · not in the mess"}
                            </span>
                          </span>
                          <span className="rb-row__days" data-tone={tone}>
                            <b className={dues ? "sb-neg" : undefined}>{money(account.balance)}</b>
                            <small>{dues ? "In dues" : account.funds > 0 ? "Cleared" : "No funds"}</small>
                          </span>
                          <span className="rb-row__track">
                            <span className="sb-used" data-tone={tone} title={`${money(account.totalCharged)} charged of ${money(account.funds)}`}>
                              <i style={{ width: `${Math.min(100, usedShare(account))}%` }} />
                            </span>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="rb-empty">
                    {search
                      ? `No student in this semester matches "${searchInput.trim()}".`
                      : filter === "all"
                        ? "No students in this semester yet: allocate students in its dining periods, or add their funds."
                        : `No students ${FILTERS.find((f) => f.value === filter)?.label.toLowerCase()}.`}
                  </p>
                )}
              </div>

              <div className="rb-pager">
                <span>{total ? `${(page - 1) * PAGE_SIZE + 1}–${Math.min(total, page * PAGE_SIZE)} of ${number(total)}` : ""}</span>
                <button
                  type="button"
                  onClick={() => {
                    setPage(page - 1)
                    setPicked(null)
                  }}
                  disabled={page <= 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPage(page + 1)
                    setPicked(null)
                  }}
                  disabled={page >= totalPages}
                  aria-label="Next page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </aside>

            <section className="rb-main">
              <SemesterConsole
                semester={semester}
                summary={summary}
                periods={periods}
                today={today}
                period={period}
                onPeriod={(next) => {
                  setPeriod(next)
                  reset()
                }}
                status={status}
                onDismissStatus={() => setStatus(null)}
              />
              <div className="rb-detail" aria-live="polite">
                {selected ? (
                  <StudentFundsCard
                    key={selected.studentUserId}
                    account={selected}
                    semesterId={semesterId}
                    today={today}
                    onChangeFunds={(account) => setFundsFor({ rollNumber: account.rollNumber })}
                    onSheet={() => navigate(`${billingBase}/${semesterId}/sheet`)}
                  />
                ) : (
                  <p className="rb-empty rb-empty--detail">{accounts.isLoading ? "" : "Pick a student to see their funds here."}</p>
                )}
              </div>
            </section>
          </div>
        )}
      </Page.Body>

      {fundsFor && <ManageFundsModal isOpen initialRoll={fundsFor.rollNumber} onClose={() => setFundsFor(null)} onSubmit={applyFunds} />}
    </Page>
  )
}

export default DiningSemesterBoardPage
