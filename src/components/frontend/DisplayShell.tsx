import React from 'react'

import { ProfileChip, type DisplayProfile } from './ProfileChip'

type DisplayShellProps = {
  householdName?: string
  profiles?: DisplayProfile[]
  children: React.ReactNode
}

export function DisplayShell({ householdName, profiles, children }: DisplayShellProps) {
  const title = householdName?.trim() || 'Skylight'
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
          <p className="display-shell__date">{dateLabel}</p>
        </header>
        {profiles && profiles.length > 0 ? (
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
