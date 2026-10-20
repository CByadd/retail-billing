import { useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { api, errorMessage, money } from '../api'
import Receipt from './Receipt'
import { Empty, SearchBar, Thumb } from '../components'

const EMPTY_CUSTOMER = { customerName: '', phone: '' }

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.onload = resolve
    s.onerror = () => reject(new Error('Could not load Razorpay'))
    document.body.appendChild(s)
  })
}

export default function Explore() {
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [config, setConfig] = useState({ upiEnabled: false, taxRate: 0 })
  const [categoryId, setCategoryId] = useState(null)
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState([]) // [{item, quantity}]
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER)
  const [payment, setPayment] = useState('CASH')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState(null)
  const cartRef = useRef(null)
  const [cartVisible, setCartVisible] = useState(true)

  useEffect(() => {
    const io = new IntersectionObserver((entries) => setCartVisible(entries.at(-1).isIntersecting))
    io.observe(cartRef.current)
    return () => io.disconnect()
  }, [])

  const loadItems = () => api.get('/items').then((r) => setItems(r.data)).catch((e) => toast.error(errorMessage(e)))

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/items'), api.get('/config')])
      .then(([c, i, cfg]) => { setCategories(c.data); setItems(i.data); setConfig(cfg.data) })
      .catch((e) => toast.error(errorMessage(e)))
  }, [])

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((i) => (!categoryId || i.categoryId === categoryId) && (!q || i.name.toLowerCase().includes(q)))
  }, [items, categoryId, search])

  // Display estimate only; the server recomputes every amount from its own prices.
  const subtotal = cart.reduce((s, l) => s + l.item.price * l.quantity, 0)
  const tax = Math.round(subtotal * config.taxRate * 100) / 100
  const total = subtotal + tax

  // Client-side cap for quick feedback; the server enforces stock atomically.
  const inCart = (id) => cart.find((l) => l.item.id === id)?.quantity || 0
  const add = (item) => {
    if (inCart(item.id) >= item.stock) return toast.error(item.stock ? `Only ${item.stock} in stock` : 'Out of stock')
    setCart((c) => c.some((l) => l.item.id === item.id)
      ? c.map((l) => (l.item.id === item.id ? { ...l, quantity: l.quantity + 1 } : l))
      : [...c, { item, quantity: 1 }])
  }
  const change = (id, delta) => {
    const line = cart.find((l) => l.item.id === id)
    if (delta > 0) return add(line.item)
    setCart((c) => c
      .map((l) => (l.item.id === id ? { ...l, quantity: l.quantity + delta } : l))
      .filter((l) => l.quantity > 0))
  }

  const finish = (order) => {
    loadItems()
    setReceipt(order)
    setCart([])
    setCustomer(EMPTY_CUSTOMER)
    toast.success(`Order ${order.orderNumber} completed`)
  }

  const placeOrder = async (e) => {
    e.preventDefault()
    if (!cart.length) return toast.error('Cart is empty')
    setBusy(true)
    try {
      const { data: order } = await api.post('/orders', {
        ...customer,
        paymentMethod: payment,
        items: cart.map((l) => ({ itemId: l.item.id, quantity: l.quantity })),
      })
      if (order.paymentMethod === 'CASH') return finish(order)

      await loadRazorpay()
      await new Promise((resolve) => {
        const rzp = new window.Razorpay({
          key: config.razorpayKeyId,
          order_id: order.razorpayOrderId,
          amount: Math.round(order.grandTotal * 100),
          currency: 'INR',
          name: 'Retail Billing',
          description: order.orderNumber,
          prefill: { name: order.customerName, contact: order.phone },
          theme: { color: '#0b57d0' },
          handler: async (res) => {
            try {
              const { data } = await api.post(`/orders/${order.id}/payment`, {
                razorpayOrderId: res.razorpay_order_id,
                razorpayPaymentId: res.razorpay_payment_id,
                razorpaySignature: res.razorpay_signature,
              })
              finish(data)
            } catch (err) {
              toast.error(errorMessage(err))
            }
            resolve()
          },
          modal: {
            ondismiss: () => {
              api.post(`/orders/${order.id}/cancel`).catch(() => {})
              toast.error('Payment cancelled')
              resolve()
            },
          },
        })
        rzp.on('payment.failed', (r) => toast.error(r.error?.description || 'Payment failed'))
        rzp.open()
      })
    } catch (err) {
      toast.error(err.response ? errorMessage(err) : err.message)
      loadItems() // stock may have changed (e.g. 409 from another till) or been returned on cancel
    } finally {
      setBusy(false)
    }
  }

  const colorOf = Object.fromEntries(categories.map((c) => [c.id, c.bgColor]))

  return (
    <div className="row g-3">
      <div className="col-lg-7 col-xl-8">
        <SearchBar value={search} onChange={setSearch} label="Search items" />
        <div className="chips" role="group" aria-label="Filter by category">
          <Chip label="All" count={items.length} active={!categoryId} onClick={() => setCategoryId(null)} />
          {categories.map((c) => (
            <Chip key={c.id} label={c.name} count={c.itemCount} color={c.bgColor}
              active={categoryId === c.id} onClick={() => setCategoryId(c.id)} />
          ))}
        </div>
        <div className="row row-cols-2 row-cols-md-3 row-cols-xl-4 g-3">
          {visible.map((i) => (
            <div className="col" key={i.id}>
              <div className={`card item-card h-100 ${i.stock === 0 ? 'sold-out' : ''}`} role="button" tabIndex={0}
                aria-label={`Add ${i.name}, ${money(i.price)}, ${i.stock} in stock`}
                onClick={() => add(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), add(i))}>
                <Thumb src={i.imageUrl} name={i.name} color={colorOf[i.categoryId]} className="tile" />
                <div className="pt-2 px-1">
                  <div className="item-name" title={i.name}>{i.name}</div>
                  <div className="d-flex justify-content-between align-items-center mt-1">
                    <span className="price">{money(i.price)}</span>
                    {i.stock === 0 ? <span className="badge text-bg-danger">Sold out</span>
                      : i.stock <= 5 ? <span className="badge text-bg-warning">{i.stock} left</span>
                      : <small className="text-body-secondary">{i.stock} left</small>}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        {!visible.length && <Empty icon="search">No items match</Empty>}
      </div>

      <div className="col-lg-5 col-xl-4">
        <form id="cart" ref={cartRef} className="card cart-panel" onSubmit={placeOrder}>
          <div className="card-header">Customer</div>
          <div className="card-body pb-1">
            <input className="form-control mb-2" placeholder="Customer name" aria-label="Customer name" required maxLength={100}
              value={customer.customerName} onChange={(e) => setCustomer({ ...customer, customerName: e.target.value })} />
            <input className="form-control mb-2" placeholder="Mobile number" aria-label="Mobile number" required type="tel"
              pattern="+?[0-9 -]{7,19}" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} />
          </div>
          <div className="card-header border-top d-flex justify-content-between">
            Cart<span className="text-body-secondary fw-normal">{cart.reduce((n, l) => n + l.quantity, 0)} items</span>
          </div>
          <ul className="list-group list-group-flush cart-lines">
            {cart.map(({ item, quantity }) => (
              <li className="list-group-item d-flex align-items-center gap-2 py-2" key={item.id}>
                <div className="flex-grow-1" style={{ minWidth: 0 }}>
                  <div className="item-name">{item.name}</div>
                  <div className="small text-body-secondary">{money(item.price * quantity)}</div>
                </div>
                <div className="qty">
                  <button type="button" className="btn-icon sm" onClick={() => change(item.id, -1)} aria-label={`Decrease ${item.name}`}>
                    <i className="bi bi-dash" />
                  </button>
                  <span aria-label="Quantity">{quantity}</span>
                  <button type="button" className="btn-icon sm" onClick={() => change(item.id, 1)} aria-label={`Increase ${item.name}`}>
                    <i className="bi bi-plus" />
                  </button>
                </div>
              </li>
            ))}
            {!cart.length && <li className="list-group-item"><Empty icon="cart">Tap an item to add it</Empty></li>}
          </ul>
          <div className="card-body border-top">
            <div className="d-flex justify-content-between text-body-secondary"><span>Subtotal</span><span>{money(subtotal)}</span></div>
            <div className="d-flex justify-content-between text-body-secondary"><span>Tax ({(config.taxRate * 100).toFixed(1)}%)</span><span>{money(tax)}</span></div>
            <div className="d-flex justify-content-between total-row mt-1"><span>Total</span><span>{money(total)}</span></div>
            <div className="segmented my-3" role="radiogroup" aria-label="Payment method">
              <input type="radio" className="visually-hidden" name="pay" id="pay-cash" checked={payment === 'CASH'} onChange={() => setPayment('CASH')} />
              <label htmlFor="pay-cash">{payment === 'CASH' && <i className="bi bi-check2 me-1" />}Cash</label>
              <input type="radio" className="visually-hidden" name="pay" id="pay-upi" checked={payment === 'UPI'} disabled={!config.upiEnabled}
                onChange={() => setPayment('UPI')} />
              <label htmlFor="pay-upi" title={config.upiEnabled ? '' : 'Add Razorpay keys to enable UPI'}>
                {payment === 'UPI' && <i className="bi bi-check2 me-1" />}UPI
              </label>
            </div>
            <button className="btn btn-primary w-100" disabled={busy || !cart.length}>
              {busy ? <span className="spinner-border spinner-border-sm" /> : <>Charge {money(total)}</>}
            </button>
          </div>
        </form>
      </div>
      {cart.length > 0 && !cartVisible && (
        // Phones: cart sits below the item grid, so give a shortcut to it.
        <div className="d-lg-none position-fixed bottom-0 start-0 end-0 p-3" style={{ zIndex: 1020 }}>
          <a href="#cart" className="btn btn-primary w-100 shadow">
            <i className="bi bi-cart3 me-2" />View cart ({cart.reduce((n, l) => n + l.quantity, 0)}) · {money(total)}
          </a>
        </div>
      )}
      <Receipt order={receipt} onClose={() => setReceipt(null)} />
    </div>
  )
}

function Chip({ label, count, color, active, onClick }) {
  return (
    <button type="button" className={`chip ${active ? 'active' : ''}`} onClick={onClick} aria-pressed={active}>
      {active ? <i className="bi bi-check2" /> : color && <span className="dot" style={{ background: color }} />}
      {label}<span className="count">{count}</span>
    </button>
  )
}
