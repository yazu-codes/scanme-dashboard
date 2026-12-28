export const ORDER_TYPES = [
  { value: 'table', label: 'Table', icon: 'pi pi-stop' },
  { value: 'room', label: 'Room', icon: 'pi pi-building' },
  { value: 'delivery', label: 'Delivery', icon: 'pi pi-car' },
]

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
