const InternAccommodationPage = lazy(() => import("../pages/common/InternAccommodationPage"))
import { lazy, Suspense } from "react"
import { Routes, Route, Navigate } from "react-router-dom"
import AdminLayout from "../layouts/AdminLayout"

// Admin-specific pages
const AdminDashboard = lazy(() => import("../pages/admin/DashboardPage"))
const LiveCheckInOutPage = lazy(() => import("../pages/admin/LiveCheckInOutPage"))
const FaceScannersPage = lazy(() => import("../pages/admin/FaceScannersPage"))
const CaterersPage = lazy(() => import("../pages/admin/CaterersPage"))
const DiningPeriodsPage = lazy(() => import("../pages/admin/DiningPeriodsPage"))
const DiningRebatesPage = lazy(() => import("../pages/admin/DiningRebatesPage"))
const DiningBillingPage = lazy(() => import("../pages/admin/DiningBillingPage"))
const DiningSemesterBoardPage = lazy(() => import("../pages/admin/DiningSemesterBoardPage"))
const DiningSheetPage = lazy(() => import("../pages/admin/DiningSheetPage"))
const BillingCyclesPage = lazy(() => import("../pages/admin/BillingCyclesPage"))
const DiningOfficeStaffPage = lazy(() => import("../pages/admin/DiningOfficeStaffPage"))
const DiningMealRecordsPage = lazy(() => import("../pages/common/DiningMealRecordsPage"))
const DiningAllocationsPage = lazy(() => import("../pages/common/DiningAllocationsPage"))
const DiningTagsPage = lazy(() => import("../pages/common/DiningTagsPage"))
const DiningPayEatPage = lazy(() => import("../pages/common/DiningPayEatPage"))
const DiningMenuPage = lazy(() => import("../pages/common/DiningMenuPage"))
const DiningBioPhotosPage = lazy(() => import("../pages/common/DiningBioPhotosPage"))
const DiningScannerUsersPage = lazy(() => import("../pages/common/DiningScannerUsersPage"))
const AppUsagePage = lazy(() => import("../pages/admin/AppUsagePage"))
const DailyMealsPage = lazy(() => import("../pages/common/DailyMealsPage"))
const DiningLiveFeedPage = lazy(() => import("../pages/common/DiningLiveFeedPage"))
const AdminHostels = lazy(() => import("../pages/admin/HostelsPage"))
const HostelExplorerPage = lazy(() => import("../pages/admin/HostelExplorerPage"))
const AdminAdminManagement = lazy(() => import("../pages/admin/AdminManagementPage"))
const AdminWarden = lazy(() => import("../pages/admin/WardensPage"))
const AdminAssociateWardens = lazy(() => import("../pages/admin/AssociateWardensPage"))
const AdminHostelSupervisors = lazy(() => import("../pages/admin/HostelSupervisorsPage"))
const GymkhanaManagementPage = lazy(() => import("../pages/admin/GymkhanaManagementPage"))
const AcademicsManagementPage = lazy(() => import("../pages/admin/AcademicsManagementPage"))
const InventoryPage = lazy(() => import("../pages/admin/InventoryPage"))
const SecurityLoginsPage = lazy(() => import("../pages/admin/SecurityLoginsPage"))
const UpdatePasswordPage = lazy(() => import("../pages/admin/UpdatePasswordPage"))
const AdminSettings = lazy(() => import("../pages/admin/SettingsPage"))
const MaintenanceStaffPage = lazy(() => import("../pages/admin/MaintenanceStaffPage"))
const OthersPage = lazy(() => import("../pages/admin/OthersPage"))
const TaskManagementPage = lazy(() => import("../pages/admin/TaskManagementPage"))
const SheetPage = lazy(() => import("../pages/admin/SheetPage"))

// Common pages
const UnitsAndRoomsPage = lazy(() => import("../pages/common/UnitsAndRoomsPage"))
const StudentsPage = lazy(() => import("../pages/common/StudentsPage"))
const ComplaintsPage = lazy(() => import("../pages/common/ComplaintsPage"))
const DisciplinaryProcessPage = lazy(() => import("../pages/common/DisciplinaryProcessPage"))
const AppointmentsPage = lazy(() => import("../pages/common/AppointmentsPage"))
const LeavesPage = lazy(() => import("../pages/common/LeavesPage"))
const AccommodationStaffPage = lazy(() => import("../pages/common/AccommodationStaffPage"))
const LostAndFoundPage = lazy(() => import("../pages/common/LostAndFoundPage"))
const EventsPage = lazy(() => import("../pages/common/EventsPage"))
const ElectionsPage = lazy(() => import("../pages/common/ElectionsPage"))
const GymkhanaEventsPage = lazy(() => import("../pages/common/GymkhanaEventsPage"))
const MegaEventsPage = lazy(() => import("../pages/common/MegaEventsPage"))
const ProfilePage = lazy(() => import("../pages/common/ProfilePage"))
const NotificationCenterPage = lazy(() => import("../pages/common/NotificationCenterPage"))
const OverallBestPerformerPage = lazy(() => import("../pages/common/OverallBestPerformerPage"))
const PorRequestsPage = lazy(() => import("../pages/common/PorRequestsPage"))
const AttendancePage = lazy(() => import("../pages/common/AttendancePage"))
const AttendanceOccurrencePage = lazy(() => import("../pages/common/AttendanceOccurrencePage"))
const ExpenditureManagementPage = lazy(() => import("../pages/common/ExpenditureManagementPage"))
const ExpenditureOccurrencePage = lazy(() => import("../pages/common/ExpenditureOccurrencePage"))
const FormsAdminPage = lazy(() => import("../pages/admin/FormsPage"))
const FormDetailPage = lazy(() => import("../pages/admin/FormDetailPage"))

// Warden pages (shared)
const FeedbacksPage = lazy(() => import("../pages/warden/FeedbacksPage"))

// Utility pages
import NotFoundPage from "../pages/NotFoundPage"
import LoadingPage from "../pages/LoadingPage"
import RouteAccessGuard from "../components/authz/RouteAccessGuard"

import { ProtectedRoute, useAuth } from "../contexts/AuthProvider.jsx"
import { isCsoAdminSubRole } from "../constants/navigationConfig"
import useBackgroundPrefetch from "../hooks/useBackgroundPrefetch"

const adminPrefetchLoaders = [
  () => import("../pages/admin/DashboardPage"),
  () => import("../pages/admin/LiveCheckInOutPage"),
  () => import("../pages/admin/FaceScannersPage"),
  () => import("../pages/admin/CaterersPage"),
  () => import("../pages/admin/DiningPeriodsPage"),
  () => import("../pages/admin/DiningRebatesPage"),
  () => import("../pages/admin/DiningBillingPage"),
  () => import("../pages/admin/DiningSemesterBoardPage"),
  () => import("../pages/admin/BillingCyclesPage"),
  () => import("../pages/admin/DiningOfficeStaffPage"),
  () => import("../pages/common/DiningMealRecordsPage"),
  () => import("../pages/common/DiningAllocationsPage"),
  () => import("../pages/common/DiningTagsPage"),
  () => import("../pages/common/DiningMenuPage"),
  () => import("../pages/common/DiningBioPhotosPage"),
  () => import("../pages/common/DiningScannerUsersPage"),
  () => import("../pages/admin/AppUsagePage"),
  () => import("../pages/common/DailyMealsPage"),
  () => import("../pages/admin/HostelsPage"),
  () => import("../pages/admin/HostelExplorerPage"),
  () => import("../pages/admin/AdminManagementPage"),
  () => import("../pages/admin/WardensPage"),
  () => import("../pages/admin/AssociateWardensPage"),
  () => import("../pages/admin/HostelSupervisorsPage"),
  () => import("../pages/admin/GymkhanaManagementPage"),
  () => import("../pages/admin/AcademicsManagementPage"),
  () => import("../pages/admin/InventoryPage"),
  () => import("../pages/admin/SecurityLoginsPage"),
  () => import("../pages/admin/UpdatePasswordPage"),
  () => import("../pages/admin/SettingsPage"),
  () => import("../pages/admin/MaintenanceStaffPage"),
  () => import("../pages/admin/OthersPage"),
  () => import("../pages/admin/TaskManagementPage"),
  () => import("../pages/admin/SheetPage"),
  () => import("../pages/common/UnitsAndRoomsPage"),
  () => import("../pages/common/StudentsPage"),
  () => import("../pages/common/ComplaintsPage"),
  () => import("../pages/common/DisciplinaryProcessPage"),
  () => import("../pages/common/AppointmentsPage"),
  () => import("../pages/common/LeavesPage"),
  () => import("../pages/common/AccommodationStaffPage"),
  () => import("../pages/common/LostAndFoundPage"),
  () => import("../pages/common/EventsPage"),
  () => import("../pages/common/ElectionsPage"),
  () => import("../pages/common/GymkhanaEventsPage"),
  () => import("../pages/common/MegaEventsPage"),
  () => import("../pages/common/ProfilePage"),
  () => import("../pages/common/NotificationCenterPage"),
  () => import("../pages/common/OverallBestPerformerPage"),
  () => import("../pages/common/PorRequestsPage"),
  () => import("../pages/common/AttendancePage"),
  () => import("../pages/common/AttendanceOccurrencePage"),
  () => import("../pages/common/ExpenditureManagementPage"),
  () => import("../pages/common/ExpenditureOccurrencePage"),
  () => import("../pages/warden/FeedbacksPage"),
]

const AdminRolePrefetch = () => {
  useBackgroundPrefetch(adminPrefetchLoaders)
  return null
}

const AdminRoutes = () => {
  const { user } = useAuth()
  const isCsoAdmin = isCsoAdminSubRole(user)
  const guardRoute = (routeKey, element) => (
    <RouteAccessGuard routeKey={routeKey} fallback={<NotFoundPage />}>
      {element}
    </RouteAccessGuard>
  )

  return (
    <ProtectedRoute allowedRoles={["Admin"]}>
      <Suspense fallback={<LoadingPage message="Loading Admin Portal..." />}>
        <AdminRolePrefetch />
        <Routes>
          <Route element={<AdminLayout />}>
          <Route path="intern-accommodation" element={<RouteAccessGuard routeKey="route.admin.internAccommodation" fallback={<NotFoundPage />}><InternAccommodationPage /></RouteAccessGuard>} />
            {isCsoAdmin ? (
              <>
                <Route index element={guardRoute("route.admin.liveCheckInOut", <Navigate to="live-checkinout" replace />)} />
                <Route path="live-checkinout" element={guardRoute("route.admin.liveCheckInOut", <LiveCheckInOutPage />)} />
                <Route path="lc" element={guardRoute("route.admin.liveCheckInOut", <LiveCheckInOutPage />)} />
                <Route path="fs" element={guardRoute("route.admin.faceScanners", <FaceScannersPage />)} />
                <Route path="face-scanners" element={guardRoute("route.admin.faceScanners", <FaceScannersPage />)} />
                <Route path="profile" element={guardRoute("route.admin.profile", <ProfilePage />)} />
                <Route path="*" element={<Navigate to="live-checkinout" replace />} />
              </>
            ) : (
              <>
                <Route index element={guardRoute("route.admin.dashboard", <AdminDashboard section="home" />)} />
                <Route path="dashboard/hostels" element={guardRoute("route.admin.dashboard", <AdminDashboard section="hostels" />)} />
                <Route path="dashboard/student-affairs" element={guardRoute("route.admin.dashboard", <AdminDashboard section="student-affairs" />)} />
                <Route path="dashboard/staff" element={guardRoute("route.admin.dashboard", <AdminDashboard section="staff" />)} />
                <Route path="dashboard/dining" element={guardRoute("route.admin.dashboard", <AdminDashboard section="dining" />)} />
                <Route path="live-checkinout" element={guardRoute("route.admin.liveCheckInOut", <LiveCheckInOutPage />)} />
                <Route path="lc" element={guardRoute("route.admin.liveCheckInOut", <LiveCheckInOutPage />)} />
                <Route path="fs" element={guardRoute("route.admin.faceScanners", <FaceScannersPage />)} />
                <Route path="face-scanners" element={guardRoute("route.admin.faceScanners", <FaceScannersPage />)} />
                <Route path="hostels" element={guardRoute("route.admin.hostels", <AdminHostels />)} />
                <Route path="hostel-explorer" element={guardRoute("route.admin.hostels", <HostelExplorerPage />)} />
                <Route path="hostels/:hostelName" element={guardRoute("route.admin.hostels", <UnitsAndRoomsPage />)} />
                <Route path="hostels/:hostelName/units/:unitNumber" element={guardRoute("route.admin.hostels", <UnitsAndRoomsPage />)} />
                <Route path="caterers" element={guardRoute("route.admin.caterers", <CaterersPage />)} />
                <Route path="dining-periods" element={guardRoute("route.admin.diningPeriods", <DiningPeriodsPage />)} />
                <Route path="allocations" element={guardRoute("route.admin.diningAllocations", <DiningAllocationsPage home="/admin" />)} />
                <Route path="dining-tags" element={guardRoute("route.admin.diningTags", <DiningTagsPage />)} />
                <Route path="dining-menu" element={guardRoute("route.admin.diningMenu", <DiningMenuPage />)} />
                <Route path="dining-bio-photos" element={guardRoute("route.admin.diningBioPhotos", <DiningBioPhotosPage />)} />
                <Route path="dining-scanner-users" element={guardRoute("route.admin.diningScannerUsers", <DiningScannerUsersPage />)} />
                <Route path="dining-rebates" element={guardRoute("route.admin.diningRebates", <DiningRebatesPage />)} />
                <Route path="dining-pay-eat" element={guardRoute("route.admin.diningPayEat", <DiningPayEatPage />)} />
                <Route path="dining-billing" element={guardRoute("route.admin.diningBilling", <DiningSemesterBoardPage />)} />
                <Route path="dining-billing/all" element={guardRoute("route.admin.diningBilling", <DiningBillingPage />)} />
                <Route path="dining-billing/:billingPeriodId" element={guardRoute("route.admin.diningBilling", <DiningSemesterBoardPage />)} />
                <Route path="dining-billing/:billingPeriodId/sheet" element={guardRoute("route.admin.diningBilling", <DiningSheetPage />)} />
                <Route path="billing-cycles" element={guardRoute("route.admin.diningBilling", <BillingCyclesPage />)} />
                <Route path="billing-cycles/:periodId" element={guardRoute("route.admin.diningBilling", <BillingCyclesPage />)} />
                <Route path="dining-office" element={guardRoute("route.admin.diningOffice", <DiningOfficeStaffPage />)} />
                <Route path="daily-meals" element={guardRoute("route.admin.caterers", <DailyMealsPage home="/admin" />)} />
                <Route path="meal-records" element={guardRoute("route.admin.caterers", <DiningMealRecordsPage home="/admin" />)} />
                <Route path="administrators" element={guardRoute("route.admin.administrators", <AdminAdminManagement />)} />
                <Route path="wardens" element={guardRoute("route.admin.wardens", <AdminWarden />)} />
                <Route path="associate-wardens" element={guardRoute("route.admin.associateWardens", <AdminAssociateWardens />)} />
                <Route path="hostel-supervisors" element={guardRoute("route.admin.hostelSupervisors", <AdminHostelSupervisors />)} />
                <Route path="gymkhana" element={guardRoute("route.admin.gymkhana", <GymkhanaManagementPage />)} />
                <Route path="academics" element={guardRoute("route.admin.academics", <AcademicsManagementPage />)} />
                <Route path="students" element={guardRoute("route.admin.students", <StudentsPage />)} />
                <Route path="inventory" element={guardRoute("route.admin.inventory", <InventoryPage />)} />
                <Route path="complaints" element={guardRoute("route.admin.complaints", <ComplaintsPage />)} />
                <Route path="disciplinary-process" element={guardRoute("route.admin.disciplinaryProcess", <DisciplinaryProcessPage />)} />
                <Route path="appointments" element={guardRoute("route.admin.appointments", <AppointmentsPage />)} />
                <Route path="jr-appointments" element={guardRoute("route.admin.appointments", <AppointmentsPage />)} />
                <Route path="leaves" element={guardRoute("route.admin.leaves", <LeavesPage />)} />
                <Route path="security" element={guardRoute("route.admin.security", <SecurityLoginsPage />)} />
                <Route path="visitors" element={guardRoute("route.admin.visitors", <AccommodationStaffPage />)} />
                <Route path="lost-and-found" element={guardRoute("route.admin.lostAndFound", <LostAndFoundPage />)} />
                <Route path="events" element={guardRoute("route.admin.events", <EventsPage />)} />
                <Route path="por" element={guardRoute("route.admin.por", <PorRequestsPage />)} />
                <Route path="app-usage" element={guardRoute("route.admin.appUsage", <AppUsagePage />)} />
                <Route path="attendance" element={guardRoute("route.admin.attendance", <AttendancePage basePath="/admin/attendance" />)} />
                <Route path="attendance/:occurrenceId" element={guardRoute("route.admin.attendance", <AttendanceOccurrencePage basePath="/admin/attendance" />)} />
                <Route path="expenditure" element={guardRoute("route.admin.expenditure", <ExpenditureManagementPage basePath="/admin/expenditure" />)} />
                <Route path="expenditure/:occurrenceId" element={guardRoute("route.admin.expenditure", <ExpenditureOccurrencePage basePath="/admin/expenditure" />)} />
                <Route path="forms" element={guardRoute("route.admin.forms", <FormsAdminPage />)} />
                <Route path="forms/:formId" element={guardRoute("route.admin.forms", <FormDetailPage />)} />
                <Route path="gymkhana-events" element={guardRoute("route.admin.gymkhanaEvents", <GymkhanaEventsPage />)} />
                <Route path="mega-events" element={guardRoute("route.admin.megaEvents", <MegaEventsPage />)} />
                <Route path="overall-best-performer" element={guardRoute("route.admin.overallBestPerformer", <OverallBestPerformerPage />)} />
                <Route path="elections" element={guardRoute("route.admin.elections", <ElectionsPage />)} />
                <Route path="update-password" element={guardRoute("route.admin.updatePassword", <UpdatePasswordPage />)} />
                <Route path="settings" element={guardRoute("route.admin.settings", <AdminSettings />)} />
                <Route path="profile" element={guardRoute("route.admin.profile", <ProfilePage />)} />
                <Route path="maintenance" element={guardRoute("route.admin.maintenance", <MaintenanceStaffPage />)} />
                <Route path="notifications" element={guardRoute("route.admin.notifications", <NotificationCenterPage />)} />
                <Route path="feedbacks" element={guardRoute("route.admin.feedbacks", <FeedbacksPage />)} />
                <Route path="others" element={guardRoute("route.admin.others", <OthersPage />)} />
                <Route path="task-management" element={guardRoute("route.admin.taskManagement", <TaskManagementPage />)} />
                <Route path="sheet" element={guardRoute("route.admin.sheet", <SheetPage />)} />
                <Route path="*" element={<NotFoundPage />} />
              </>
            )}
          </Route>
          {/* Full-screen display: no sidebar or header. */}
          {!isCsoAdmin && <Route path="dining-live" element={guardRoute("route.admin.caterers", <DiningLiveFeedPage home="/admin" />)} />}
        </Routes>
      </Suspense>
    </ProtectedRoute>
  )
}

export default AdminRoutes
