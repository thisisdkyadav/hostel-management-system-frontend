/**
 * Shared helpers for the dining billing surfaces (admin billing pages + student
 * billing section). Framework-agnostic (no JSX). Reuses the date/id helpers from
 * diningPeriodHelpers so formatting stays consistent across dining.
 */

import { formatDate, formatDateRange, getIdValue, getErrorMessage } from "./diningPeriodHelpers"

export { formatDate, formatDateRange, getIdValue, getErrorMessage }

/** Formats a number as an INR amount, e.g. 4500 -> "₹4,500". Negative kept. */
export const formatCurrency = (value) => {
  const amount = Number(value || 0)
  const sign = amount < 0 ? "-" : ""
  const abs = Math.abs(amount)
  // Indian grouping (1,00,000) with up to 2 decimals, trailing zeros trimmed.
  const formatted = abs.toLocaleString("en-IN", { maximumFractionDigits: 2 })
  return `${sign}₹${formatted}`
}

/** Derived date range label for a mess fee period (from its contained periods). */
export const billingDateRange = (billingPeriod = {}) => {
  if (!billingPeriod.startDate || !billingPeriod.endDate) return "No dates set"
  return formatDateRange(billingPeriod.startDate, billingPeriod.endDate)
}

export const CLEARANCE_LABELS = {
  cleared: "Cleared",
  dues: "Dues",
}

export const formatClearance = (clearance = "") => CLEARANCE_LABELS[clearance] || "—"

/** Maps a billing clearance state to a czero StatusBadge tone. */
export const clearanceTone = (clearance = "") => {
  if (clearance === "cleared") return "success"
  if (clearance === "dues") return "danger"
  return "primary"
}

/** Tone for a balance number (>=0 success, <0 danger). */
export const balanceTone = (balance = 0) => (Number(balance) < 0 ? "danger" : "success")

export const FUND_MODES = [
  { id: "add", label: "Add", hint: "Adds the amount to each student's fund (a new payment)" },
  { id: "deduct", label: "Deduct", hint: "Takes the amount off each student's fund (a correction or refund)" },
  { id: "set", label: "Set", hint: "Replaces each student's fund with the amount" },
]

/** The two places a student's semester money comes from. */
export const FUND_SOURCES = [
  { id: "institute", label: "Institute", hint: "The semester fee the student paid to the institute." },
  { id: "hcu", label: "HCU", hint: "A payment to the Hostel Coordination Unit. Add the payment reference (UTR) and date." },
]

export const fundLabel = (fund) => FUND_SOURCES.find((item) => item.id === fund)?.label || "Institute"
