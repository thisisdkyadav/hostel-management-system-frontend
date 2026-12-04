/**
 * Pay and Eat (admin side): Admin and the Dining Office set it up per dining
 * period; only Admin + Accountant verifies or rejects payments.
 */
import apiClient from "../core/apiClient"

const path = "/dining-pay-eat"
const unwrap = (response) => (response && typeof response === "object" && "data" in response && typeof response.success === "boolean" ? response.data : response)

export const diningPayEatApi = {
  periods: () => apiClient.get(`${path}/periods`).then(unwrap),
  saveSettings: (periodId, body) => apiClient.put(`${path}/periods/${periodId}/settings`, body).then(unwrap),
  uploadQr: (file) => {
    const form = new FormData()
    form.append("file", file)
    return apiClient.upload(`${path}/qr`, form).then(unwrap)
  },
  qrBlob: async (periodId) => (await apiClient.download(`${path}/periods/${periodId}/qr`)).blob(),
  requests: (periodId, status = "") => apiClient.get(`${path}/periods/${periodId}/requests`, { params: status ? { status } : {} }).then(unwrap),
  proofBlob: async (requestId) => (await apiClient.download(`${path}/requests/${requestId}/proof`)).blob(),
  verify: (requestId, body) => apiClient.post(`${path}/requests/${requestId}/verify`, body).then(unwrap),
  reject: (requestId, body) => apiClient.post(`${path}/requests/${requestId}/reject`, body).then(unwrap),
}

export default diningPayEatApi
