/** Product/category picture, or a Google-style letter tile tinted with the category colour. */
export function Thumb({ src, name, color = '#0b57d0', className = 'thumb' }) {
  if (src) return <img src={src} alt="" className={className} />
  return (
    <span className={`${className} letter`} style={{ background: `${color}1f`, color }} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  )
}

export function SearchBar({ value, onChange, label }) {
  return (
    <div className="search-bar mb-3">
      <i className="bi bi-search" />
      <input placeholder={label} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
      {value && (
        <button type="button" className="btn-icon sm" onClick={() => onChange('')} aria-label="Clear search">
          <i className="bi bi-x-lg" />
        </button>
      )}
    </div>
  )
}

export function Empty({ icon, children }) {
  return <div className="empty"><i className={`bi bi-${icon}`} />{children}</div>
}
