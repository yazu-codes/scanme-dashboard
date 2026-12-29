/*
 * Client for the scanme-ordering service.
 *
 * There is deliberately no default address: until VITE_ORDERING_API_BASE is
 * set, everything about ordering stays hidden and no token is sent anywhere.
 */
export const ORDERING_API_BASE =
  String(import.meta.env.VITE_ORDERING_API_BASE || '')
    .trim()
    .replace(/\/+$/, '')

export const isOrderingConfigured = Boolean(ORDERING_API_BASE)

export class OrderingError extends Error {
  constructor(message, status, code) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function request(token, path, options = {}) {
  let response

  try {
    response = await fetch(`${ORDERING_API_BASE}/api${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
    })
  } catch {
    throw new OrderingError('Could not reach the ordering service.', 0)
  }

  let body = null
  try {
    body = await response.json()
  } catch {
    // Not JSON, for example an error page from a proxy.
  }

  if (response.status === 401) {
    throw new OrderingError(
      'Your session has expired. Log out and in again to see orders.',
      401
    )
  }

  if (!response.ok || !body) {
    throw new OrderingError(
      body?.error || `Request failed (${response.status})`,
      response.status,
      body?.code
    )
  }

  return body
}

/* status: one status, or several as "confirmed,preparing" */
export function listOrders(token, { menuId, status, beforeId, limit } = {}) {
  const query = new URLSearchParams()
  if (menuId) query.set('menu_id', menuId)
  if (status) query.set('status', status)
  if (beforeId) query.set('before_id', beforeId)
  if (limit) query.set('limit', limit)

  return request(token, `/orders?${query}`)
}

/* decision: 'confirm' or 'reject' */
export function decideOrder(token, id, decision, note) {
  return request(token, `/orders/${encodeURIComponent(id)}/${decision}`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  })
}

/* status: confirmed, preparing, picked_up or delivered */
export function setOrderStatus(token, id, status) {
  return request(token, `/orders/${encodeURIComponent(id)}/status`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  })
}

export function getRevenue(token, { from, to } = {}) {
  const query = new URLSearchParams()
  if (from) query.set('from', from)
  if (to) query.set('to', to)

  return request(token, `/revenue?${query}`)
}

/* Admins only, like everything below. Without menuId: all menus. */
export function getStatistics(token, { from, to, menuId } = {}) {
  const query = new URLSearchParams()
  if (from) query.set('from', from)
  if (to) query.set('to', to)
  if (menuId) query.set('menu_id', menuId)

  return request(token, `/stats?${query}`)
}

/* month: "2026-12" */
export function getFees(token, month) {
  return request(token, `/fees?${new URLSearchParams({ month })}`)
}

/* menuId 0 is the default for all menus; percent null goes back to it */
export function setFeeRate(token, { menuId, percent, from }) {
  return request(token, '/fees/rates', {
    method: 'POST',
    body: JSON.stringify({ menu_id: menuId, percent, from }),
  })
}

/*
 * For the restaurant's own location. Always OpenStreetMap's addresses: that is
 * the map the dashboard shows, also when guests get Google's.
 */
export async function searchAddress(query) {
  let response

  try {
    response = await fetch(`${ORDERING_API_BASE}/geocode/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, map: 'osm' }),
    })
    if (response.ok) return (await response.json()).places
  } catch {
    // Same as an answer that isn't one.
  }

  throw new OrderingError('Search is not available right now.', response?.status || 0)
}
