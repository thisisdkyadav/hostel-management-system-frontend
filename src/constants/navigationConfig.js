/**
 * Centralized Navigation Configuration
 * 
 * This file contains all navigation items for all roles in the application.
 * Each role has a function that returns its navigation items, accepting
 * a handleLogout callback and optionally user data for dynamic paths.
 */

import {
  LayoutDashboard,
  Building2,
  Users,
  UsersRound,
  Tags,
  Table2,
  Package,
  Bell,
  ListTodo,
  BedDouble,
  CalendarDays,

  CalendarOff,
  ClipboardList,
  ClipboardPen,
  Search,
  Trophy,
  MessageCircle,
  ShieldCheck,
  UserCog,
  UserCheck,
  ClipboardCheck,
  Shield,
  Wrench,
  UserPlus,
  KeyRound,
  Settings,
  User,
  LogOut,
  Clock,
  Keyboard,
  CheckSquare,
  UserRoundCheck,
  FileSignature,
  IdCard,
  Scan,
  House,
  GraduationCap,
  BriefcaseBusiness,
  UtensilsCrossed,
  ChefHat,
  ScanFace,
  UserSquare,
  BadgeCheck,
  Wallet,
  HandCoins,
  ReceiptText,
  Map,
  Radio,
  CalendarCheck,
  Smartphone,
  ReceiptIndianRupee,
} from "lucide-react"

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Creates a logout nav item
 */
const createLogoutItem = (handleLogout) => ({
  name: "Logout",
  icon: LogOut,
  section: "bottom",
  action: handleLogout
})

/**
 * Creates a profile nav item for a given base path
 */
const createProfileItem = (basePath) => ({
  name: "Profile",
  icon: User,
  section: "bottom",
  path: `${basePath}/profile`
})

const APPOINTMENT_ADMIN_SUBROLES = ["Officer SA", "Associate Dean SA", "Dean SA"]

const normalizeSubRole = (subRole = "") => String(subRole).trim().toLowerCase().replace(/\s+/g, " ")

const getSubRoleValue = (userOrSubRole = null) => {
  if (typeof userOrSubRole === "string") return userOrSubRole
  if (!userOrSubRole || typeof userOrSubRole !== "object") return ""

  return userOrSubRole.subRole || userOrSubRole.subrole || userOrSubRole.sub_role || ""
}

export const isCsoAdminSubRole = (userOrSubRole = null) => {
  const normalizedSubRole = normalizeSubRole(getSubRoleValue(userOrSubRole))

  if (!normalizedSubRole) return false

  const nonRestrictedAdminSubRoles = new Set([
    "student affairs",
    "officer sa",
    "associate dean sa",
    "dean sa",
  ])
  if (nonRestrictedAdminSubRoles.has(normalizedSubRole)) return false

  const explicitMatches = new Set([
    "cso",
    "admin",
    "cso admin",
    "admin cso",
    "cso and admin",
    "chief security officer",
    "chief security officer admin",
  ])

  if (explicitMatches.has(normalizedSubRole)) {
    return true
  }

  // Catch spelling/wording variants like:
  // "CSO & Admin", "CSO - Admin", "Chief Security Officer (Admin)"
  return (
    normalizedSubRole.includes("cso") ||
    normalizedSubRole.includes("chief security officer") ||
    normalizedSubRole.includes("security") ||
    normalizedSubRole.includes("admin")
  )
}

export const ADMIN_NAV_CATEGORY_HOME = "home"
export const ADMIN_NAV_CATEGORY_HOSTELS = "hostels"
export const ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS = "student-affairs"
export const ADMIN_NAV_CATEGORY_STAFF = "staff"
export const ADMIN_NAV_CATEGORY_DINING = "dining"

// colorVar names a CSS custom property from theme.css (light + dark variants)
export const ADMIN_NAV_CATEGORIES = [
  { id: ADMIN_NAV_CATEGORY_HOME, name: "Home", icon: House, colorVar: "--color-cat-home" },
  { id: ADMIN_NAV_CATEGORY_HOSTELS, name: "Hostels", icon: Building2, colorVar: "--color-cat-hostels" },
  { id: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS, name: "Student Affairs", icon: GraduationCap, colorVar: "--color-cat-student-affairs" },
  { id: ADMIN_NAV_CATEGORY_STAFF, name: "Staff", icon: BriefcaseBusiness, colorVar: "--color-cat-staff" },
  { id: ADMIN_NAV_CATEGORY_DINING, name: "Dining", icon: UtensilsCrossed, colorVar: "--color-cat-dining" },
]

export const ADMIN_DASHBOARD_SECTIONS = [
  { id: "home", path: "/admin", category: ADMIN_NAV_CATEGORY_HOME, title: "Admin Dashboard", alwaysPinned: true },
  { id: "hostels", path: "/admin/dashboard/hostels", category: ADMIN_NAV_CATEGORY_HOSTELS, title: "Hostels Dashboard", pinnedName: "Hostels Dashboard" },
  { id: "student-affairs", path: "/admin/dashboard/student-affairs", category: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS, title: "Student Affairs Dashboard", pinnedName: "Student Affairs Dashboard" },
  { id: "staff", path: "/admin/dashboard/staff", category: ADMIN_NAV_CATEGORY_STAFF, title: "Staff Dashboard", pinnedName: "Staff Dashboard" },
  { id: "dining", path: "/admin/dashboard/dining", category: ADMIN_NAV_CATEGORY_DINING, title: "Dining Dashboard", pinnedName: "Dining Dashboard" },
]

export const ADMIN_DASHBOARD_PATHS = Object.fromEntries(
  ADMIN_DASHBOARD_SECTIONS.map((section) => [section.id, section.path])
)

export const getAdminDashboardSectionByPath = (pathname) =>
  ADMIN_DASHBOARD_SECTIONS.find((section) => section.path === pathname) || null

/**
 * `isNew` marks a sidebar item. Optional `newUntil` (Date or parseable value)
 * hides the tag after that instant. Same cutoff as the V4 force window:
 * `new Date(2027, 0, 1)` means through the end of 31 December 2026 local time.
 */
export const isNavItemNew = (item, now = new Date()) => {
  if (!item?.isNew) return false
  if (item.newUntil == null) return true
  const until = item.newUntil instanceof Date ? item.newUntil : new Date(item.newUntil)
  return !Number.isNaN(until.getTime()) && now < until
}

/**
 * New items are auto-pinned for admins until the user unpins them, unless
 * `autoPin` is explicitly false. `autoPin: true` without `isNew` pins without
 * the tag.
 */
export const isAutoPinNavItem = (item) =>
  Boolean(item?.path) && item.autoPin !== false && (item.autoPin === true || item.isNew === true)

// ============================================
// ADMIN NAVIGATION
// ============================================

export const getAdminNavItems = (handleLogout, user = null) => {
  if (isCsoAdminSubRole(user)) {
    return [
      { name: "Check-In/Out", icon: CheckSquare, section: "main", path: "/admin/live-checkinout" },
      { name: "Face Scanner Management", icon: Scan, section: "main", path: "/admin/face-scanners" },
      createProfileItem("/admin"),
  createLogoutItem(handleLogout),
    ]
  }

  const navItems = [
    ...ADMIN_DASHBOARD_SECTIONS.map((section) => ({
      name: "Dashboard",
      icon: LayoutDashboard,
      section: "main",
      path: section.path,
      routeKey: "route.admin.dashboard",
      adminCategory: section.category,
      alwaysPinned: Boolean(section.alwaysPinned),
      pinnedName: section.pinnedName,
    })),
    { name: "Hostels", icon: Building2, section: "main", path: "/admin/hostels", pathPattern: "^/admin/hostels(/.*)?$", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Hostel Explorer", icon: Map, section: "main", path: "/admin/hostel-explorer", routeKey: "route.admin.hostels", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS, autoPin: true },
    { name: "Students", icon: Users, section: "main", path: "/admin/students", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Sheet View", icon: Table2, section: "main", path: "/admin/sheet", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Inventory", icon: Package, section: "main", path: "/admin/inventory", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Notifications", icon: Bell, section: "main", path: "/admin/notifications", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Task Management", icon: ListTodo, section: "main", path: "/admin/task-management", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Visitor Accommodation", icon: BedDouble, section: "main", path: "/admin/visitors", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Intern Accommodation", icon: GraduationCap, section: "main", path: "/admin/intern-accommodation", routeKey: "route.admin.internAccommodation", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS, isNew: true, autoPin: true },
    { name: "Events", icon: CalendarDays, section: "main", path: "/admin/events", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Caterers", icon: UtensilsCrossed, section: "main", path: "/admin/caterers", routeKey: "route.admin.caterers", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Dining Periods", icon: CalendarDays, section: "main", path: "/admin/dining-periods", routeKey: "route.admin.diningPeriods", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Allocations", icon: UsersRound, section: "main", path: "/admin/allocations", routeKey: "route.admin.diningAllocations", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Dining Tags", icon: Tags, section: "main", path: "/admin/dining-tags", routeKey: "route.admin.diningTags", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Dining Menu", icon: ChefHat, section: "main", path: "/admin/dining-menu", routeKey: "route.admin.diningMenu", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Bio Photos", icon: ScanFace, section: "main", path: "/admin/dining-bio-photos", routeKey: "route.admin.diningBioPhotos", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Scanner Photos", icon: UserSquare, section: "main", path: "/admin/dining-scanner-users", routeKey: "route.admin.diningScannerUsers", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Dining Rebates", icon: ClipboardCheck, section: "main", path: "/admin/dining-rebates", routeKey: "route.admin.diningRebates", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Pay and Eat", icon: HandCoins, section: "main", path: "/admin/dining-pay-eat", routeKey: "route.admin.diningPayEat", adminCategory: ADMIN_NAV_CATEGORY_DINING, isNew: true },
    { name: "Semesters", icon: Wallet, section: "main", path: "/admin/dining-billing", pathPattern: "^/admin/dining-billing(/.*)?$", routeKey: "route.admin.diningBilling", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Billing Cycles", icon: ReceiptText, section: "main", path: "/admin/billing-cycles", pathPattern: "^/admin/billing-cycles(/.*)?$", routeKey: "route.admin.diningBilling", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Daily Meals", icon: CalendarCheck, section: "main", path: "/admin/daily-meals", routeKey: "route.admin.caterers", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Meal Records", icon: ClipboardList, section: "main", path: "/admin/meal-records", routeKey: "route.admin.caterers", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Live Feed", icon: Radio, section: "main", path: "/admin/dining-live", routeKey: "route.admin.caterers", adminCategory: ADMIN_NAV_CATEGORY_DINING, accent: "success", badge: { label: "Live", pulse: true } },
    { name: "Dining Office", icon: UserCog, section: "main", path: "/admin/dining-office", routeKey: "route.admin.diningOffice", adminCategory: ADMIN_NAV_CATEGORY_DINING },
    { name: "Gymkhana Events", icon: CalendarDays, section: "main", path: "/admin/gymkhana-events", adminCategory: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS },
    { name: "Mega Events", icon: CalendarDays, section: "main", path: "/admin/mega-events", adminCategory: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS },
    { name: "Best All-Rounder Award", icon: Trophy, section: "main", path: "/admin/overall-best-performer", adminCategory: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS },
    { name: "Elections", icon: BadgeCheck, section: "main", path: "/admin/elections", adminCategory: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS },
    { name: "Disciplinary Process", icon: ShieldCheck, section: "main", path: "/admin/disciplinary-process", adminCategory: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS },
    { name: "POR", icon: BadgeCheck, section: "main", path: "/admin/por", adminCategory: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS },
    { name: "Attendance", icon: CheckSquare, section: "main", path: "/admin/attendance", pathPattern: "^/admin/attendance(/.*)?$", adminCategory: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS },
    { name: "Expenditure", icon: Wallet, section: "main", path: "/admin/expenditure", routeKey: "route.admin.expenditure", pathPattern: "^/admin/expenditure(/.*)?$", adminCategory: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS },
    { name: "Forms", icon: ClipboardPen, section: "main", path: "/admin/forms", routeKey: "route.admin.forms", pathPattern: "^/admin/forms(/.*)?$", adminCategory: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS, isNew: true, newUntil: new Date(2027, 1, 1), autoPin: true },
    { name: "Complaints", icon: ClipboardCheck, section: "main", path: "/admin/complaints", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Leaves", icon: CalendarOff, section: "main", path: "/admin/leaves", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Lost and Found", icon: Search, section: "main", path: "/admin/lost-and-found", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Feedbacks", icon: MessageCircle, section: "main", path: "/admin/feedbacks", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Wardens", icon: UserCog, section: "main", path: "/admin/wardens", adminCategory: ADMIN_NAV_CATEGORY_STAFF },
    { name: "Associate Wardens", icon: UserCheck, section: "main", path: "/admin/associate-wardens", adminCategory: ADMIN_NAV_CATEGORY_STAFF },
    { name: "Hostel Supervisors", icon: ClipboardCheck, section: "main", path: "/admin/hostel-supervisors", adminCategory: ADMIN_NAV_CATEGORY_STAFF },
    { name: "HCU Users", icon: ShieldCheck, section: "main", path: "/admin/administrators", adminCategory: ADMIN_NAV_CATEGORY_STAFF },
    { name: "Gymkhana Members", icon: GraduationCap, section: "main", path: "/admin/gymkhana", adminCategory: ADMIN_NAV_CATEGORY_STAFF },
    { name: "Academics", icon: GraduationCap, section: "main", path: "/admin/academics", routeKey: "route.admin.academics", adminCategory: ADMIN_NAV_CATEGORY_STAFF },
    { name: "Security", icon: Shield, section: "main", path: "/admin/security", adminCategory: ADMIN_NAV_CATEGORY_STAFF },
    { name: "Face Scanners", icon: Scan, section: "main", path: "/admin/face-scanners", routeKey: "route.admin.faceScanners", adminCategory: ADMIN_NAV_CATEGORY_STAFF },
    { name: "Maintenance", icon: Wrench, section: "main", path: "/admin/maintenance", adminCategory: ADMIN_NAV_CATEGORY_STAFF },
    { name: "Others", icon: UserPlus, section: "main", path: "/admin/others", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "Update Password", icon: KeyRound, section: "main", path: "/admin/update-password", adminCategory: ADMIN_NAV_CATEGORY_STAFF },
    { name: "Settings", icon: Settings, section: "main", path: "/admin/settings", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
    { name: "App Usage", icon: Smartphone, section: "main", path: "/admin/app-usage", routeKey: "route.admin.appUsage", adminCategory: ADMIN_NAV_CATEGORY_HOSTELS },
  ]

  if (APPOINTMENT_ADMIN_SUBROLES.includes(user?.subRole)) {
    const disciplinaryNavIndex = navItems.findIndex((item) => item.path === "/admin/disciplinary-process")
    const appointmentInsertIndex =
      disciplinaryNavIndex === -1 ? navItems.length : disciplinaryNavIndex + 1

    navItems.splice(appointmentInsertIndex, 0, {
      name: "Appointments",
      icon: UserRoundCheck,
      section: "main",
      path: "/admin/appointments",
      adminCategory: ADMIN_NAV_CATEGORY_STUDENT_AFFAIRS,
    })
  }

  navItems.push(createProfileItem("/admin"))
  navItems.push(createLogoutItem(handleLogout))

  return navItems
}

// ============================================
// SUPER ADMIN NAVIGATION
// ============================================

export const getSuperAdminNavItems = (handleLogout) => [
  { name: "Dashboard", icon: LayoutDashboard, section: "main", path: "/super-admin" },
  { name: "Admin Management", icon: UserCog, section: "main", path: "/super-admin/admins" },
  { name: "API Keys", icon: KeyRound, section: "main", path: "/super-admin/api-keys" },
  { name: "AuthZ", icon: ShieldCheck, section: "main", path: "/super-admin/authz" },
  createProfileItem("/super-admin"),
  createLogoutItem(handleLogout),
]

/** sessionStorage key: the last caterer page shown inside the layout, so the full-screen Live Feed can close back to it. */
export const CATERER_LAST_PATH_KEY = "hms.caterer.lastPath"
/** sessionStorage key: the same, for the Admin and Dining Office live feed. */
export const DINING_LIVE_RETURN_KEY = "hms.dining.liveReturn"

export const getCatererNavItems = (handleLogout) => [
  { name: "Dashboard", icon: LayoutDashboard, section: "main", path: "/caterer", routeKey: "route.caterer.dashboard" },
  { name: "Allocations", icon: UsersRound, section: "main", path: "/caterer/allocations", routeKey: "route.caterer.students" },
  { name: "Current Meal", icon: UtensilsCrossed, section: "main", path: "/caterer/meal-verification", routeKey: "route.caterer.mealVerification" },
  { name: "Meal Records", icon: ClipboardList, section: "main", path: "/caterer/meal-records", routeKey: "route.caterer.mealRecords" },
  { name: "Menu", icon: ChefHat, section: "main", path: "/caterer/menu", routeKey: "route.caterer.menu" },
  { name: "Rebates", icon: CalendarOff, section: "main", path: "/caterer/rebates", routeKey: "route.caterer.rebates" },
  { name: "Bills", icon: ReceiptIndianRupee, section: "main", path: "/caterer/bills", routeKey: "route.caterer.bills" },
  { name: "Live Feed", icon: Radio, section: "main", path: "/caterer/live", routeKey: "route.caterer.mealVerification", accent: "success", badge: { label: "Live", pulse: true } },
  createLogoutItem(handleLogout),
]

// ============================================
// DINING OFFICE NAVIGATION
// ============================================

export const getDiningOfficeNavItems = (handleLogout) => [
  { name: "Dashboard", icon: LayoutDashboard, section: "main", path: "/dining-office", routeKey: "route.diningOffice.dashboard" },
  { name: "Caterers", icon: UtensilsCrossed, section: "main", path: "/dining-office/caterers", routeKey: "route.admin.caterers" },
  { name: "Dining Periods", icon: CalendarDays, section: "main", path: "/dining-office/dining-periods", routeKey: "route.admin.diningPeriods" },
  { name: "Allocations", icon: UsersRound, section: "main", path: "/dining-office/allocations", routeKey: "route.admin.diningAllocations" },
  { name: "Dining Tags", icon: Tags, section: "main", path: "/dining-office/dining-tags", routeKey: "route.admin.diningTags" },
  { name: "Dining Menu", icon: ChefHat, section: "main", path: "/dining-office/dining-menu", routeKey: "route.admin.diningMenu" },
  { name: "Bio Photos", icon: ScanFace, section: "main", path: "/dining-office/bio-photos", routeKey: "route.admin.diningBioPhotos" },
  { name: "Scanner Photos", icon: UserSquare, section: "main", path: "/dining-office/scanner-users", routeKey: "route.admin.diningScannerUsers" },
  { name: "Dining Rebates", icon: ClipboardCheck, section: "main", path: "/dining-office/dining-rebates", routeKey: "route.admin.diningRebates" },
  { name: "Pay and Eat", icon: HandCoins, section: "main", path: "/dining-office/pay-eat", routeKey: "route.admin.diningPayEat" },
  { name: "Semesters", icon: Wallet, section: "main", path: "/dining-office/dining-billing", pathPattern: "^/dining-office/dining-billing(/.*)?$", routeKey: "route.admin.diningBilling" },
  { name: "Billing Cycles", icon: ReceiptText, section: "main", path: "/dining-office/billing-cycles", pathPattern: "^/dining-office/billing-cycles(/.*)?$", routeKey: "route.admin.diningBilling" },
  { name: "Daily Meals", icon: CalendarCheck, section: "main", path: "/dining-office/daily-meals", routeKey: "route.admin.caterers" },
  { name: "Meal Records", icon: ClipboardList, section: "main", path: "/dining-office/meal-records", routeKey: "route.admin.caterers" },
  { name: "Live Feed", icon: Radio, section: "main", path: "/dining-office/live", routeKey: "route.admin.caterers", accent: "success", badge: { label: "Live", pulse: true } },
  createLogoutItem(handleLogout),
]

// ============================================
// WARDEN NAVIGATION
// ============================================

export const getWardenNavItems = (handleLogout, user) => [
  { name: "Dashboard", icon: LayoutDashboard, section: "main", path: "/warden" },
  { name: "Units and Rooms", icon: Building2, section: "main", path: `/warden/hostels/${user?.hostel?.name}`, pathPattern: "^/warden/hostels(/.*)?$" },
  { name: "Students", icon: Users, section: "main", path: "/warden/students" },
  { name: "Student Inventory", icon: Package, section: "main", path: "/warden/student-inventory" },
  { name: "My Tasks", icon: ListTodo, section: "main", path: "/warden/my-tasks" },
  { name: "Lost and Found", icon: Search, section: "main", path: "/warden/lost-and-found" },
  { name: "Events", icon: CalendarDays, section: "main", path: "/warden/events" },
  { name: "Visitors", icon: UserRoundCheck, section: "main", path: "/warden/visitors" },
  { name: "Notifications", icon: Bell, section: "main", path: "/warden/notifications" },
  { name: "Complaints", icon: ClipboardCheck, section: "main", path: "/warden/complaints" },
  { name: "Feedbacks", icon: MessageCircle, section: "main", path: "/warden/feedbacks" },
  { name: "Undertakings", icon: FileSignature, section: "main", path: "/warden/undertakings" },
  createProfileItem("/warden"),
  createLogoutItem(handleLogout),
]

// ============================================
// ASSOCIATE WARDEN NAVIGATION
// ============================================

export const getAssociateWardenNavItems = (handleLogout, user) => [
  { name: "Dashboard", icon: LayoutDashboard, section: "main", path: "/associate-warden" },
  { name: "Units and Rooms", icon: Building2, section: "main", path: `/associate-warden/hostels/${user?.hostel?.name}`, pathPattern: "^/associate-warden/hostels(/.*)?$" },
  { name: "Students", icon: Users, section: "main", path: "/associate-warden/students" },
  { name: "Student Inventory", icon: Package, section: "main", path: "/associate-warden/student-inventory" },
  { name: "My Tasks", icon: ListTodo, section: "main", path: "/associate-warden/my-tasks" },
  { name: "Lost and Found", icon: Search, section: "main", path: "/associate-warden/lost-and-found" },
  { name: "Events", icon: CalendarDays, section: "main", path: "/associate-warden/events" },
  { name: "Visitors", icon: UserRoundCheck, section: "main", path: "/associate-warden/visitors" },
  { name: "Notifications", icon: Bell, section: "main", path: "/associate-warden/notifications" },
  { name: "Complaints", icon: ClipboardCheck, section: "main", path: "/associate-warden/complaints" },
  { name: "Feedbacks", icon: MessageCircle, section: "main", path: "/associate-warden/feedbacks" },
  { name: "Undertakings", icon: FileSignature, section: "main", path: "/associate-warden/undertakings" },
  createProfileItem("/associate-warden"),
  createLogoutItem(handleLogout),
]

// ============================================
// HOSTEL SUPERVISOR NAVIGATION
// ============================================

export const getHostelSupervisorNavItems = (handleLogout, user) => [
  { name: "Dashboard", icon: LayoutDashboard, section: "main", path: "/hostel-supervisor" },
  { name: "Units and Rooms", icon: Building2, section: "main", path: `/hostel-supervisor/hostels/${user?.hostel?.name}`, pathPattern: "^/hostel-supervisor/hostels(/.*)?$" },
  { name: "Students", icon: Users, section: "main", path: "/hostel-supervisor/students" },
  { name: "Leaves", icon: CalendarOff, section: "main", path: "/hostel-supervisor/leaves" },
  { name: "Student Inventory", icon: Package, section: "main", path: "/hostel-supervisor/student-inventory" },
  { name: "My Tasks", icon: ListTodo, section: "main", path: "/hostel-supervisor/my-tasks" },
  { name: "Lost and Found", icon: Search, section: "main", path: "/hostel-supervisor/lost-and-found" },
  { name: "Events", icon: CalendarDays, section: "main", path: "/hostel-supervisor/events" },
  { name: "Visitors", icon: UserRoundCheck, section: "main", path: "/hostel-supervisor/visitors" },
  { name: "Notifications", icon: Bell, section: "main", path: "/hostel-supervisor/notifications" },
  { name: "Complaints", icon: ClipboardCheck, section: "main", path: "/hostel-supervisor/complaints" },
  { name: "Feedbacks", icon: MessageCircle, section: "main", path: "/hostel-supervisor/feedbacks" },
  { name: "Undertakings", icon: FileSignature, section: "main", path: "/hostel-supervisor/undertakings" },
  createProfileItem("/hostel-supervisor"),
  { name: "Intern Accommodation", icon: GraduationCap, section: "main", path: "/hostel-supervisor/intern-accommodation", routeKey: "route.hostelSupervisor.internAccommodation" },
  createLogoutItem(handleLogout),
]

// ============================================
// HOSTEL GATE NAVIGATION
// ============================================

export const getHostelGateNavItems = (handleLogout) => [
  { name: "Add Student Entry", icon: UserPlus, section: "main", path: "/hostel-gate" },
  { name: "Student Entries", icon: Clock, section: "main", path: "/hostel-gate/entries" },
  { name: "Scanner Entries", icon: Keyboard, section: "main", path: "/hostel-gate/scanner-entries" },
  { name: "Face Scanner", icon: Scan, section: "main", path: "/hostel-gate/face-scanner-entries" },
  { name: "Appointments", icon: UserRoundCheck, section: "main", path: "/hostel-gate/appointments" },
  { name: "Visitors", icon: Users, section: "main", path: "/hostel-gate/visitors" },
  { name: "My Tasks", icon: ListTodo, section: "main", path: "/hostel-gate/my-tasks" },
  { name: "Lost and Found", icon: Search, section: "main", path: "/hostel-gate/lost-and-found" },
  { name: "Intern Accommodation", icon: GraduationCap, section: "main", path: "/hostel-gate/intern-accommodation", routeKey: "route.hostelGate.internAccommodation" },
  createLogoutItem(handleLogout),
]

// ============================================
// SECURITY (GUARD) NAVIGATION
// ============================================

export const getSecurityNavItems = (handleLogout, user) => {
  const isHostelGate = user?.role === "Hostel Gate"

  if (isHostelGate) {
    return [
      { name: "Add Student Entry", icon: UserPlus, section: "main", path: "/hostel-gate" },
      { name: "Student Entries", icon: Clock, section: "main", path: "/hostel-gate/entries" },
      { name: "Attendance", icon: CheckSquare, section: "main", path: "/hostel-gate/attendance" },
      { name: "Appointments", icon: UserRoundCheck, section: "main", path: "/hostel-gate/appointments" },
      { name: "Visitors", icon: Users, section: "main", path: "/hostel-gate/visitors" },
      { name: "My Tasks", icon: ListTodo, section: "main", path: "/hostel-gate/my-tasks" },
      { name: "Lost and Found", icon: Search, section: "main", path: "/hostel-gate/lost-and-found" },
      { name: "Intern Accommodation", icon: GraduationCap, section: "main", path: "/hostel-gate/intern-accommodation", routeKey: "route.hostelGate.internAccommodation" },
  createLogoutItem(handleLogout),
    ]
  }

  // Guard nav items
  return [
    { name: "Attendance", icon: CheckSquare, section: "main", path: "/guard" },
    { name: "My Tasks", icon: ListTodo, section: "main", path: "/guard/my-tasks" },
    { name: "Lost and Found", icon: Search, section: "main", path: "/guard/lost-and-found" },
  createLogoutItem(handleLogout),
  ]
}

// ============================================
// MAINTENANCE NAVIGATION
// ============================================

export const getMaintenanceNavItems = (handleLogout) => [
  { name: "Complaints", icon: ClipboardCheck, section: "main", path: "/maintenance" },
  { name: "Leaves", icon: CalendarOff, section: "main", path: "/maintenance/leaves" },
  { name: "My Tasks", icon: ListTodo, section: "main", path: "/maintenance/my-tasks" },
  { name: "Attendance", icon: CheckSquare, section: "main", path: "/maintenance/attendance" },
  createLogoutItem(handleLogout),
]

// ============================================
// STUDENT NAVIGATION
// ============================================

export const getStudentNavItems = (
  handleLogout,
  notificationsCount = 0,
  showOverallBestPerformer = false,
  electionPortalState = null,
  pendingFormsCount = 0
) => [
  { name: "Dashboard", icon: LayoutDashboard, section: "main", path: "/student" },
  { name: "Complaints", icon: ClipboardCheck, section: "main", path: "/student/complaints" },
  { name: "Lost and Found", icon: Search, section: "main", path: "/student/lost-and-found" },
  { name: "Events", icon: CalendarDays, section: "main", path: "/student/events" },
  { name: "Visitors", icon: Users, section: "main", path: "/student/visitors" },
  { name: "Feedbacks", icon: MessageCircle, section: "main", path: "/student/feedbacks" },
  { name: "Notifications", icon: Bell, section: "main", path: "/student/notifications", badge: notificationsCount },
  { name: "Security", icon: ShieldCheck, section: "main", path: "/student/security" },
  { name: "ID Card", icon: IdCard, section: "main", path: "/student/id-card" },
  { name: "Undertakings", icon: FileSignature, section: "main", path: "/student/undertakings" },
  { name: "POR", icon: BadgeCheck, section: "main", path: "/student/por" },
  { name: "Forms", icon: ClipboardPen, section: "main", path: "/student/forms", pathPattern: "^/student/forms(/.*)?$", routeKey: "route.student.forms", isNew: true, newUntil: new Date(2027, 1, 1), ...(pendingFormsCount ? { badge: pendingFormsCount } : {}) },
  { name: "Dining", icon: UtensilsCrossed, section: "main", path: "/student/dining", routeKey: "route.student.dining", alwaysVisible: true },
  ...(showOverallBestPerformer ? [{ name: "Best Performer", icon: Trophy, section: "main", path: "/student/overall-best-performer" }] : []),
  ...(electionPortalState?.canAccessPortal ? [{
    name: "Elections",
    icon: BadgeCheck,
    section: "main",
    path: "/student/elections",
  }] : []),
  createProfileItem("/student"),
  createLogoutItem(handleLogout),
]

// ============================================
// GYMKHANA NAVIGATION
// ============================================

export const getGymkhanaNavItems = (handleLogout, user = null) => {
  const normalizedSubRole = normalizeSubRole(getSubRoleValue(user))
  const isElectionOfficer = normalizedSubRole === "election officer"
  const isClub = normalizedSubRole === "club"

  if (isClub) {
    return [
      { name: "Club Home", icon: Users, section: "main", path: "/gymkhana/club" },
      { name: "POR", icon: BadgeCheck, section: "main", path: "/gymkhana/por" },
      createProfileItem("/gymkhana"),
  createLogoutItem(handleLogout),
    ]
  }

  if (isElectionOfficer) {
    return [
      { name: "Elections", icon: BadgeCheck, section: "main", path: "/gymkhana/elections" },
      { name: "POR", icon: BadgeCheck, section: "main", path: "/gymkhana/por" },
      createProfileItem("/gymkhana"),
  createLogoutItem(handleLogout),
    ]
  }

  return [
    { name: "Dashboard", icon: LayoutDashboard, section: "main", path: "/gymkhana" },
    { name: "POR", icon: BadgeCheck, section: "main", path: "/gymkhana/por" },
    { name: "Events", icon: CalendarDays, section: "main", path: "/gymkhana/events" },
    { name: "Mega Events", icon: CalendarDays, section: "main", path: "/gymkhana/mega-events" },
    { name: "Attendance", icon: CheckSquare, section: "main", path: "/gymkhana/attendance", pathPattern: "^/gymkhana/attendance(/.*)?$" },
    createProfileItem("/gymkhana"),
  createLogoutItem(handleLogout),
  ]
}

// ============================================
// ACADEMICS NAVIGATION
// ============================================

export const getAcademicsNavItems = (handleLogout) => [
  // TEMP: Best Performer hidden from Academics. Restore this line (and the route
  // in routes/AcademicsRoutes.jsx) to bring it back.
  // { name: "Best Performer", icon: Trophy, section: "main", path: "/academics/overall-best-performer", routeKey: "route.academics.bestPerformer" },
  createProfileItem("/academics"),
  { name: "Intern Accommodation", icon: GraduationCap, section: "main", path: "/academics/intern-accommodation", routeKey: "route.academics.internAccommodation" },
  createLogoutItem(handleLogout),
]

