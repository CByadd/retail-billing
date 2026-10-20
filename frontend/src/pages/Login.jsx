import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '../auth'
import { errorMessage } from '../api'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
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
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <form className="card shadow p-4" style={{ width: '100%', maxWidth: 400 }} onSubmit={submit}>
        <h1 className="h4 text-center mb-1"><i className="bi bi-receipt text-warning me-2" />Retail Billing</h1>
        <p className="text-center text-body-secondary mb-4">Sign in to continue</p>
        <label className="form-label" htmlFor="email">Email</label>
        <input id="email" type="email" className="form-control mb-3" required autoComplete="username"
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <label className="form-label" htmlFor="password">Password</label>
        <input id="password" type="password" className="form-control mb-4" required autoComplete="current-password"
          value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <button className="btn btn-warning w-100" disabled={busy}>
          {busy ? <span className="spinner-border spinner-border-sm" /> : 'Sign in'}
        </button>
      </form>
    </div>
  )
}
