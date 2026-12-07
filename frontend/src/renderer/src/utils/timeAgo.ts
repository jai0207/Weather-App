// Turns a number of milliseconds into friendly text: "just now", "1 min ago", "5 min ago", "2 hr ago".
export function timeAgo(elapsedMs: number): string {
  const minutes = Math.floor(elapsedMs / 60_000)         // whole minutes that have passed (negative counts as zero)
  if (minutes < 1) return 'just now'                     // under a minute
  if (minutes === 1) return '1 min ago'                  // exactly one minute
  if (minutes < 60) return `${minutes} min ago`          // 2 to 59 minutes
  const hours = Math.floor(minutes / 60)                 // one hour or more
  return hours === 1 ? '1 hr ago' : `${hours} hr ago`
}