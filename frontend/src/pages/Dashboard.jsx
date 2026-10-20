import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { api, errorMessage, money } from '../api'
import OrdersTable from './OrdersTable'
import { Skeleton, SkeletonRows } from '../components'

export default function Dashboard() {
  const [data, setData] = useState(null)

  useEffect(() => {
    api.get('/dashboard').then((r) => setData(r.data)).catch((e) => toast.error(errorMessage(e)))
  }, [])

  if (!data) return (
    <div role="status" aria-label="Loading dashboard">
      <div className="row g-3 mb-4">
        {[0, 1, 2].map((i) => (
          <div className="col-sm-6 col-lg-4" key={i}>
            <div className="card"><div className="card-body d-flex align-items-center gap-3">
              <Skeleton width={48} height={48} style={{ borderRadius: '50%', flexShrink: 0 }} />
              <div className="flex-grow-1"><Skeleton width="50%" height={12} className="mb-2" /><Skeleton width="70%" height={26} /></div>
            </div></div>
          </div>
        ))}
      </div>
      <div className="card"><SkeletonRows rows={5} /></div>
    </div>
  )

  return (
    <>
      <div className="row g-3 mb-4">
        <Stat icon="currency-rupee" bg="#e6f4ea" fg="#137333" label="Today's sales" value={money(data.todaySales)} />
        <Stat icon="bag-check" bg="#d3e3fd" fg="#0b57d0" label="Today's orders" value={data.todayOrders} />
        <div className="col-sm-12 col-lg-4">
          <Link to="/explore" className="card h-100 text-decoration-none">
            <div className="card-body d-flex align-items-center gap-3">
              <span className="stat-icon" style={{ background: '#0b57d0', color: '#fff' }}><i className="bi bi-plus-lg" /></span>
              <div>
                <div className="fw-medium text-body">New bill</div>
                <div className="small text-body-secondary">Start billing a customer</div>
              </div>
            </div>
          </Link>
        </div>
      </div>
      <div className="card">
        <div className="card-header d-flex justify-content-between align-items-center">
          Recent orders
          <Link to="/orders" className="btn btn-text btn-sm">View all</Link>
        </div>
        <OrdersTable orders={data.recentOrders} />
      </div>
    </>
  )
}

function Stat({ icon, bg, fg, label, value }) {
  return (
    <div className="col-sm-6 col-lg-4">
      <div className="card h-100">
        <div className="card-body d-flex align-items-center gap-3">
          <span className="stat-icon" style={{ background: bg, color: fg }}><i className={`bi bi-${icon}`} /></span>
          <div>
            <div className="text-body-secondary small">{label}</div>
            <div className="stat-value">{value}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
