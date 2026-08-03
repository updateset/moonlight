'use client'

import React, { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatCountdownLabel } from '@/lib/calendar/formatCountdownLabel'

type EventChipProps = {
  title: string
  timeLabel?: string
  color: string
  countdown?: boolean
  start?: string
  end?: string | null
  onClick?: () => void
}

type TooltipCoords = {
  top: number
  left: number
}

export function EventChip({ title, timeLabel, color, countdown, start, end, onClick }: EventChipProps) {
  const chipStyle = { '--event-color': color } as React.CSSProperties
  const countdownLabel = countdown && start ? formatCountdownLabel(start, end) : null
  const chipRef = useRef<HTMLElement | null>(null)
  const tooltipId = useId()
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<TooltipCoords | null>(null)

  function updatePosition() {
    const el = chipRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    setCoords({
      top: rect.top - 8,
      left: rect.left + rect.width / 2,
    })
  }

  function showTooltip() {
    if (!countdownLabel) return
    updatePosition()
    setOpen(true)
  }

  function hideTooltip() {
    setOpen(false)
  }

  useEffect(() => {
    if (!open) return

    const onReposition = () => {
      const el = chipRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      setCoords({
        top: rect.top - 8,
        left: rect.left + rect.width / 2,
      })
    }

    window.addEventListener('scroll', onReposition, true)
    window.addEventListener('resize', onReposition)
    return () => {
      window.removeEventListener('scroll', onReposition, true)
      window.removeEventListener('resize', onReposition)
    }
  }, [open])

  const content = (
    <>
      {timeLabel || countdown ? (
        <span className="event-chip__meta">
          {countdown ? (
            <span className="event-chip__countdown" aria-hidden={countdownLabel ? undefined : true}>
              ●
            </span>
          ) : null}
          {timeLabel ? <span className="event-chip__time">{timeLabel}</span> : null}
        </span>
      ) : null}
      <span className="event-chip__title">{title}</span>
    </>
  )

  const tooltip =
    open && countdownLabel && coords
      ? createPortal(
          <span
            id={tooltipId}
            role="tooltip"
            className="event-chip__countdown-tooltip"
            style={{ top: coords.top, left: coords.left }}
          >
            {countdownLabel}
          </span>,
          document.body,
        )
      : null

  const describedBy = open && countdownLabel ? tooltipId : undefined

  if (onClick) {
    return (
      <>
        <button
          type="button"
          ref={(node) => {
            chipRef.current = node
          }}
          className="event-chip"
          style={chipStyle}
          aria-describedby={describedBy}
          onMouseEnter={showTooltip}
          onMouseLeave={hideTooltip}
          onFocus={showTooltip}
          onBlur={hideTooltip}
          onClick={onClick}
        >
          {content}
        </button>
        {tooltip}
      </>
    )
  }

  return (
    <>
      <div
        ref={(node) => {
          chipRef.current = node
        }}
        className="event-chip"
        style={chipStyle}
        aria-describedby={describedBy}
        onMouseEnter={showTooltip}
        onMouseLeave={hideTooltip}
        onFocus={showTooltip}
        onBlur={hideTooltip}
      >
        {content}
      </div>
      {tooltip}
    </>
  )
}
