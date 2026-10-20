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

export function Skeleton({ width = '100%', height = 16, className = '', style }) {
  return <span className={`skeleton ${className}`} style={{ width, height, ...style }} aria-hidden="true" />
}

/** Placeholder rows for lists and tables while data loads. */
export function SkeletonRows({ rows = 5, avatar = false }) {
  return (
    <div className="p-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="d-flex align-items-center gap-3 py-2">
          {avatar && <Skeleton width={48} height={48} style={{ borderRadius: 12, flexShrink: 0 }} />}
          <div className="flex-grow-1">
            <Skeleton width={`${55 - (i % 3) * 10}%`} height={14} className="mb-2" />
            <Skeleton width={`${30 + (i % 2) * 10}%`} height={12} />
          </div>
          <Skeleton width={64} height={14} />
        </div>
      ))}
    </div>
  )
}

export function Empty({ icon, children }) {
  return <div className="empty"><i className={`bi bi-${icon}`} />{children}</div>
}
