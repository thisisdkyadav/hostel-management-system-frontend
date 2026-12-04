import { studentApi } from "@/service"
import { queryKeys } from "@/lib/query"

export const PAY_EAT_STATUS = {
  submitted: { label: "Waiting for the Accountant", tone: "warning" },
  verified: { label: "Paid · you can eat", tone: "success" },
  rejected: { label: "Not accepted", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
}

export const payEatQuery = () => ({
  queryKey: queryKeys.dining.payEat(),
  queryFn: () => studentApi.getPayEat(),
  retry: false,
})
