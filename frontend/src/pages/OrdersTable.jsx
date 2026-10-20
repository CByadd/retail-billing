import { useState } from 'react'
import { dateTime, money } from '../api'
import Receipt from './Receipt'
import { Empty } from '../components'

const STATUS = { COMPLETED: 'success', PENDING: 'warning', FAILED: 'danger' }

export default function OrdersTable({ orders }) {
  const [open, setOpen] = useState(null)
  if (!orders.length) return <Empty icon="receipt">No orders yet</Empty>
  return (
    <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead>
          <tr><th>Order</th><th>Customer</th><th>Items</th><th className="text-end">Total</th><th>Payment</th><th>Status</th><th>Date</th><th /></tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td className="font-monospace small text-nowrap">{o.orderNumber}</td>
              <td className="text-nowrap">{o.customerName}<div className="small text-body-secondary">{o.phone}</div></td>
              <td>{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
              <td className="text-end fw-medium">{money(o.grandTotal)}</td>
              <td>{o.paymentMethod}</td>
              <td><span className={`badge text-bg-${STATUS[o.status]}`}>{o.status.charAt(0) + o.status.slice(1).toLowerCase()}</span></td>
              <td className="small text-nowrap">{dateTime(o.createdAt)}</td>
              <td><button className="btn-icon" onClick={() => setOpen(o)} aria-label={`View receipt ${o.orderNumber}`} title="Receipt">
                <i className="bi bi-receipt" /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <Receipt order={open} onClose={() => setOpen(null)} />
    </div>
  )
}
