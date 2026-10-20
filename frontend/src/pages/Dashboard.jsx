import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api, errorMessage, money } from '../api'
import OrdersTable from './OrdersTable'

export default function Dashboard() {
  const [data, setData] = useState(null)

  useEffect(() => {
    api.get('/dashboard').then((r) => setData(r.data)).catch((e) => toast.error(errorMessage(e)))
  }, [])

  if (!data) return <div className="text-center p-5"><span className="spinner-border" /></div>

  return (
    <>
      <div className="row g-3 mb-4">
        <Stat icon="currency-rupee" color="success" label="Today's sales" value={money(data.todaySales)} />
        <Stat icon="cart-check" color="warning" label="Today's orders" value={data.todayOrders} />
      </div>
      <div className="card">
        <div className="card-header"><i className="bi bi-clock-history me-2" />Recent orders</div>
        <OrdersTable orders={data.recentOrders} />
      </div>
    </>
  )
}

function Stat({ icon, color, label, value }) {
  return (
    <div className="col-sm-6 col-lg-4">
      <div className="card stat-card h-100">
        <div className="card-body d-flex align-items-center gap-3">
          <i className={`bi bi-${icon} text-${color}`} />
          <div>
            <div className="text-body-secondary small">{label}</div>
            <div className="fs-3 fw-semibold">{value}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
