import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../auth'
import { errorMessage } from '../api'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/dashboard" replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const u = await login(form.email, form.password)
      toast.success(`Welcome, ${u.name}`)
      navigate(u.role === 'ADMIN' ? '/dashboard' : '/explore')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="signin">
      <form className="signin-card" onSubmit={submit}>
        <span className="app-logo" style={{ width: 48, height: 48, fontSize: '1.5rem', borderRadius: 14 }}>
          <i className="bi bi-receipt" />
        </span>
        <h1>Sign in</h1>
        <p className="text-body-secondary mb-4">to continue to Retail Billing</p>
        <label className="form-label" htmlFor="email">Email</label>
        <input id="email" type="email" className="form-control mb-3" required autoComplete="username" autoFocus
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <label className="form-label" htmlFor="password">Password</label>
        <input id="password" type={showPassword ? 'text' : 'password'} className="form-control mb-2" required
          autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <div className="form-check mb-4">
          <input id="show" type="checkbox" className="form-check-input" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
          <label className="form-check-label small" htmlFor="show">Show password</label>
        </div>
        <div className="d-flex justify-content-end">
          <button className="btn btn-primary" disabled={busy}>
            {busy ? <span className="spinner-border spinner-border-sm" /> : 'Next'}
          </button>
        </div>
      </form>
    </div>
  )
}
