import { createContext, useState, useContext, useEffect, useRef } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { authApi } from "../service"
import LoadingPage from "@/pages/LoadingPage"
import useNetworkStatus from "../hooks/useNetworkStatus"
import { buildLoginRedirectPath, getDefaultHomeRoute } from "../utils/authRedirect"
import { warmStudentPortal } from "@/components/dining/student/portalQuery"

export const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export const ProtectedRoute = ({ children, allowedRoles = [], allowedSubRoles = [] }) => {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return <LoadingPage message="Authenticating..." />
  }

  if (!user) {
    return <Navigate to={buildLoginRedirectPath(location)} replace />
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />
  }

  if (allowedSubRoles.length > 0 && !allowedSubRoles.includes(user.subRole)) {
    return <Navigate to="/" replace />
  }

  return children
}

export const AuthProvider = ({ children }) => {
  const isOnline = useNetworkStatus()
  const queryClient = useQueryClient()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState(true)
  const [error, setError] = useState(null)
  const [isStandalone, setIsStandalone] = useState(false)

  const checkAuth = async () => {
    try {
      setStarting(true)
      const userData = await authApi.verify()
      setUser(userData)
      localStorage.setItem("user", JSON.stringify(userData))
    } catch (err) {
      console.error("Auth verification failed", err)
    } finally {
      setLoading(false)
      setStarting(false)
    }
  }

  const login = async (credentials) => {
    setLoading(true)
    setError(null)

    try {
      const data = await authApi.login(credentials)
      setUser(data.user)
      warmStudentPortal(queryClient, data.user)
      const aesKey = data.user.aesKey
      localStorage.setItem("publicKey", aesKey)
      localStorage.setItem("user", JSON.stringify(data.user))
      return data.user
    } catch (err) {
      setError(err.message || "Login failed")
      throw err
    } finally {
      setLoading(false)
    }
  }

  const loginWithGoogle = async (token) => {
    setLoading(true)
    setError(null)
    try {
      const data = await authApi.loginWithGoogle(token)
      setUser(data.user)
      warmStudentPortal(queryClient, data.user)
      const aesKey = data.user.aesKey
      localStorage.setItem("publicKey", aesKey)
      localStorage.setItem("user", JSON.stringify(data.user))
      return data.user
    } catch (err) {
      setError(err.message || "Login failed")
      throw err
    } finally {
      setLoading(false)
    }
  }

  const loginWithSSO = async (token) => {
    setLoading(true)
    setError(null)
    try {
      const data = await authApi.verifySSOToken(token)
      setUser(data.user)
      warmStudentPortal(queryClient, data.user)
      const aesKey = data.user.aesKey
      localStorage.setItem("publicKey", aesKey)
      localStorage.setItem("user", JSON.stringify(data.user))
      return data.user
    } catch (err) {
      setError(err.message || "SSO login failed")
      throw err
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      await authApi.logout()
      localStorage.removeItem("publicKey")
      setUser(null)
    } catch (err) {
      console.error("Logout error", err)
    } finally {
      setUser(null)
      // Cached reads belong to the user who just left (dining portal, etc.).
      queryClient.clear()
      try {
        localStorage.removeItem("student_dashboard_data")
      } catch {
        /* storage blocked */
      }
    }
  }

  const getHomeRoute = () => {
    return getDefaultHomeRoute(user)
  }

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true
    setIsStandalone(standalone)

    if (isOnline) {
      checkAuth()
    } else {
      const storedUser = localStorage.getItem("user")

      if (storedUser) {
        setUser(JSON.parse(storedUser))
      } else {
        setUser(null)
      }
      setLoading(false)
      setStarting(false)
    }
  }, [isOnline])

  // Installed app (PWA): tell the server once per launch and user, so this login
  // stays signed in for 60 days since last use (browser logins stay at 7).
  const markedAppFor = useRef(null)
  const userId = user?._id || user?.id || null
  useEffect(() => {
    if (!isStandalone || !userId || !isOnline || markedAppFor.current === userId) return
    markedAppFor.current = userId
    authApi.markAppSession().catch(() => {
      markedAppFor.current = null
    })
  }, [isStandalone, userId, isOnline])

  const value = {
    user,
    loading,
    error,
    login,
    loginWithGoogle,
    loginWithSSO,
    logout,
    getHomeRoute,
    isStandalone,
    isOnline,
  }

  if (starting) {
    return <LoadingPage message="Starting" />
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
