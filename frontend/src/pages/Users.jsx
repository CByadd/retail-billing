import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api, dateTime, errorMessage } from '../api'
import { useAuth } from '../auth'
import { SkeletonRows } from '../components'

const EMPTY = { name: '', email: '', password: '', role: 'USER' }

export default function Users() {
  const { user: me } = useAuth()
  const [list, setList] = useState(null) // null while loading
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)

  const load = () => api.get('/admin/users').then((r) => setList(r.data)).catch((e) => toast.error(errorMessage(e)))
  useEffect(() => { load() }, [])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.post('/admin/users', form)
      toast.success('User created')
      setForm(EMPTY)
      load()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (u) => {
    if (!confirm(`Delete user ${u.email}?`)) return
    try {
      await api.delete(`/admin/users/${u.id}`)
      toast.success('User deleted')
      load()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div className="row g-3">
      <div className="col-lg-4">
        <form className="card" onSubmit={submit}>
          <div className="card-header">Add user</div>
          <div className="card-body">
            <label className="form-label" htmlFor="u-name">Name</label>
            <input id="u-name" className="form-control mb-3" required maxLength={100}
              value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <label className="form-label" htmlFor="u-email">Email</label>
            <input id="u-email" type="email" className="form-control mb-3" required autoComplete="off"
              value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <label className="form-label" htmlFor="u-pass">Password</label>
            <input id="u-pass" type="password" className="form-control mb-3" required minLength={8} maxLength={72}
              autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <label className="form-label" htmlFor="u-role">Role</label>
            <select id="u-role" className="form-select mb-3" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="USER">Cashier (USER)</option>
              <option value="ADMIN">Administrator (ADMIN)</option>
            </select>
            <button className="btn btn-primary w-100" disabled={busy}>Save user</button>
          </div>
        </form>
      </div>
      <div className="col-lg-8">
        <div className="card">
          {list === null && <SkeletonRows rows={4} />}
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th><th /></tr></thead>
              <tbody>
                {(list ?? []).map((u) => (
                  <tr key={u.id}>
                    <td className="text-nowrap"><span className="avatar me-2" style={{ width: 28, height: 28, fontSize: '.8rem' }}>{u.name.charAt(0).toUpperCase()}</span>{u.name}</td>
                    <td>{u.email}</td>
                    <td><span className={`badge text-bg-${u.role === 'ADMIN' ? 'primary' : 'secondary'}`}>{u.role === 'ADMIN' ? 'Admin' : 'Cashier'}</span></td>
                    <td className="small">{dateTime(u.createdAt)}</td>
                    <td className="text-end">
                      {u.email !== me.email && (
                        <button className="btn-icon danger" onClick={() => remove(u)} aria-label={`Delete ${u.email}`} title="Delete">
                          <i className="bi bi-trash" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
