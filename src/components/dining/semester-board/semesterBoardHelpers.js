/** Shared by the semester board page, its picker, console and student card. Day keys are "YYYY-MM-DD". */
import { daysBetween, toKey } from "@/components/dining/rebate-board/rebateBoardHelpers"

/** Today's key in the viewer's own calendar (India for the office). */
export const todayKey = () => new Date().toLocaleDateString("en-CA")

/** A semester's place in time relative to `today`: current, upcoming or past. */
export const phaseOf = (semester, today) => {
  const start = toKey(semester?.startDate)
  const end = toKey(semester?.endDate)
  if (!start || !end) return "past"
  if (today < start) return "upcoming"
  if (today > end) return "past"
  return "current"
}

/**
 * The semester the board opens on: the one running today; else the next to
 * start; else the one that ended last. Archived semesters only if nothing else.
 */
export const pickCurrentSemester = (semesters = [], today = todayKey()) => {
  const live = semesters.filter((semester) => !semester.isArchived)
  const pool = live.length ? live : semesters
  const withPhase = pool.map((semester) => ({ semester, phase: phaseOf(semester, today), start: toKey(semester.startDate), end: toKey(semester.endDate) }))
  const running = withPhase.find((entry) => entry.phase === "current")
  if (running) return running.semester
  const upcoming = withPhase.filter((entry) => entry.phase === "upcoming").sort((a, b) => a.start.localeCompare(b.start))[0]
  if (upcoming) return upcoming.semester
  const past = withPhase.sort((a, b) => b.end.localeCompare(a.end))[0]
  return past?.semester || null
}

/** "₹5.78 Cr", "₹14.4 L", "₹12,500": Indian short form for the console tiles. */
export const compactMoney = (value) => {
  const amount = Number(value || 0)
  const sign = amount < 0 ? "−" : ""
  const abs = Math.abs(amount)
  const trim = (n) => n.toLocaleString("en-IN", { maximumFractionDigits: n >= 100 ? 0 : n >= 10 ? 1 : 2 })
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7)} Cr`
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5)} L`
  return `${sign}₹${abs.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`
}

/** "₹12,500" / "−₹1,250" with a real minus sign. */
export const money = (value) => {
  const amount = Number(value || 0)
  const abs = Math.abs(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })
  return `${amount < 0 ? "−" : ""}₹${abs}`
}

/** Where today is in the semester: "Day 131 of 137 · 6 days to go". */
export const semesterLine = (semester, today) => {
  const start = toKey(semester?.startDate)
  const end = toKey(semester?.endDate)
  if (!start || !end) return "No dates set"
  const total = daysBetween(start, end) + 1
  const phase = phaseOf(semester, today)
  if (phase === "current") {
    const left = daysBetween(today, end)
    return `Day ${daysBetween(start, today) + 1} of ${total} · ${left === 0 ? "last day today" : `${left} day${left === 1 ? "" : "s"} to go`}`
  }
  if (phase === "upcoming") return `Starts in ${daysBetween(today, start)} days · ${total} days`
  return `Ended · ${total} days`
}

/** The student list's status tabs. */
export const FILTERS = [
  { value: "all", label: "All" },
  { value: "dues", label: "In dues", tone: "bad" },
  { value: "cleared", label: "Cleared", tone: "ok" },
  { value: "nofunds", label: "No funds", tone: "warn" },
]

export const matchesFilter = (account, filter) => {
  if (filter === "dues") return account.clearance === "dues"
  if (filter === "cleared") return account.clearance !== "dues"
  if (filter === "nofunds") return !(Number(account.funds) > 0)
  return true
}

export const SORTS = [
  { value: "roll", label: "Roll number" },
  { value: "balance", label: "Lowest balance" },
  { value: "charged", label: "Most charged" },
]

export const sortAccounts = (accounts, sort) => {
  if (sort === "balance") return accounts.slice().sort((a, b) => a.balance - b.balance)
  if (sort === "charged") return accounts.slice().sort((a, b) => b.totalCharged - a.totalCharged)
  return accounts
}

/** The caterer a student eats with in the latest dining period they're in (so far). */
export const latestCaterer = (account, today) => {
  const periods = account?.perPeriod || []
  const started = periods.filter((row) => toKey(row.startDate) <= today)
  const row = (started.length ? started : periods)[started.length ? started.length - 1 : 0]
  if (!row?.byCaterer?.length) return ""
  return row.byCaterer[row.byCaterer.length - 1].catererName
}

/** How much of the student's funds the semester has used so far (0–100+). */
export const usedShare = (account) => {
  const funds = Number(account?.funds || 0)
  if (funds <= 0) return account?.totalCharged > 0 ? 100 : 0
  return (Number(account.totalCharged || 0) / funds) * 100
}
