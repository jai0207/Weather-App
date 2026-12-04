
// Turns "2026-12-04" into "Friday".
export function weekdayName(dateString: string): string {
  // timeZone: 'UTC' stops the date from shifting to the previous day in some time zones.
  return new Date(dateString).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
}