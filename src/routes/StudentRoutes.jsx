const InternAccommodationPage = lazy(() => import("../pages/common/InternAccommodationPage"))
import { lazy, Suspense } from "react"
import { Routes, Route } from "react-router-dom"
import StudentLayout from "../layouts/StudentLayout.jsx"

// Student-specific pages
const StudentDashboard = lazy(() => import("../pages/student/DashboardPage"))
const IDCardPage = lazy(() => import("../pages/student/IDCardPage"))
const UndertakingsPage = lazy(() => import("../pages/student/UndertakingsPage"))
const SecurityPage = lazy(() => import("../pages/student/SecurityPage"))
const DiningPage = lazy(() => import("../pages/student/DiningPage"))
const StudentFormsPage = lazy(() => import("../pages/student/FormsPage"))
const FormFillPage = lazy(() => import("../pages/student/FormFillPage"))

// Common pages
const AccommodationPage = lazy(() => import("../pages/student/AccommodationPage"))
const ComplaintsPage = lazy(() => import("../pages/common/ComplaintsPage"))
const ProfilePage = lazy(() => import("../pages/common/ProfilePage"))
const LostAndFoundPage = lazy(() => import("../pages/common/LostAndFoundPage"))
const EventsPage = lazy(() => import("../pages/common/EventsPage"))
const ElectionsPage = lazy(() => import("../pages/common/ElectionsPage"))
const NotificationCenterPage = lazy(() => import("../pages/common/NotificationCenterPage"))
const OverallBestPerformerPage = lazy(() => import("../pages/common/OverallBestPerformerPage"))
const PorRequestsPage = lazy(() => import("../pages/common/PorRequestsPage"))

// Warden pages (shared)
const FeedbacksPage = lazy(() => import("../pages/warden/FeedbacksPage"))

// Utility pages
import NotFoundPage from "../pages/NotFoundPage"
import LoadingPage from "../pages/LoadingPage"
import RouteAccessGuard from "../components/authz/RouteAccessGuard"
import useBackgroundPrefetch from "../hooks/useBackgroundPrefetch"

import { ProtectedRoute } from "../contexts/AuthProvider.jsx"

const studentPrefetchLoaders = [
  () => import("../pages/student/DashboardPage"),
  () => import("../pages/student/IDCardPage"),
  () => import("../pages/student/UndertakingsPage"),
  () => import("../pages/student/SecurityPage"),
  () => import("../pages/student/DiningPage"),
  () => import("../pages/student/AccommodationPage"),
  () => import("../pages/common/ComplaintsPage"),
  () => import("../pages/common/ProfilePage"),
  () => import("../pages/common/LostAndFoundPage"),
  () => import("../pages/common/EventsPage"),
  () => import("../pages/common/ElectionsPage"),
  () => import("../pages/common/NotificationCenterPage"),
  () => import("../pages/common/OverallBestPerformerPage"),
  () => import("../pages/common/PorRequestsPage"),
  () => import("../pages/warden/FeedbacksPage"),
]

const StudentRolePrefetch = () => {
  useBackgroundPrefetch(studentPrefetchLoaders)
  return null
}

const StudentRoutes = () => (
  <ProtectedRoute allowedRoles={["Student"]}>
    <Suspense fallback={<LoadingPage message="Loading Student Portal..." />}>
      <StudentRolePrefetch />
      <Routes>
        <Route element={<StudentLayout />}>
          <Route path="intern-accommodation" element={<RouteAccessGuard routeKey="route.student.internAccommodation" fallback={<NotFoundPage />}><InternAccommodationPage /></RouteAccessGuard>} />
          <Route
            index
            element={
              <RouteAccessGuard routeKey="route.student.dashboard" fallback={<NotFoundPage />}>
                <StudentDashboard />
              </RouteAccessGuard>
            }
          />
          <Route
            path="forms"
            element={
              <RouteAccessGuard routeKey="route.student.forms" fallback={<NotFoundPage />}>
                <StudentFormsPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="forms/:formId"
            element={
              <RouteAccessGuard routeKey="route.student.forms" fallback={<NotFoundPage />}>
                <FormFillPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="complaints"
            element={
              <RouteAccessGuard routeKey="route.student.complaints" fallback={<NotFoundPage />}>
                <ComplaintsPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="profile"
            element={
              <RouteAccessGuard routeKey="route.student.profile" fallback={<NotFoundPage />}>
                <ProfilePage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="lost-and-found"
            element={
              <RouteAccessGuard routeKey="route.student.lostAndFound" fallback={<NotFoundPage />}>
                <LostAndFoundPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="events"
            element={
              <RouteAccessGuard routeKey="route.student.events" fallback={<NotFoundPage />}>
                <EventsPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="feedbacks"
            element={
              <RouteAccessGuard routeKey="route.student.feedbacks" fallback={<NotFoundPage />}>
                <FeedbacksPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="notifications"
            element={
              <RouteAccessGuard routeKey="route.student.notifications" fallback={<NotFoundPage />}>
                <NotificationCenterPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="visitors"
            element={
              <RouteAccessGuard routeKey="route.student.visitors" fallback={<NotFoundPage />}>
                <AccommodationPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="security"
            element={
              <RouteAccessGuard routeKey="route.student.security" fallback={<NotFoundPage />}>
                <SecurityPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="id-card"
            element={
              <RouteAccessGuard routeKey="route.student.idCard" fallback={<NotFoundPage />}>
                <IDCardPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="undertakings"
            element={
              <RouteAccessGuard routeKey="route.student.undertakings" fallback={<NotFoundPage />}>
                <UndertakingsPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="por"
            element={
              <RouteAccessGuard routeKey="route.student.por" fallback={<NotFoundPage />}>
                <PorRequestsPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="dining"
            element={<DiningPage />}
          />
          <Route
            path="overall-best-performer"
            element={
              <RouteAccessGuard routeKey="route.student.overallBestPerformer" fallback={<NotFoundPage />}>
                <OverallBestPerformerPage />
              </RouteAccessGuard>
            }
          />
          <Route
            path="elections"
            element={
              <RouteAccessGuard routeKey="route.student.elections" fallback={<NotFoundPage />}>
                <ElectionsPage />
              </RouteAccessGuard>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  </ProtectedRoute>
)

export default StudentRoutes
