'use client'

import React from 'react'

type EventChipProps = {
  title: string
  timeLabel?: string
  color: string
  countdown?: boolean
  onClick?: () => void
}

export function EventChip({ title, timeLabel, color, countdown, onClick }: EventChipProps) {
  const chipStyle = { '--event-color': color } as React.CSSProperties

  const content = (
    <>
      {countdown ? (
        <span className="event-chip__countdown" aria-label="Countdown enabled">
          ●
        </span>
      ) : null}
      {timeLabel ? <span className="event-chip__time">{timeLabel}</span> : null}
      <span className="event-chip__title">{title}</span>
    </>
  )

  if (onClick) {
    return (
      <button type="button" className="event-chip" style={chipStyle} onClick={onClick}>
        {content}
      </button>
    )
  }

  return (
    <div className="event-chip" style={chipStyle}>
      {content}
    </div>
  )
}
