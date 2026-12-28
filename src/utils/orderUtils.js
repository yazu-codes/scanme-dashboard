export const ORDER_TYPES = [
  { value: 'table', label: 'Table', icon: 'pi pi-stop' },
  { value: 'room', label: 'Room', icon: 'pi pi-building' },
  { value: 'delivery', label: 'Delivery', icon: 'pi pi-car' },
]

export const ORDER_STATUS_LABELS = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  picked_up: 'Picked up',
  delivered: 'Delivered',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

/* The steps after an order was accepted. Only a delivery gets picked up. */
export function orderSteps(order) {
  const steps = ['confirmed', 'preparing', 'picked_up', 'delivered']

  return order.type === 'delivery' || order.status === 'picked_up'
    ? steps
    : steps.filter(step => step !== 'picked_up')
}

export const ACTIVE_STATUSES = ['confirmed', 'preparing', 'picked_up']

/* Menus store the accepted types as "table,delivery". */
export const parseOrderTypes = value =>
  String(value || '').split(',').filter(Boolean)

export function formatCents(cents, currency = 'EUR') {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
  }).format((cents || 0) / 100)
}

/* "Table 12", "Room 304" or "Delivery" */
export function orderPlace(order) {
  const label =
    ORDER_TYPES.find(type => type.value === order.type)?.label || order.type

  return [label, order.customer_table || order.customer_room]
    .filter(Boolean)
    .join(' ')
}

/* Date -> "2026-12-31" in the browser's own time zone */
export function toDateInput(date) {
  const pad = number => String(number).padStart(2, '0')

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
