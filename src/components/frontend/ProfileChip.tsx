import React from 'react'

export type DisplayProfile = {
  id: string
  name: string
  color?: string | null
  emoji?: string | null
}

type ProfileChipProps = {
  profile: DisplayProfile
}

export function ProfileChip({ profile }: ProfileChipProps) {
  const chipStyle = profile.color
    ? ({ '--profile-color': profile.color } as React.CSSProperties)
    : undefined

  return (
    <div className="profile-chip" style={chipStyle}>
      {profile.emoji ? <span aria-hidden="true">{profile.emoji}</span> : null}
      <span>{profile.name}</span>
    </div>
  )
}
