import { createContext, useContext, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { api, loadSession, saveSession } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(loadSession)

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    saveSession(data)
    setUser(data)
    return data
  }

  const logout = () => {
    saveSession(null)
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

export function RequireAuth({ admin, children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (admin && user.role !== 'ADMIN') return <Navigate to="/explore" replace />
  return children
}
