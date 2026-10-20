import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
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
  { to: '/dashboard', label: 'Dashboard', icon: 'grid-1x2' },
  { to: '/explore', label: 'New bill', icon: 'receipt' },
  { to: '/orders', label: 'Order history', icon: 'clock-history' },
  { to: '/items', label: 'Items', icon: 'box-seam', admin: true },
  { to: '/categories', label: 'Categories', icon: 'tags', admin: true },
  { to: '/users', label: 'Users', icon: 'people', admin: true },
]

function Layout({ children }) {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const links = NAV.filter((n) => !n.admin || user.role === 'ADMIN')
  const link = (n) => (
    <NavLink key={n.to} to={n.to} onClick={() => setDrawerOpen(false)}>
      <i className={`bi bi-${n.icon}`} />{n.label}
    </NavLink>
  )

  return (
    <>
      <header className="app-bar no-print">
        <button className="btn-icon d-lg-none" aria-label="Main menu" aria-expanded={drawerOpen} aria-controls="drawer"
          onClick={() => setDrawerOpen(!drawerOpen)}>
          <i className="bi bi-list" />
        </button>
        <span className="app-title"><span className="app-logo"><i className="bi bi-receipt" /></span>Retail Billing</span>
        <div className="ms-auto d-flex align-items-center gap-2">
          <span className="d-none d-sm-inline small text-body-secondary text-end lh-sm">
            {user.name}<br /><span className="badge text-bg-primary">{user.role === 'ADMIN' ? 'Admin' : 'Cashier'}</span>
          </span>
          <span className="avatar" title={user.email}>{user.name.charAt(0).toUpperCase()}</span>
          <button className="btn-icon" onClick={logout} aria-label="Sign out" title="Sign out">
            <i className="bi bi-box-arrow-right" />
          </button>
        </div>
      </header>
      <div className="app-shell">
        <nav id="drawer" className={`drawer no-print ${drawerOpen ? 'open' : ''}`} aria-label="Main">
          {links.filter((n) => !n.admin).map(link)}
          {user.role === 'ADMIN' && <div className="drawer-label">Manage</div>}
          {links.filter((n) => n.admin).map(link)}
        </nav>
        {drawerOpen && <div className="scrim d-lg-none" onClick={() => setDrawerOpen(false)} />}
        <main className="content">
          <h1 className="page-title">{NAV.find((n) => n.to === pathname)?.label}</h1>
          {children}
        </main>
      </div>
    </>
  )
}

const page = (el, admin) => <RequireAuth admin={admin}><Layout>{el}</Layout></RequireAuth>

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        {/* Material snackbar style */}
        <Toaster position="bottom-center" toastOptions={{ style: { background: '#303030', color: '#f2f2f2', borderRadius: 8 } }} />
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
