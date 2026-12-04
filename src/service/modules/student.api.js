/**
 * Student API Module
 * Handles all student-related API calls
 */

import apiClient from "../core/apiClient"

const unwrapStandardResponse = (response) => {
  if (
    response &&
    typeof response === "object" &&
    typeof response.success === "boolean" &&
    Object.prototype.hasOwnProperty.call(response, "data")
  ) {
    return response.data
  }

  return response
}

const unwrapStudentsListResponse = (response) => {
  const data = unwrapStandardResponse(response)
  return {
    data: data?.students || [],
    pagination: data?.pagination || { total: 0, page: 1, limit: 10, pages: 0 },
    meta: data?.meta || {},
  }
}

const unwrapStudentsByIdsResponse = (response) => {
  const data = unwrapStandardResponse(response)
  return {
    data: data?.students || [],
    errors: data?.errors || [],
  }
}

const unwrapStudentsExportResponse = (response) => {
  const data = unwrapStandardResponse(response)
  return {
    data: data?.students || [],
    errors: data?.errors || [],
    totalMatched: data?.totalMatched || 0,
  }
}

const unwrapStudentDetailsResponse = (response) => {
  const data = unwrapStandardResponse(response)
  return {
    data: data?.student || data || null,
  }
}

const unwrapAllocationLookupResponse = (response) => {
  const data = unwrapStandardResponse(response)
  return data?.student || null
}

const unwrapListFromKey = (key) => (response) => {
  const data = unwrapStandardResponse(response)
  return Array.isArray(data?.[key]) ? data[key] : []
}

export const studentApi = {
  uploadProfilePhoto: (file, override = false) => {
    const formData = new FormData()
    formData.append("override", String(override))
    formData.append("image", file, file.name)
    return apiClient
      .upload("/students/profiles-admin/profiles/profile-picture", formData, { signal: AbortSignal.timeout(120000) })
      .then(unwrapStandardResponse)
  },

  /**
   * Import students in bulk
   * @param {Array} students - Array of student data
   */
  importStudents: (students, options = {}) => {
    const headers = options.importJobId
      ? { "x-import-job-id": options.importJobId }
      : undefined

    return apiClient
      .post("/students/profiles-admin/profiles", students, { headers })
      .then(unwrapStandardResponse)
  },

  /**
   * Get students list with filters
   * @param {Object} filters - Query filters (page, limit, search, etc.)
   */
  getStudents: (filters = {}) => {
    return apiClient.get("/students/profiles-admin/profiles", { params: filters }).then(unwrapStudentsListResponse)
  },

  /**
   * Get detailed student information
   * @param {string} userId - User ID
   */
  getStudentDetails: (userId) => {
    return apiClient.get(`/students/profiles-admin/profile/details/${userId}`).then(unwrapStudentDetailsResponse)
  },

  /**
   * Get student allocation lookup details by roll number
   * @param {string} rollNumber - Student roll number
   */
  getAllocationStudentByRollNumber: (rollNumber) => {
    return apiClient.get(`/students/profiles-admin/room-allocations/student/${encodeURIComponent(rollNumber)}`).then(unwrapAllocationLookupResponse)
  },

  /**
   * Get current student profile
   */
  getStudent: () => {
    return apiClient.get("/students/profiles-self/profile").then(unwrapStandardResponse)
  },

  /**
   * Update student profile
   * @param {string} userId - User ID
   * @param {Object} studentData - Updated student data
   */
  updateStudent: (userId, studentData) => {
    return apiClient.put(`/students/profiles-admin/profile/${userId}`, studentData).then(unwrapStandardResponse)
  },

  /**
   * Update multiple students
   * @param {Array} students - Array of student data to update
   */
  updateStudents: (students, options = {}) => {
    const headers = options.updateJobId
      ? { "x-update-job-id": options.updateJobId }
      : undefined

    return apiClient
      .put("/students/profiles-admin/profiles", students, { headers })
      .then(unwrapStandardResponse)
  },

  /**
   * Get students by their IDs
   * @param {Array} userIds - Array of user IDs
   */
  getStudentsByIds: (userIds) => {
    return apiClient.post("/students/profiles-admin/profiles/ids", { userIds }).then(unwrapStudentsByIdsResponse)
  },

  /**
   * Get full student details for export by filters or roll numbers
   * @param {Object} payload - { mode: "filters"|"rollNumbers", filters?, rollNumbers? }
   */
  exportStudents: (payload) => {
    return apiClient.post("/students/profiles-admin/profiles/export", payload).then(unwrapStudentsExportResponse)
  },

  /**
   * Get student dashboard data
   */
  getStudentDashboard: () => {
    return apiClient.get("/students/profiles-self/dashboard").then(unwrapStandardResponse)
  },

  /**
   * Get student complaints
   * @param {string} userId - User ID
   * @param {Object} queries - Query parameters
   */
  getStudentComplaints: (userId, queries = {}) => {
    const queryString = new URLSearchParams(queries).toString()
    return apiClient.get(`/complaint/student/complaints/${userId}`, { queryString })
  },

  /**
   * Get student ID
   * @param {string} userId - User ID
   */
  getStudentId: (userId) => {
    return apiClient
      .get(`/students/profiles-admin/id/${userId}`)
      .then(unwrapStandardResponse)
      .then((data) => data?.studentId || null)
  },

  /**
   * Get department list
   */
  getDepartmentList: () => {
    return apiClient.get("/students/profiles-admin/departments/list").then(unwrapListFromKey("departments"))
  },

  /**
   * Get degrees list
   */
  getDegreesList: () => {
    return apiClient.get("/students/profiles-admin/degrees/list").then(unwrapListFromKey("degrees"))
  },

  /**
   * Get the configured degrees, departments and student groups the bulk student
   * tools validate against. Readable by every role that manages students, unlike
   * /config/:key which is Settings-scoped and Admin-only.
   */
  getTaxonomyOptions: () => {
    return apiClient.get("/students/profiles-admin/taxonomy/options").then(unwrapStandardResponse)
  },

  /**
   * Get batch list
   */
  getBatchList: (filters = {}) => {
    return apiClient.get("/students/profiles-admin/batches/list", { params: filters }).then(unwrapListFromKey("batches"))
  },

  /**
   * Bulk assign students to a configured batch
   */
  bulkUpdateBatchAssignment: (payload) => {
    return apiClient
      .put("/students/profiles-admin/profiles/batch", payload)
      .then(unwrapStandardResponse)
  },

  /**
   * Bulk update student group membership
   */
  bulkUpdateStudentGroups: (payload) => {
    return apiClient
      .put("/students/profiles-admin/profiles/groups", payload)
      .then(unwrapStandardResponse)
  },

  /**
   * Check which uploaded roll numbers are missing from the system
   */
  checkMissingRollNumbers: (rollNumbers = [], options = {}) => {
    return apiClient
      .post("/students/profiles-admin/profiles/check-roll-numbers", { rollNumbers, ...options })
      .then(unwrapStandardResponse)
  },

  /**
   * Compare an uploaded student CSV against stored roll-number and email records
   */
  checkStudentDataConsistency: (students = []) => {
    return apiClient
      .post("/students/profiles-admin/profiles/check-consistency", { students })
      .then(unwrapStandardResponse)
  },

  /**
   * Get current student dining allocation portal state
   */
  getDiningPortalState: () => {
    return apiClient.get("/students/dining/portal").then(unwrapStandardResponse)
  },

  /**
   * Select dining caterer for the active allocation period. `periodId` is the
   * period the student was shown; the server refuses if it is no longer open.
   */
  selectDiningCaterer: (catererId, periodId, tagAnswers = []) => {
    return apiClient.post("/students/dining/select", { catererId, periodId, tagAnswers }).then(unwrapStandardResponse)
  },

  /**
   * Dining tag questions the student can answer now: tags of periods they are allocated in
   * (editable until the period starts) and open standalone tag forms.
   */
  getDiningTags: () => {
    return apiClient.get("/students/dining/tags").then(unwrapStandardResponse)
  },

  /** Answer one dining tag question (`value` true | false). */
  setDiningTagAnswer: (tagId, value) => {
    return apiClient.put(`/students/dining/tags/${tagId}`, { value }).then(unwrapStandardResponse)
  },

  /**
   * Get student dining rebate requests
   */
  getDiningRebates: () => {
    return apiClient.get("/students/dining/rebates").then(unwrapStandardResponse)
  },

  /**
   * Validate a rebate date range without saving: short / long-term type, how its
   * days fall over existing dining periods (placements), and whether a filled
   * long-term form is required.
   */
  previewDiningRebate: ({ startDate, endDate }) => {
    return apiClient.post("/students/dining/rebates/preview", { startDate, endDate }).then(unwrapStandardResponse)
  },

  /**
   * Request a dining rebate
   * @param {{ startDate: string, endDate: string, reason?: string, form?: { ref: string, name: string }, acknowledgeRegistration?: boolean }} payload
   */
  requestDiningRebate: (payload) => {
    return apiClient.post("/students/dining/rebates", payload).then(unwrapStandardResponse)
  },

  /**
   * Get the student's dining billing overview (per billing period:
   * allocated, charged, balance, clearance + per-dining-period breakdown)
   */
  getDiningBilling: () => {
    return apiClient.get("/students/dining/billing").then(unwrapStandardResponse)
  },

  /**
   * Get the student's own meals: today meal by meal, and the last two weeks
   */
  /** Pay and Eat: offers (periods, open days, caterers, rate) and the student's requests. */
  getPayEat: () => {
    return apiClient.get("/students/dining/pay-eat").then(unwrapStandardResponse)
  },

  /** The payment QR of a period that offers the student Pay and Eat (Blob). */
  getPayEatQr: async (periodId) => {
    return (await apiClient.download(`/students/dining/pay-eat/periods/${periodId}/qr`)).blob()
  },

  /** Upload the payment screenshot / PDF; returns { fileRef, contentType, fileName }. */
  uploadPayEatProof: (file) => {
    const form = new FormData()
    form.append("file", file)
    return apiClient.upload("/students/dining/pay-eat/proof", form).then(unwrapStandardResponse)
  },

  submitPayEat: (payload) => {
    return apiClient.post("/students/dining/pay-eat", payload).then(unwrapStandardResponse)
  },

  cancelPayEat: (requestId) => {
    return apiClient.delete(`/students/dining/pay-eat/${requestId}`).then(unwrapStandardResponse)
  },

  getPayEatProof: async (requestId) => {
    return (await apiClient.download(`/students/dining/pay-eat/${requestId}/proof`)).blob()
  },

  getDiningMeals: () => {
    return apiClient.get("/students/dining/meals").then(unwrapStandardResponse)
  },

  /**
   * The dining menu for `{ from, to }` (YYYY-MM-DD, at most 62 days) from the student's own caterer
   * in each date's period. Returns `{ today, days }`.
   */
  getDiningMenu: (params = {}) => {
    return apiClient.get("/students/dining/menu", { params }).then(unwrapStandardResponse)
  },

  /** Face-scanner photo: → { current, history, rules: { formats, maxSizeMb, minSidePx } } */
  getDiningBioPhoto: () => {
    return apiClient.get("/students/dining/bio-photo").then(unwrapStandardResponse)
  },

  /** Ask to change the face-scanner photo: `{ photoRef, note }` → { request } */
  requestDiningBioPhoto: (payload) => {
    return apiClient.post("/students/dining/bio-photo", payload).then(unwrapStandardResponse)
  },

  /** Withdraw a pending face-scanner photo request → { request } */
  cancelDiningBioPhoto: (requestId) => {
    return apiClient.delete(`/students/dining/bio-photo/${requestId}`).then(unwrapStandardResponse)
  },
}

export default studentApi
