export const MINUTE_MS = 60_000

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export function formatClock(value, { seconds = false } = {}) {
  return new Date(value).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: seconds ? '2-digit' : undefined,
    hour12: false,
  })
}

export function formatDay(value) {
  return new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

export function formatDateTime(value) {
  return `${formatDay(value)} ${formatClock(value)}`
}

export function minutesSince(value, now) {
  return Math.max(0, Math.round((new Date(now) - new Date(value)) / MINUTE_MS))
}

export function formatElapsed(minutes) {
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  return `${hours} h ${minutes % 60} min ago`
}

export function endOfDay(date) {
  const result = new Date(date)
  result.setHours(23, 59, 59, 999)
  return result
}

export function addDays(date, days) {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}
