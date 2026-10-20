import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api, errorMessage } from '../api'

const EMPTY = { name: '', description: '', bgColor: '#1e88e5' }

export default function Categories() {
  const [list, setList] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [image, setImage] = useState(null)
  const [editing, setEditing] = useState(null)
  const [fileKey, setFileKey] = useState(0)
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api.get('/categories').then((r) => setList(r.data)).catch((e) => toast.error(errorMessage(e)))
  useEffect(() => { load() }, [])

  const reset = () => {
    setForm(EMPTY)
    setEditing(null)
    setImage(null)
    setFileKey((k) => k + 1)
  }

  const edit = (c) => {
    setEditing(c.id)
    setForm({ name: c.name, description: c.description || '', bgColor: c.bgColor })
    setImage(null)
    setFileKey((k) => k + 1)
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const body = new FormData()
    Object.entries(form).forEach(([k, v]) => body.append(k, v))
    if (image) body.append('image', image)
    try {
      await (editing ? api.put(`/categories/${editing}`, body) : api.post('/categories', body))
      toast.success(editing ? 'Category updated' : 'Category added')
      reset()
      load()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (c) => {
    if (!confirm(`Delete category "${c.name}"?`)) return
    try {
      await api.delete(`/categories/${c.id}`)
      toast.success('Category deleted')
      if (editing === c.id) reset()
      load()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const visible = list.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()))

  return (
    <div className="row g-3">
      <div className="col-lg-4">
        <form className="card" onSubmit={submit}>
          <div className="card-header">
            <i className={`bi bi-${editing ? 'pencil' : 'plus-circle'} me-2`} />{editing ? 'Edit category' : 'Add category'}
          </div>
          <div className="card-body">
            <label className="form-label" htmlFor="c-name">Name</label>
            <input id="c-name" className="form-control mb-3" required maxLength={100}
              value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <label className="form-label" htmlFor="c-desc">Description</label>
            <textarea id="c-desc" className="form-control mb-3" rows={2} maxLength={500}
              value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <label className="form-label" htmlFor="c-color">Background colour</label>
            <input id="c-color" type="color" className="form-control form-control-color mb-3"
              value={form.bgColor} onChange={(e) => setForm({ ...form, bgColor: e.target.value })} />
            <label className="form-label" htmlFor="c-image">Image {editing && <small className="text-body-secondary">(leave empty to keep)</small>}</label>
            <input key={fileKey} id="c-image" type="file" className="form-control mb-3" accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => setImage(e.target.files[0] || null)} />
            <div className="d-flex gap-2">
              {editing && <button type="button" className="btn btn-secondary" onClick={reset}>Cancel</button>}
              <button className="btn btn-warning flex-grow-1" disabled={busy}>{editing ? 'Update category' : 'Save category'}</button>
            </div>
          </div>
        </form>
      </div>
      <div className="col-lg-8">
        <div className="input-group mb-3">
          <span className="input-group-text"><i className="bi bi-search" /></span>
          <input className="form-control" placeholder="Search categories" aria-label="Search categories"
            value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="row row-cols-1 row-cols-md-2 g-3">
          {visible.map((c) => (
            <div className="col" key={c.id}>
              <div className="card text-white h-100" style={{ background: c.bgColor }}>
                <div className="card-body d-flex align-items-center gap-3">
                  {c.imageUrl ? <img src={c.imageUrl} alt="" className="thumb" /> : <div className="thumb" />}
                  <div className="flex-grow-1">
                    <div className="fw-semibold">{c.name}</div>
                    <small>{c.itemCount} items</small>
                  </div>
                  <button className="btn btn-sm btn-light" onClick={() => edit(c)} aria-label={`Edit ${c.name}`}>
                    <i className="bi bi-pencil" />
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => remove(c)} aria-label={`Delete ${c.name}`}>
                    <i className="bi bi-trash" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {!visible.length && <p className="text-body-secondary">No categories</p>}
        </div>
      </div>
    </div>
  )
}
