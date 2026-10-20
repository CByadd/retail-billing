import { useEffect, useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { api, errorMessage, money } from '../api'
import Receipt from './Receipt'
import { Empty, Skeleton, Thumb } from '../components'

const EMPTY_CUSTOMER = { customerName: '', phone: '' }
// "3*milk", "3 x milk" or "3×8901234567890" adds 3 at once
const QTY_PREFIX = /^(\d{1,4})\s*[*x×]\s*(.+)$/i
// Desktop tills keep the cursor in search; on phones that would pop the keyboard up constantly.
const finePointer = typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches

/** Exact, then round-up note amounts at or above the total. */
const quickAmounts = (t) => [...new Set([Math.ceil(t), ...[100, 200, 500, 2000].map((s) => Math.ceil(t / s) * s)])]
  .filter((a) => a >= t).sort((a, b) => a - b).slice(0, 4)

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
  const [items, setItems] = useState(null) // null while loading
  const [config, setConfig] = useState({ upiEnabled: false, taxRate: 0 })
  const [categoryId, setCategoryId] = useState(null)
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState([]) // [{item, quantity}], newest first
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER)
  const [payment, setPayment] = useState('CASH')
  const [received, setReceived] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState(null)
  const [lastAdded, setLastAdded] = useState(null) // {id, n}: n changes to replay the highlight
  const [active, setActive] = useState(-1) // keyboard-highlighted result; -1 = none
  const cartRef = useRef(null)
  const searchRef = useRef(null)
  const [cartVisible, setCartVisible] = useState(true)

  const focusSearch = () => finePointer && searchRef.current?.focus()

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
    focusSearch()
  }, [])

  // Global shortcuts: F2 or "/" = search, F9 or Ctrl+Enter = charge
  useEffect(() => {
    const onKey = (e) => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)
      if (e.key === 'F2' || (e.key === '/' && !typing)) {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (e.key === 'F8') {
        e.preventDefault()
        document.getElementById('received')?.focus()
      } else if (e.key === 'F9' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
        e.preventDefault()
        cartRef.current?.requestSubmit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const query = useMemo(() => {
    const m = search.trim().match(QTY_PREFIX)
    return { qty: m ? Number(m[1]) : 1, q: (m ? m[2] : search).trim().toLowerCase() }
  }, [search])

  const visible = useMemo(() => {
    if (!items) return []
    const { q } = query
    const list = items.filter((i) => (!categoryId || i.categoryId === categoryId)
      && (!q || i.name.toLowerCase().includes(q) || i.code?.toLowerCase().startsWith(q)))
    if (!q) return list
    const rank = (i) => (i.code?.toLowerCase() === q ? 0 : i.name.toLowerCase().startsWith(q) ? 1 : 2)
    return [...list].sort((a, b) => rank(a) - rank(b))
  }, [items, categoryId, query])

  // Display estimate only; the server recomputes every amount from its own prices.
  const subtotal = cart.reduce((s, l) => s + l.item.price * l.quantity, 0)
  const tax = Math.round(subtotal * config.taxRate * 100) / 100
  const total = subtotal + tax
  const units = cart.reduce((n, l) => n + l.quantity, 0)
  const change = received === '' ? null : Number(received) - total

  // Client-side cap for quick feedback; the server enforces stock atomically.
  const inCart = (id) => cart.find((l) => l.item.id === id)?.quantity || 0
  const add = (item, qty = 1) => {
    const left = item.stock - inCart(item.id)
    if (qty > left) {
      toast.error(left > 0 ? `Only ${left} more ${item.name} in stock` : `${item.name} is out of stock`)
      return false
    }
    setCart((c) => c.some((l) => l.item.id === item.id)
      ? c.map((l) => (l.item.id === item.id ? { ...l, quantity: l.quantity + qty } : l))
      : [{ item, quantity: qty }, ...c])
    setLastAdded((x) => ({ id: item.id, n: (x?.n || 0) + 1 }))
    return true
  }
  const setQty = (id, value) => {
    if (value === '') return // let the cashier clear the box and type a new number
    const n = Math.max(0, Math.floor(Number(value)) || 0)
    const line = cart.find((l) => l.item.id === id)
    if (n > line.item.stock) return toast.error(`Only ${line.item.stock} ${line.item.name} in stock`)
    setCart((c) => (n === 0 ? c.filter((l) => l.item.id !== id) : c.map((l) => (l.item.id === id ? { ...l, quantity: n } : l))))
  }

  // Reset the highlight whenever the result list changes.
  useEffect(() => setActive(-1), [query.q, categoryId])
  const highlighted = query.q ? Math.max(active, 0) : active
  useEffect(() => {
    document.querySelector(`[data-idx="${highlighted}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [highlighted])

  const onSearchKey = (e) => {
    const empty = search === ''
    if (e.key === 'Escape') return (setSearch(''), setActive(-1))
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const step = e.key === 'ArrowDown' ? 1 : -1
      return setActive(Math.min(Math.max(highlighted + step, 0), visible.length - 1))
    }
    // With an empty search box, + / - / Delete act on the most recently added line.
    if (empty && cart.length && ['+', '-', 'Delete'].includes(e.key)) {
      e.preventDefault()
      const { item, quantity } = cart[0]
      return setQty(item.id, e.key === '+' ? quantity + 1 : e.key === '-' ? quantity - 1 : 0)
    }
    if (e.key !== 'Enter' || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    const { qty, q } = query
    // A scanned barcode matches exactly, even outside the selected category.
    const match = (q && items?.find((i) => i.code?.toLowerCase() === q)) || visible[highlighted]
    if (!match) return q && toast.error(`No item matches "${q}"`)
    if (add(match, qty)) setSearch('')
  }

  const clearSale = () => {
    setCart([])
    setCustomer(EMPTY_CUSTOMER)
    setReceived('')
  }

  const finish = (order) => {
    loadItems()
    const cash = order.paymentMethod === 'CASH' && received !== ''
      ? { received: Number(received), change: Number(received) - order.grandTotal } : null
    setReceipt({ ...order, cash })
    clearSale()
  }

  const placeOrder = async (e) => {
    e.preventDefault()
    if (busy || receipt) return
    if (!cart.length) return toast.error('Cart is empty')
    if (change !== null && change < 0) return toast.error(`Cash received is short by ${money(-change)}`)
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
          prefill: { name: order.customerName, contact: order.phone || '' },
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
        <div className="search-bar mb-3">
          <i className="bi bi-upc-scan" />
          <input ref={searchRef} placeholder="Scan barcode or type item name, then Enter" aria-label="Scan or search items"
            value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={onSearchKey} autoComplete="off" />
          {search && (
            <button type="button" className="btn-icon sm" onClick={() => { setSearch(''); focusSearch() }} aria-label="Clear search">
              <i className="bi bi-x-lg" />
            </button>
          )}
        </div>
        {finePointer && (
          <div className="shortcuts" aria-hidden="true">
            <span><kbd>↑</kbd><kbd>↓</kbd> choose</span>
            <span><kbd>Enter</kbd> add</span>
            <span><kbd>3*milk</kbd> add 3</span>
            <span><kbd>+</kbd><kbd>−</kbd><kbd>Del</kbd> last item</span>
            <span><kbd>F8</kbd> cash</span>
            <span><kbd>F9</kbd> charge</span>
            <span><kbd>Esc</kbd> clear</span>
            <span><kbd>F2</kbd> search</span>
          </div>
        )}
        <div className="chips" role="group" aria-label="Filter by category">
          {items === null
            ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} width={110} height={32} style={{ flexShrink: 0 }} />)
            : <>
                <Chip label="All" count={items.length} active={!categoryId} onClick={() => setCategoryId(null)} />
                {categories.map((c) => (
                  <Chip key={c.id} label={c.name} count={c.itemCount} color={c.bgColor}
                    active={categoryId === c.id} onClick={() => setCategoryId(c.id)} />
                ))}
              </>}
        </div>
        <div className="row row-cols-2 row-cols-md-3 row-cols-xl-4 g-3">
          {items === null && Array.from({ length: 8 }, (_, i) => (
            <div className="col" key={i}>
              <div className="card item-card" aria-hidden="true">
                <Skeleton height={112} style={{ borderRadius: 12 }} />
                <Skeleton width="80%" height={14} className="mt-2" />
                <Skeleton width="40%" height={14} className="mt-2" />
              </div>
            </div>
          ))}
          {visible.map((i, idx) => {
            const qtyInCart = inCart(i.id)
            const suggested = idx === highlighted
            return (
              <div className="col" key={i.id} data-idx={idx}>
                <div className={`card item-card h-100 ${i.stock === 0 ? 'sold-out' : ''} ${suggested ? 'suggested' : ''}`}
                  role="button" tabIndex={0} aria-label={`Add ${i.name}, ${money(i.price)}, ${i.stock} in stock`}
                  onClick={() => { add(i); focusSearch() }}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), add(i))}>
                  <Thumb src={i.imageUrl} name={i.name} color={colorOf[i.categoryId]} className="tile" />
                  {qtyInCart > 0 && <span className="in-cart" aria-label={`${qtyInCart} in cart`}>{qtyInCart}</span>}
                  {suggested && <kbd className="enter-hint">Enter</kbd>}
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
            )
          })}
        </div>
        {items !== null && !visible.length && <Empty icon="search">No items match</Empty>}
      </div>

      <div className="col-lg-5 col-xl-4">
        <form id="cart" ref={cartRef} className="card cart-panel" onSubmit={placeOrder}>
          <div className="card-header d-flex justify-content-between align-items-center">
            <span>Cart <span className="text-body-secondary fw-normal">· {units} {units === 1 ? 'item' : 'items'}</span></span>
            {cart.length > 0 && (
              <button type="button" className="btn btn-text btn-sm" onClick={() => { clearSale(); focusSearch() }}>Clear</button>
            )}
          </div>
          <ul className="list-group list-group-flush cart-lines">
            {cart.map(({ item, quantity }) => (
              <li key={lastAdded?.id === item.id ? `${item.id}-${lastAdded.n}` : item.id}
                className={`list-group-item d-flex align-items-center gap-2 py-2 ${lastAdded?.id === item.id ? 'flash' : ''}`}>
                <div className="flex-grow-1" style={{ minWidth: 0 }}>
                  <div className="item-name">{item.name}</div>
                  <div className="small text-body-secondary">{money(item.price)} × {quantity} = <span className="text-body fw-medium">{money(item.price * quantity)}</span></div>
                </div>
                <div className="qty">
                  <button type="button" className="btn-icon sm" onClick={() => setQty(item.id, quantity - 1)} aria-label={`Decrease ${item.name}`}>
                    <i className="bi bi-dash" />
                  </button>
                  <input type="number" min="0" max={item.stock} value={quantity} aria-label={`Quantity of ${item.name}`}
                    onFocus={(e) => e.target.select()} onChange={(e) => setQty(item.id, e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), searchRef.current?.focus())} />
                  <button type="button" className="btn-icon sm" onClick={() => setQty(item.id, quantity + 1)} aria-label={`Increase ${item.name}`}>
                    <i className="bi bi-plus" />
                  </button>
                </div>
              </li>
            ))}
            {!cart.length && <li className="list-group-item"><Empty icon="upc-scan">Scan or tap items to start a bill</Empty></li>}
          </ul>
          <div className="card-body border-top cart-checkout">
            <div className="row g-2 mb-3">
              <div className="col-7">
                <input className="form-control form-control-sm" placeholder="Customer name (optional)" aria-label="Customer name, optional"
                  maxLength={100} value={customer.customerName} onChange={(e) => setCustomer({ ...customer, customerName: e.target.value })} />
              </div>
              <div className="col-5">
                <input className="form-control form-control-sm" placeholder="Mobile (optional)" aria-label="Mobile number, optional" type="tel"
                  inputMode="tel" pattern="\+?[0-9 \-]{7,19}" title="7 to 19 digits"
                  value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} />
              </div>
            </div>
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
            {payment === 'CASH' && cart.length > 0 && (
              <div className="mb-3">
                <div className="d-flex align-items-center gap-2">
                  <label htmlFor="received" className="form-label mb-0 text-nowrap">Cash received</label>
                  <input id="received" type="number" min="0" step="any" inputMode="decimal" className="form-control text-end"
                    placeholder="Exact" value={received} onChange={(e) => setReceived(e.target.value)}
                    onKeyDown={(e) => e.key === 'Escape' && searchRef.current?.focus()} />
                </div>
                <div className="d-flex flex-wrap gap-2 mt-2">
                  {quickAmounts(total).map((a) => (
                    <button key={a} type="button" className={`chip ${Number(received) === a ? 'active' : ''}`} onClick={() => setReceived(String(a))}>
                      {money(a).replace('.00', '')}
                    </button>
                  ))}
                </div>
                {change !== null && (
                  <div className={`change-box mt-2 ${change >= 0 ? 'ok' : 'short'}`} role="status">
                    <span>{change >= 0 ? 'Change to return' : 'Short by'}</span>
                    <span className="amount">{money(Math.abs(change))}</span>
                  </div>
                )}
              </div>
            )}
          </div>
          {/* Pinned footer: Charge stays on screen however long the cart gets. */}
          <div className="cart-footer">
            <button className="btn btn-primary btn-lg w-100 d-flex justify-content-center align-items-center gap-2" disabled={busy || !cart.length}>
              {busy ? <span className="spinner-border spinner-border-sm" /> : <>Charge {money(total)}{finePointer && <kbd className="ms-1">F9</kbd>}</>}
            </button>
          </div>
        </form>
      </div>
      {cart.length > 0 && !cartVisible && (
        // Phones: cart sits below the item grid, so give a shortcut to it.
        <div className="d-lg-none position-fixed bottom-0 start-0 end-0 p-3" style={{ zIndex: 1020 }}>
          <a href="#cart" className="btn btn-primary w-100 shadow">
            <i className="bi bi-cart3 me-2" />View cart ({units}) · {money(total)}
          </a>
        </div>
      )}
      <Receipt order={receipt} closeLabel="New sale" onClose={() => { setReceipt(null); setTimeout(() => searchRef.current?.focus(), 0) }} />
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
