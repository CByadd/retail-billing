import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api, errorMessage, money } from '../api'
import { Empty, SearchBar, SkeletonRows, Thumb } from '../components'

const EMPTY = { name: '', description: '', price: '', stock: '', code: '', categoryId: '' }
const LOW_STOCK = 5

export default function Items() {
  const [items, setItems] = useState(null) // null while loading
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [editing, setEditing] = useState(null)
  const [image, setImage] = useState(null)
  const [fileKey, setFileKey] = useState(0)
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => Promise.all([api.get('/items'), api.get('/categories')])
    .then(([i, c]) => { setItems(i.data); setCategories(c.data) })
    .catch((e) => toast.error(errorMessage(e)))
  useEffect(() => { load() }, [])

  const reset = () => {
    setForm(EMPTY)
    setEditing(null)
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
      await (editing ? api.put(`/items/${editing}`, body) : api.post('/items', body))
      toast.success(editing ? 'Item updated' : 'Item added')
      reset()
      load()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const edit = (i) => {
    setEditing(i.id)
    setForm({ name: i.name, description: i.description || '', price: i.price, stock: i.stock, code: i.code || '', categoryId: i.categoryId })
    setImage(null)
    setFileKey((k) => k + 1)
  }

  const remove = async (i) => {
    if (!confirm(`Delete item "${i.name}"?`)) return
    try {
      await api.delete(`/items/${i.id}`)
      toast.success('Item deleted')
      if (editing === i.id) reset()
      load()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const colorOf = Object.fromEntries(categories.map((c) => [c.id, c.bgColor]))
  const q = search.trim().toLowerCase()
  const visible = (items ?? []).filter((i) => i.name.toLowerCase().includes(q) || i.categoryName.toLowerCase().includes(q) || i.code?.toLowerCase().includes(q))

  return (
    <div className="row g-3">
      <div className="col-lg-4">
        <form className="card" onSubmit={submit}>
          <div className="card-header">
            {editing ? 'Edit item' : 'Add item'}
          </div>
          <div className="card-body">
            {!categories.length && <div className="alert alert-info small">Create a category first.</div>}
            <label className="form-label" htmlFor="i-cat">Category</label>
            <select id="i-cat" className="form-select mb-3" required value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
              <option value="">Select category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <label className="form-label" htmlFor="i-name">Name</label>
            <input id="i-name" className="form-control mb-3" required maxLength={100}
              value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <label className="form-label" htmlFor="i-price">Price (₹)</label>
            <input id="i-price" type="number" min="0.01" step="0.01" className="form-control mb-3" required
              value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            <label className="form-label" htmlFor="i-stock">Stock (units)</label>
            <input id="i-stock" type="number" min="0" max="1000000" step="1" className="form-control mb-3" required
              value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
            <label className="form-label" htmlFor="i-code">Barcode / code <small className="text-body-secondary">(optional, scan or type)</small></label>
            {/* Scanners send Enter after the code; don't let that submit the form half-filled. */}
            <input id="i-code" className="form-control mb-3" maxLength={64} pattern="[A-Za-z0-9._\-]*" autoComplete="off"
              title="Letters, digits, dot, dash or underscore" value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.trim() })}
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} />
            <label className="form-label" htmlFor="i-desc">Description</label>
            <textarea id="i-desc" className="form-control mb-3" rows={2} maxLength={500}
              value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <label className="form-label" htmlFor="i-image">Image {editing && <small className="text-body-secondary">(leave empty to keep)</small>}</label>
            <input key={fileKey} id="i-image" type="file" className="form-control mb-3" accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(e) => setImage(e.target.files[0] || null)} />
            <div className="d-flex gap-2">
              {editing && <button type="button" className="btn btn-text" onClick={reset}>Cancel</button>}
              <button className="btn btn-primary flex-grow-1" disabled={busy}>{editing ? 'Update item' : 'Save item'}</button>
            </div>
          </div>
        </form>
      </div>
      <div className="col-lg-8">
        <SearchBar value={search} onChange={setSearch} label="Search by item, category or code" />
        <div className="card">{items === null ? <SkeletonRows avatar rows={6} /> : <ul className="list-group list-group-flush rounded-4">
          {visible.map((i) => (
            <li className="list-group-item d-flex align-items-center gap-3" key={i.id}>
              <Thumb src={i.imageUrl} name={i.name} color={colorOf[i.categoryId]} />
              <div className="flex-grow-1">
                <div className="fw-medium">{i.name}</div>
                <small className="text-body-secondary">{i.categoryName}{i.code && <> · <span className="font-monospace">{i.code}</span></>}</small>
              </div>
              <span className={`badge text-bg-${i.stock === 0 ? 'danger' : i.stock <= LOW_STOCK ? 'warning' : 'secondary'}`}>
                {i.stock === 0 ? 'Out of stock' : `${i.stock} in stock`}
              </span>
              <span className="price text-nowrap">{money(i.price)}</span>
              <button className="btn-icon" onClick={() => edit(i)} aria-label={`Edit ${i.name}`} title="Edit"><i className="bi bi-pencil" /></button>
              <button className="btn-icon danger" onClick={() => remove(i)} aria-label={`Delete ${i.name}`} title="Delete"><i className="bi bi-trash" /></button>
            </li>
          ))}
          {!visible.length && <li className="list-group-item"><Empty icon="box-seam">No items</Empty></li>}
        </ul>}</div>
      </div>
    </div>
  )
}
