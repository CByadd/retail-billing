import { useState } from 'react'
import { dateTime, money } from '../api'
import Receipt from './Receipt'

const STATUS = { COMPLETED: 'success', PENDING: 'warning', FAILED: 'danger' }

export default function OrdersTable({ orders }) {
  const [open, setOpen] = useState(null)
  if (!orders.length) return <p className="text-body-secondary text-center p-4 mb-0">No orders yet</p>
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
              <td>{o.customerName}<div className="small text-body-secondary">{o.phone}</div></td>
              <td>{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
              <td className="text-end">{money(o.grandTotal)}</td>
              <td>{o.paymentMethod}</td>
              <td><span className={`badge text-bg-${STATUS[o.status]}`}>{o.status}</span></td>
              <td className="small">{dateTime(o.createdAt)}</td>
              <td><button className="btn btn-sm btn-outline-light" onClick={() => setOpen(o)} aria-label={`View receipt ${o.orderNumber}`}>
                <i className="bi bi-receipt" /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <Receipt order={open} onClose={() => setOpen(null)} />
    </div>
  )
}
