import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { api, errorMessage } from '../api'
import OrdersTable from './OrdersTable'

export default function Orders() {
  const [page, setPage] = useState(0)
  const [data, setData] = useState(null)

  useEffect(() => {
    api.get('/orders', { params: { page, size: 20 } })
      .then((r) => setData(r.data)).catch((e) => toast.error(errorMessage(e)))
  }, [page])

  return (
    <div className="card">
      <div className="card-header d-flex justify-content-between align-items-center">
        <span>All orders</span>
        {data && <small className="text-body-secondary">{data.totalElements} order{data.totalElements === 1 ? '' : 's'}</small>}
      </div>
      {data ? <OrdersTable orders={data.content} /> : <div className="text-center p-5"><span className="spinner-border text-primary" /></div>}
      {data?.totalPages > 1 && (
        <div className="card-footer d-flex justify-content-center gap-2 align-items-center">
          <button className="btn-icon" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page"><i className="bi bi-chevron-left" /></button>
          <span className="small">Page {page + 1} of {data.totalPages}</span>
          <button className="btn-icon" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)} aria-label="Next page"><i className="bi bi-chevron-right" /></button>
        </div>
      )}
    </div>
  )
}
