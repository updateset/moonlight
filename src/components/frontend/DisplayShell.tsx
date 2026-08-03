import React from 'react'

import { ProfileChip, type DisplayProfile } from './ProfileChip'
import { SettingsMenu } from './SettingsMenu'

type DisplayShellProps = {
  householdName?: string
  profiles?: DisplayProfile[]
  hideProfiles?: boolean
  isOwner?: boolean
  children: React.ReactNode
}

export function DisplayShell({
  householdName,
  profiles,
  hideProfiles = false,
  isOwner = false,
  children,
}: DisplayShellProps) {
  const title = householdName?.trim() || 'Moonlight'
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  }).format(new Date())

  return (
    <div className="display-shell-bg">
      <div className="display-shell">
        <header className="display-shell__header">
          <div className="display-shell__title-group">
            <p className="display-shell__kicker">Family Calendar</p>
            <h1>{title}</h1>
          </div>
          <div className="display-shell__header-actions">
            <p className="display-shell__date">{dateLabel}</p>
            <SettingsMenu showRewardsCatalog={isOwner} />
          </div>
        </header>
        {profiles && profiles.length > 0 && !hideProfiles ? (
          <div className="display-shell__profiles" aria-label="Profiles">
            {profiles.map((profile) => (
              <ProfileChip key={profile.id} profile={profile} />
            ))}
          </div>
        ) : null}
        <section className="display-shell__stage">{children}</section>
      </div>
    </div>
  )
}
