/*
 * A round top for an axis that starts at 0, and its ticks: 0, half and top.
 * whole: the values are counts, so there are no half ticks.
 */
export function axisFor(max, whole = false) {
  if (!(max > 0)) return { top: 1, ticks: whole ? [0, 1] : [0] }

  const power = 10 ** Math.floor(Math.log10(max))
  let top = [1, 2, 4, 5, 6, 8, 10].map(n => n * power).find(n => n >= max)
  if (whole) top = Math.max(1, Math.ceil(top))

  const half = top / 2
  return {
    top,
    ticks: whole && !Number.isInteger(half) ? [0, top] : [0, half, top],
  }
}

/* "up 25%", "down 10%", "no change" or null when there is nothing to compare */
export function changeSince(now, before) {
  if (!before) return null

  const percent = Math.round(((now - before) / before) * 100)
  if (percent === 0) return 'no change'
  return `${percent > 0 ? 'up' : 'down'} ${Math.abs(percent)}%`
}

/* 45 -> "45 s", 270 -> "5 min", 5400 -> "1 h 30 min" */
export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return '–'
  if (seconds < 60) return `${seconds} s`

  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min`

  const rest = minutes % 60
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`
}

/* Whole months instead of days once there are too many days to tell apart. */
export function groupDays(days) {
  if (days.length <= 62) return { by: 'day', rows: days }

  const months = new Map()
  for (const { day, orders, revenue_cents } of days) {
    const key = day.slice(0, 7)
    const row = months.get(key) || { day: key, orders: 0, revenue_cents: 0 }
    row.orders += orders
    row.revenue_cents += revenue_cents
    months.set(key, row)
  }
  return { by: 'month', rows: [...months.values()] }
}
