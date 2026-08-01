import React from 'react'

import { DisplayShell } from '@/components/frontend/DisplayShell'
import { EmptyCalendarStage } from '@/components/frontend/EmptyCalendarStage'

export default function HomePage() {
  return (
    <DisplayShell householdName="Skylight" profiles={[]}>
      <EmptyCalendarStage />
    </DisplayShell>
  )
}
