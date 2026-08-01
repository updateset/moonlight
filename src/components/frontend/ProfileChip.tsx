'use client'

import React from 'react'

export type DisplayProfile = {
  id: string
  name: string
  color?: string | null
  emoji?: string | null
}

type ProfileChipProps = {
  profile: DisplayProfile
  selected?: boolean
  onToggle?: () => void
}

export function ProfileChip({ profile, selected = true, onToggle }: ProfileChipProps) {
  const chipStyle = profile.color
    ? ({ '--profile-color': profile.color } as React.CSSProperties)
    : undefined

  const className = ['profile-chip', !selected ? 'profile-chip--muted' : '']
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      {profile.emoji ? <span aria-hidden="true">{profile.emoji}</span> : null}
      <span>{profile.name}</span>
    </>
  )

  if (onToggle) {
    return (
      <button
        type="button"
        className={className}
        style={chipStyle}
        aria-pressed={selected}
        onClick={onToggle}
      >
        {content}
      </button>
    )
  }

  return (
    <div className={className} style={chipStyle}>
      {content}
    </div>
  )
}
