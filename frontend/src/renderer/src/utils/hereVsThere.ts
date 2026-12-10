// How many minutes a time zone is ahead of UTC at a moment (null if the zone is unknown).
export function offsetMinutes(timeZone: string, date: Date): number | null {
  try {
    const options = { timeZone, timeZoneName: 'longOffset' } as unknown as Intl.DateTimeFormatOptions // e.g. "GMT+05:30"
    const parts = new Intl.DateTimeFormat('en-US', options).formatToParts(date) // split the formatted date
    const name = parts.find((p) => p.type === 'timeZoneName')?.value ?? ''      // the "GMT+05:30" part
    if (name === 'GMT') return 0                                                 // UTC itself
    const m = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(name)                     // sign, hours, minutes
    if (!m) return null                                                          // unexpected text
    const minutes = Number(m[2]) * 60 + Number(m[3] ?? 0)                        // total minutes
    return m[1] === '-' ? -minutes : minutes                                     // apply the sign
  } catch {
    return null                                                                  // invalid zone name
  }
}

// The time difference between two places.
export interface TimeDiff {
  hours: number       // destination minus home, in hours (can be 5.5, negative when behind)
  estimated: boolean  // true when it was guessed from longitude
}

// Hours the destination is ahead of home.
export function timeDifference(
  homeZone: string, destZone: string, homeLon: number, destLon: number, date: Date
): TimeDiff {
  if (homeZone !== destZone) {
    const a = offsetMinutes(homeZone, date)                                      // home offset
    const b = offsetMinutes(destZone, date)                                      // destination offset
    if (a !== null && b !== null) return { hours: (b - a) / 60, estimated: false } // real zones
  }
  let lonDiff = destLon - homeLon                                                // degrees east
  if (lonDiff > 180) lonDiff -= 360                                              // take the short way round
  if (lonDiff < -180) lonDiff += 360
  if (Math.abs(lonDiff) < 20) return { hours: 0, estimated: false }              // same zone, close together
  return { hours: Math.round(lonDiff / 15), estimated: true }                    // 15 degrees = 1 hour
}

// 9 -> "9 h ahead", -5.5 -> "5 h 30 min behind", 0 -> "Same time".
export function formatDiff(hours: number): string {
  if (hours === 0) return 'Same time'                                            // no difference
  const abs = Math.abs(hours)                                                    // size of the gap
  const h = Math.floor(abs)                                                      // whole hours
  const m = Math.round((abs - h) * 60)                                           // leftover minutes
  const size = [h > 0 ? `${h} h` : '', m > 0 ? `${m} min` : ''].filter(Boolean).join(' ')
  return `${size} ${hours > 0 ? 'ahead' : 'behind'}`                             // ahead = later clock there
}

// The hour (0 to 23) at a moment in a time zone.
export function hourIn(date: Date, timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).formatToParts(date)
    const h = parts.find((p) => p.type === 'hour')                               // the hour part
    return h ? Number(h.value) % 24 : 0
  } catch {
    return date.getUTCHours()                                                    // bad zone: use UTC
  }
}

// Who is awake: people are awake from 8:00 to 21:59.
const awake = (hour: number): boolean => hour >= 8 && hour < 22

export type CallStatus = 'good' | 'homeAsleep' | 'destAsleep' | 'bothAsleep'

// Is it a good moment to call?
export function callStatus(homeHour: number, destHour: number): CallStatus {
  const home = awake(homeHour)                                                   // awake at home?
  const dest = awake(destHour)                                                   // awake there?
  if (home && dest) return 'good'
  if (!home && !dest) return 'bothAsleep'
  return home ? 'destAsleep' : 'homeAsleep'
}