const InternAccommodationAccessPage = lazy(() => import("../pages/public/InternAccommodationAccessPage"))
const InternAccommodationApprovalPage = lazy(() => import("../pages/public/InternAccommodationApprovalPage"))
import { lazy, Suspense } from "react"
import { Routes, Route } from "react-router-dom"

// Public/Auth routes - Always loaded (not lazy).
// Import directly (not via the ../pages/auth barrel): the barrel statically
// re-exports the SSO/Forgot/Reset pages too, which would pull them into this
// chunk and defeat the lazy() splits below.
import HomePage from "../pages/auth/HomePage"
import LoginPage from "../pages/auth/LoginPage"

// Utility pages - Always loaded
import NotFoundPage from "../pages/NotFoundPage"
import LoadingPage from "../pages/LoadingPage"

// Public pages - Lazy loaded
const SSOLoginPage = lazy(() => import("../pages/auth/SSOLoginPage"))
const ForgotPasswordPage = lazy(() => import("../pages/auth/ForgotPasswordPage"))
const ResetPasswordPage = lazy(() => import("../pages/auth/ResetPasswordPage"))
const ComplaintFeedbackPage = lazy(() => import("../pages/public/ComplaintFeedbackPage"))
const ElectionSupportConfirmationPage = lazy(() => import("../pages/public/ElectionSupportConfirmationPage"))
const ElectionBallotPage = lazy(() => import("../pages/public/ElectionBallotPage"))
const AccommodationRecommendationPage = lazy(() => import("../pages/public/AccommodationRecommendationPage"))

// Role-based routes - Lazy loaded (loads all pages for a role when user visits that role's routes)
const SuperAdminRoutes = lazy(() => import("./SuperAdminRoutes"))
const StudentRoutes = lazy(() => import("./StudentRoutes"))
const MaintenanceRoutes = lazy(() => import("./MaintenanceRoutes"))
const WardenRoutes = lazy(() => import("./WardenRoutes"))
const AssociateWardenRoutes = lazy(() => import("./AssociateWardenRoutes"))
const HostelSupervisorRoutes = lazy(() => import("./HostelSupervisorRoutes"))
const SecurityRoutes = lazy(() => import("./SecurityRoutes"))
const HostelGateRoutes = lazy(() => import("./HostelGateRoutes"))
const AdminRoutes = lazy(() => import("./AdminRoutes"))
const GymkhanaRoutes = lazy(() => import("./GymkhanaRoutes"))
const AcademicsRoutes = lazy(() => import("./AcademicsRoutes"))
const CatererRoutes = lazy(() => import("./CatererRoutes"))
const DiningOfficeRoutes = lazy(() => import("./DiningOfficeRoutes"))

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/intern-accommodation/approve/:token" element={<Suspense fallback={<LoadingPage message="Loading request..." />}><InternAccommodationApprovalPage /></Suspense>} />
      <Route path="/intern-accommodation/access/:token" element={<Suspense fallback={<LoadingPage message="Loading accommodation..." />}><InternAccommodationAccessPage /></Suspense>} />
      {/* Public Routes - HomePage and LoginPage always loaded */}
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Public Routes - Lazy loaded */}
      <Route path="/sso" element={
        <Suspense fallback={<LoadingPage message="Loading..." />}>
          <SSOLoginPage />
        </Suspense>
      } />

      {/* Password Reset Routes */}
      <Route path="/forgot-password" element={
        <Suspense fallback={<LoadingPage message="Loading..." />}>
          <ForgotPasswordPage />
        </Suspense>
      } />
      <Route path="/reset-password" element={
        <Suspense fallback={<LoadingPage message="Loading..." />}>
          <ResetPasswordPage />
        </Suspense>
      } />

      {/* Public Complaint Feedback Route */}
      <Route path="/complaint-feedback/:token" element={
        <Suspense fallback={<LoadingPage message="Loading Feedback Form..." />}>
          <ComplaintFeedbackPage />
        </Suspense>
      } />

      <Route path="/election-support-confirmation/:token" element={
        <Suspense fallback={<LoadingPage message="Loading Support Confirmation..." />}>
          <ElectionSupportConfirmationPage />
        </Suspense>
      } />

      <Route path="/election-ballot/:token" element={
        <Suspense fallback={<LoadingPage message="Loading Ballot..." />}>
          <ElectionBallotPage />
        </Suspense>
      } />

      <Route path="/accommodation/recommendation/:token" element={
        <Suspense fallback={<LoadingPage message="Loading Recommendation..." />}>
          <AccommodationRecommendationPage />
        </Suspense>
      } />

      {/* Role-based routes - Lazy loaded with Suspense */}
      <Route path="/super-admin/*" element={
        <Suspense fallback={<LoadingPage message="Loading Super Admin..." />}>
          <SuperAdminRoutes />
        </Suspense>
      } />
      <Route path="/student/*" element={
        <Suspense fallback={<LoadingPage message="Loading Student Portal..." />}>
          <StudentRoutes />
        </Suspense>
      } />
      <Route path="/maintenance/*" element={
        <Suspense fallback={<LoadingPage message="Loading Maintenance Portal..." />}>
          <MaintenanceRoutes />
        </Suspense>
      } />
      <Route path="/warden/*" element={
        <Suspense fallback={<LoadingPage message="Loading Warden Portal..." />}>
          <WardenRoutes />
        </Suspense>
      } />
      <Route path="/associate-warden/*" element={
        <Suspense fallback={<LoadingPage message="Loading Associate Warden Portal..." />}>
          <AssociateWardenRoutes />
        </Suspense>
      } />
      <Route path="/hostel-supervisor/*" element={
        <Suspense fallback={<LoadingPage message="Loading Hostel Supervisor Portal..." />}>
          <HostelSupervisorRoutes />
        </Suspense>
      } />
      <Route path="/guard/*" element={
        <Suspense fallback={<LoadingPage message="Loading Security Portal..." />}>
          <SecurityRoutes />
        </Suspense>
      } />
      <Route path="/hostel-gate/*" element={
        <Suspense fallback={<LoadingPage message="Loading Hostel Gate Portal..." />}>
          <HostelGateRoutes />
        </Suspense>
      } />
      <Route path="/admin/*" element={
        <Suspense fallback={<LoadingPage message="Loading Admin Portal..." />}>
          <AdminRoutes />
        </Suspense>
      } />
      <Route path="/gymkhana/*" element={
        <Suspense fallback={<LoadingPage message="Loading Gymkhana Portal..." />}>
          <GymkhanaRoutes />
        </Suspense>
      } />
      <Route path="/academics/*" element={
        <Suspense fallback={<LoadingPage message="Loading Academics Portal..." />}>
          <AcademicsRoutes />
        </Suspense>
      } />
      <Route path="/caterer/*" element={
        <Suspense fallback={<LoadingPage message="Loading Caterer Portal..." />}>
          <CatererRoutes />
        </Suspense>
      } />
      <Route path="/dining-office/*" element={
        <Suspense fallback={<LoadingPage message="Loading Dining Office..." />}>
          <DiningOfficeRoutes />
        </Suspense>
      } />

      {/* 404 Not Found */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

export default AppRoutes
