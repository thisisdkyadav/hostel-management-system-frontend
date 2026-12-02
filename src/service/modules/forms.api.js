import apiClient from "../core/apiClient"

/** Unwrap the backend's { success, message, data } envelope down to `data`. */
const unwrap = (response) =>
  response && typeof response === "object" && typeof response.success === "boolean" && Object.prototype.hasOwnProperty.call(response, "data")
    ? response.data
    : response

/** Keep the success message next to the data (for toasts after bulk actions). */
const withMessage = (response) => ({ ...(unwrap(response) || {}), message: response?.message || "" })

const BASE = "/student-affairs/forms"

export const formsApi = {
  // ---- Admin: forms ----
  list: () => apiClient.get(BASE).then(unwrap),
  create: (data) => apiClient.post(BASE, data).then(unwrap),
  audienceOptions: () => apiClient.get(`${BASE}/audience-options`).then(unwrap),
  get: (id) => apiClient.get(`${BASE}/${id}`).then(unwrap),
  update: (id, data) => apiClient.patch(`${BASE}/${id}`, data).then(unwrap),
  remove: (id) => apiClient.delete(`${BASE}/${id}`).then(unwrap),
  duplicate: (id) => apiClient.post(`${BASE}/${id}/duplicate`).then(unwrap),
  summary: (id) => apiClient.get(`${BASE}/${id}/summary`).then(unwrap),
  audience: (id) => apiClient.get(`${BASE}/${id}/audience`).then(unwrap),
  exportResponses: (id) => apiClient.get(`${BASE}/${id}/export`).then(unwrap),

  // ---- Admin: tags ----
  addTag: (id, data) => apiClient.post(`${BASE}/${id}/tags`, data).then(unwrap),
  updateTag: (id, tagId, data) => apiClient.patch(`${BASE}/${id}/tags/${tagId}`, data).then(unwrap),
  removeTag: (id, tagId) => apiClient.delete(`${BASE}/${id}/tags/${tagId}`).then(unwrap),

  // ---- Admin: responses ----
  responses: (id, params = {}) => apiClient.get(`${BASE}/${id}/responses`, { params }).then(unwrap),
  response: (id, responseId) => apiClient.get(`${BASE}/${id}/responses/${responseId}`).then(unwrap),
  toggleTag: (id, responseId, tagId, on) => apiClient.patch(`${BASE}/${id}/responses/${responseId}/tags`, { tagId, on }).then(unwrap),
  bulkTag: (id, data) => apiClient.post(`${BASE}/${id}/responses/bulk-tags`, data).then(withMessage),
  setNote: (id, responseId, note) => apiClient.patch(`${BASE}/${id}/responses/${responseId}/note`, { note }).then(unwrap),
  removeResponse: (id, responseId) => apiClient.delete(`${BASE}/${id}/responses/${responseId}`).then(unwrap),

  // ---- Student ----
  myForms: () => apiClient.get(`${BASE}/my`).then(unwrap),
  myForm: (id) => apiClient.get(`${BASE}/my/${id}`).then(unwrap),
  uploadFile: (id, fieldId, formData) => apiClient.upload(`${BASE}/my/${id}/files?fieldId=${encodeURIComponent(fieldId)}`, formData).then(unwrap),
  submit: (id, answers) => apiClient.post(`${BASE}/my/${id}/responses`, { answers }).then(unwrap),
  edit: (id, responseId, answers) => apiClient.patch(`${BASE}/my/${id}/responses/${responseId}`, { answers }).then(unwrap),
}

export default formsApi
