export function googleCalendarConnectPath(profileId: string): string {
  const params = new URLSearchParams({ profileId })
  return `/api/google-calendar/connect?${params.toString()}`
}

export function membersSettingsRedirect(query?: Record<string, string>): string {
  const params = new URLSearchParams(query)
  const qs = params.toString()
  return qs ? `/settings/members?${qs}` : '/settings/members'
}
