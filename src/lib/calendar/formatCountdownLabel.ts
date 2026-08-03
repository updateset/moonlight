/**
 * Formats remaining time until an event start for countdown tooltips.
 * Returns null when `start` is missing or invalid.
 */
export function formatCountdownLabel(
  start: string,
  end?: string | null,
  now: Date | number = Date.now(),
): string | null {
  const startMs = Date.parse(start)
  if (Number.isNaN(startMs)) return null

  const nowMs = typeof now === 'number' ? now : now.getTime()

  if (end != null && end !== '') {
    const endMs = Date.parse(end)
    if (!Number.isNaN(endMs) && nowMs >= endMs) {
      return 'Ended'
    }
  }

  if (nowMs >= startMs) {
    return 'Started'
  }

  const remainingMs = startMs - nowMs
  const hours = remainingMs / (60 * 60 * 1000)

  if (hours >= 24) {
    const days = Math.ceil(hours / 24)
    return days === 1 ? '1 day left' : `${days} days left`
  }

  if (hours >= 1) {
    const wholeHours = Math.ceil(hours)
    return wholeHours === 1 ? '1 hour left' : `${wholeHours} hours left`
  }

  const minutes = Math.max(1, Math.ceil(remainingMs / (60 * 1000)))
  return minutes === 1 ? '1 minute left' : `${minutes} minutes left`
}
