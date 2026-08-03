export type TimedEventLike = { start: string; end?: string | null }

export type TimedEventGeometry = {
  topPct: number
  heightPct: number
  column: number
  columnCount: number
}

export type LaidOutTimedEvent<T extends TimedEventLike> = TimedEventGeometry & {
  event: T
}

const MINUTES_PER_DAY = 24 * 60
const MIN_VISIBLE_MINUTES = 30
const DEFAULT_DURATION_MINUTES = 60

const timeRangeFormatter = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})

function minutesFromDayStart(date: Date, dayStart: Date): number {
  return (date.getTime() - dayStart.getTime()) / (60 * 1000)
}

function rangesOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && aEnd > bStart
}

function parseClampedRange(
  event: TimedEventLike,
  dayStart: Date,
): { startMin: number; endMin: number } | null {
  const eventStart = new Date(event.start)
  if (Number.isNaN(eventStart.getTime())) {
    return null
  }

  const dayEnd = new Date(dayStart)
  dayEnd.setDate(dayEnd.getDate() + 1)

  let eventEnd: Date
  if (event.end) {
    eventEnd = new Date(event.end)
    if (Number.isNaN(eventEnd.getTime())) {
      return null
    }
  } else {
    eventEnd = new Date(eventStart.getTime() + DEFAULT_DURATION_MINUTES * 60 * 1000)
  }

  const clampedStartMs = Math.max(eventStart.getTime(), dayStart.getTime())
  const clampedEndMs = Math.min(eventEnd.getTime(), dayEnd.getTime())

  if (clampedEndMs <= clampedStartMs) {
    return null
  }

  const startMin = minutesFromDayStart(new Date(clampedStartMs), dayStart)
  let endMin = minutesFromDayStart(new Date(clampedEndMs), dayStart)

  let durationMin = endMin - startMin
  if (durationMin < MIN_VISIBLE_MINUTES) {
    endMin = Math.min(startMin + MIN_VISIBLE_MINUTES, MINUTES_PER_DAY)
    durationMin = endMin - startMin
  }

  if (durationMin <= 0) {
    return null
  }

  return { startMin, endMin }
}

/** Minutes from local dayStart; returns null if event does not overlap the day. */
export function layoutTimedEventsForDay<T extends TimedEventLike>(
  events: T[],
  dayStart: Date,
): LaidOutTimedEvent<T>[] {
  type Entry = {
    event: T
    startMin: number
    endMin: number
  }

  const entries: Entry[] = []

  for (const event of events) {
    const range = parseClampedRange(event, dayStart)
    if (!range) {
      continue
    }
    entries.push({ event, ...range })
  }

  entries.sort((a, b) => {
    if (a.startMin !== b.startMin) {
      return a.startMin - b.startMin
    }
    return b.endMin - b.startMin - (a.endMin - a.startMin)
  })

  type ColumnOccupant = { startMin: number; endMin: number }
  const columns: ColumnOccupant[][] = []
  const laidOut: Array<Entry & { column: number }> = []

  for (const entry of entries) {
    let assignedColumn = -1
    for (let col = 0; col < columns.length; col += 1) {
      const hasOverlap = columns[col].some((occupant) =>
        rangesOverlap(entry.startMin, entry.endMin, occupant.startMin, occupant.endMin),
      )
      if (!hasOverlap) {
        assignedColumn = col
        break
      }
    }

    if (assignedColumn === -1) {
      assignedColumn = columns.length
      columns.push([])
    }

    columns[assignedColumn].push({ startMin: entry.startMin, endMin: entry.endMin })
    laidOut.push({ ...entry, column: assignedColumn })
  }

  const columnCount = Math.max(columns.length, 1)

  return laidOut.map(({ event, startMin, endMin, column }) => ({
    event,
    topPct: (startMin / MINUTES_PER_DAY) * 100,
    heightPct: ((endMin - startMin) / MINUTES_PER_DAY) * 100,
    column,
    columnCount,
  }))
}

export function eventTimeRangeLabel(start: string, end?: string | null): string {
  const startLabel = timeRangeFormatter.format(new Date(start))
  if (!end) {
    return startLabel
  }
  return `${startLabel} – ${timeRangeFormatter.format(new Date(end))}`
}
