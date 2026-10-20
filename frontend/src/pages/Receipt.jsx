import { createPortal } from 'react-dom'
import { dateTime, money } from '../api'

/** Modal receipt; rendered on <body> so printing shows only the receipt. */
export default function Receipt({ order, onClose }) {
  if (!order) return null
  return createPortal(
    <>
      <div className="modal-backdrop show" />
      <div className="modal d-block receipt-modal" role="dialog" aria-modal="true" aria-label="Order receipt"
        onKeyDown={(e) => e.key === 'Escape' && onClose()}>
        <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-body">
              <div className="text-center mb-3">
                <h2 className="h5 mb-0">Retail Billing</h2>
                <small>Tax invoice</small>
              </div>
              <div className="d-flex justify-content-between small"><span>Order</span><b>{order.orderNumber}</b></div>
              <div className="d-flex justify-content-between small"><span>Date</span><span>{dateTime(order.createdAt)}</span></div>
              <div className="d-flex justify-content-between small"><span>Customer</span><span>{order.customerName}</span></div>
              <div className="d-flex justify-content-between small mb-2"><span>Phone</span><span>{order.phone}</span></div>
              <table className="table table-sm mb-2">
                <thead><tr><th>Item</th><th className="text-end">Qty</th><th className="text-end">Amount</th></tr></thead>
                <tbody>
                  {order.items.map((i) => (
                    <tr key={i.itemId ?? i.name}>
                      <td>{i.name}<div className="small text-body-secondary">{money(i.price)} each</div></td>
                      <td className="text-end">{i.quantity}</td>
                      <td className="text-end">{money(i.price * i.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="d-flex justify-content-between"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
              <div className="d-flex justify-content-between"><span>Tax</span><span>{money(order.tax)}</span></div>
              <div className="d-flex justify-content-between fw-bold fs-5 border-top mt-1 pt-1">
                <span>Total</span><span>{money(order.grandTotal)}</span>
              </div>
              <div className="small mt-2">
                Paid via <b>{order.paymentMethod}</b> · {order.status}
                {order.razorpayPaymentId && <div>Payment ID: {order.razorpayPaymentId}</div>}
              </div>
              <p className="text-center small mt-3 mb-0">Thank you for shopping with us!</p>
            </div>
            <div className="modal-footer no-print border-0 pt-0">
              <button className="btn btn-text" onClick={onClose} autoFocus>Close</button>
              <button className="btn btn-primary" onClick={() => window.print()}>
                <i className="bi bi-printer me-1" />Print
              </button>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  )
}
