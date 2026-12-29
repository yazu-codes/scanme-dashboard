/*
 * When a menu takes orders: { delivery: { mon: [{ open, close }] } }, times on
 * the restaurant's clock. A type or day without times is closed. If close isn't
 * after open it is on the next day; the same time twice is 24 hours.
 */
export const WEEKDAYS = [
  { value: 'mon', label: 'Monday' },
  { value: 'tue', label: 'Tuesday' },
  { value: 'wed', label: 'Wednesday' },
  { value: 'thu', label: 'Thursday' },
  { value: 'fri', label: 'Friday' },
  { value: 'sat', label: 'Saturday' },
  { value: 'sun', label: 'Sunday' },
]

export const MAX_RANGES = 4 // the menu service's limit

const copyRanges = ranges =>
  (ranges || []).map(({ open, close }) => ({ open, close }))

/* Always all seven days, so that a form can bind to them. */
export const editableWeek = week =>
  Object.fromEntries(
    WEEKDAYS.map(({ value }) => [value, copyRanges(week?.[value])])
  )

export const hasHours = week =>
  WEEKDAYS.some(({ value }) => week?.[value]?.length > 0)

export const isComplete = week =>
  WEEKDAYS.every(({ value }) =>
    week[value].every(({ open, close }) => open && close)
  )

export const sameWeek = (a, b) =>
  JSON.stringify(editableWeek(a)) === JSON.stringify(editableWeek(b))

export function rangeHint({ open, close }) {
  if (!open || !close) return ''
  if (open === close) return '24 hours'

  return close < open ? 'until the next day' : ''
}
