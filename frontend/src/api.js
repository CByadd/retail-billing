import axios from 'axios'

const STORAGE_KEY = 'retail-billing-session'

export function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY))
    const exp = s && JSON.parse(atob(s.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp
    return exp && exp * 1000 > Date.now() ? s : null
  } catch {
    return null
  }
}

export function saveSession(s) {
  try {
    s ? localStorage.setItem(STORAGE_KEY, JSON.stringify(s)) : localStorage.removeItem(STORAGE_KEY)
  } catch {
    // storage blocked (private mode): session lives in memory only
  }
}

export const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use((config) => {
  const s = loadSession()
  if (s) config.headers.Authorization = `Bearer ${s.token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.endsWith('/auth/login')) {
      saveSession(null)
      window.location.assign('/login')
    }
    return Promise.reject(err)
  },
)

/** Human-readable message from a ProblemDetail error response. */
export const errorMessage = (err) =>
  err.response?.data?.detail ||
  // Free hosting sleeps when idle; the first request after a pause can time out while it wakes.
  ([502, 503, 504].includes(err.response?.status) ? 'Server is waking up, please try again in a minute' : null) ||
  (err.response ? `Request failed (${err.response.status})` : 'Server unreachable')

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
export const money = (v) => inr.format(Number(v || 0))
export const dateTime = (v) => new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
