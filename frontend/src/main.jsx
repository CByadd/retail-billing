import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.min.css'
import './styles.css'
import { AuthProvider, RequireAuth, useAuth } from './auth'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Explore from './pages/Explore'
import Categories from './pages/Categories'
import Items from './pages/Items'
import Users from './pages/Users'
import Orders from './pages/Orders'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: 'speedometer2' },
  { to: '/explore', label: 'Explore', icon: 'cart3' },
  { to: '/items', label: 'Manage Items', icon: 'box-seam', admin: true },
  { to: '/categories', label: 'Manage Categories', icon: 'tags', admin: true },
  { to: '/users', label: 'Manage Users', icon: 'people', admin: true },
  { to: '/orders', label: 'Order History', icon: 'clock-history' },
]

function Layout({ children }) {
  const { user, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  return (
    <>
      <nav className="navbar navbar-expand-xl bg-body-tertiary border-bottom no-print">
        <div className="container-fluid">
          <span className="navbar-brand fw-semibold"><i className="bi bi-receipt me-2 text-warning" />Retail Billing</span>
          <button className="navbar-toggler" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen}
            aria-controls="main-nav" onClick={() => setMenuOpen(!menuOpen)}>
            <span className="navbar-toggler-icon" />
          </button>
          <div id="main-nav" className={`collapse navbar-collapse ${menuOpen ? 'show' : ''}`}>
            <ul className="navbar-nav me-auto">
              {NAV.filter((n) => !n.admin || user.role === 'ADMIN').map((n) => (
                <li className="nav-item" key={n.to}>
                  <NavLink className="nav-link text-nowrap" to={n.to} onClick={() => setMenuOpen(false)}><i className={`bi bi-${n.icon} me-1`} />{n.label}</NavLink>
                </li>
              ))}
            </ul>
            <span className="navbar-text me-3 small">
              <i className="bi bi-person-circle me-1" />{user.name}
              <span className="badge text-bg-secondary ms-2">{user.role}</span>
            </span>
            <button className="btn btn-outline-light btn-sm" onClick={logout}>
              <i className="bi bi-box-arrow-right me-1" />Logout
            </button>
          </div>
        </div>
      </nav>
      <main className="container-fluid py-3">{children}</main>
    </>
  )
}

const page = (el, admin) => <RequireAuth admin={admin}><Layout>{el}</Layout></RequireAuth>

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" toastOptions={{ style: { background: '#2b3035', color: '#fff' } }} />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={page(<Dashboard />)} />
          <Route path="/explore" element={page(<Explore />)} />
          <Route path="/items" element={page(<Items />, true)} />
          <Route path="/categories" element={page(<Categories />, true)} />
          <Route path="/users" element={page(<Users />, true)} />
          <Route path="/orders" element={page(<Orders />)} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
