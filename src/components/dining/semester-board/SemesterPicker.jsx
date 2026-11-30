import { useEffect, useRef, useState } from "react"
import { ChevronDown, GraduationCap } from "lucide-react"
import { rangeText, toKey } from "@/components/dining/rebate-board/rebateBoardHelpers"
import { phaseOf } from "./semesterBoardHelpers"

const PHASES = {
  current: { label: "Running", tone: "ok" },
  upcoming: { label: "Upcoming", tone: "info" },
  past: { label: "Ended", tone: "none" },
}
const GROUPS = [
  ["current", "Running now"],
  ["upcoming", "Upcoming"],
  ["past", "Earlier"],
]

const datesOf = (semester) => rangeText(toKey(semester.startDate), toKey(semester.endDate)) || "No dates"

/** The semester the board shows, in the page header (same look as the rebate board's period picker). */
const SemesterPicker = ({ semesters = [], value, today, onChange }) => {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const selected = semesters.find((semester) => semester.id === value)
  const phase = selected ? PHASES[phaseOf(selected, today)] : null

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => {
      if (event.type === "keydown" ? event.key === "Escape" : !ref.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener("mousedown", close)
    document.addEventListener("keydown", close)
    return () => {
      document.removeEventListener("mousedown", close)
      document.removeEventListener("keydown", close)
    }
  }, [open])

  const pick = (next) => {
    setOpen(false)
    if (next !== value) onChange(next)
  }

  const shown = semesters.filter((semester) => !semester.isArchived || semester.id === value)

  return (
    <div className="rb-picker" ref={ref}>
      <button type="button" className="rb-picker__button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((on) => !on)}>
        <GraduationCap size={17} aria-hidden="true" />
        <span className="rb-picker__text">
          <small>Semester</small>
          <b>{selected ? selected.name : "…"}</b>
        </span>
        {phase && (
          <span className="rb-phase" data-tone={phase.tone} data-live={phase.label === "Running" || undefined}>
            {phase.label}
          </span>
        )}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <ul className="rb-picker__menu" role="listbox" aria-label="Semester">
          {GROUPS.map(([key, label]) => {
            const group = shown.filter((semester) => phaseOf(semester, today) === key)
            if (!group.length) return null
            return (
              <li key={key}>
                <div className="rb-picker__group">{label}</div>
                {group.map((semester) => (
                  <button key={semester.id} type="button" role="option" aria-selected={semester.id === value} onClick={() => pick(semester.id)}>
                    {semester.name}
                    {semester.isArchived ? " (archived)" : ""}
                    <small>{datesOf(semester)}</small>
                  </button>
                ))}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default SemesterPicker
