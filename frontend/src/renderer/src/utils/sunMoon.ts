const RAD = Math.PI / 180 // degrees to radians
const J1970 = 2440587.5 // Julian day number of 1 Jan 1970, 00:00 UTC
const J2000 = 2451545 // Julian day number of the year 2000 reference moment
const SYNODIC = 29.530588853 // days from one new moon to the next
const NEW_MOON_JD = 2451550.1 // a known new moon (6 Jan 2000)

// The result of the sun calculation for one day and place.
export type SunInfo =
  | { kind: 'normal'; sunrise: Date; sunset: Date; goldenStart: Date | null; dayLengthMin: number } // an ordinary day
  | { kind: 'polarNight' } // the sun never rises today
  | { kind: 'midnightSun' } // the sun never sets today
  | { kind: 'unknown' } // the date could not be read

// One crossing of a sun height: the rise and set times, or "never" / "always" at the poles.
type Crossing = { rise: Date; set: Date } | 'never' | 'always'

// Milliseconds since 1970 -> Julian day number.
const toJulian = (ms: number): number => ms / 86_400_000 + J1970

// Julian day number -> a Date.
const fromJulian = (jd: number): Date => new Date((jd - J1970) * 86_400_000)

// Finds when the sun crosses a given height (in degrees above the horizon) on day number n.
function crossing(n: number, lat: number, lon: number, altitudeDeg: number): Crossing {
  const jStar = n - lon / 360 // mean solar noon at this longitude (east is positive)
  const m = (357.5291 + 0.98560028 * jStar) % 360 // the sun's mean anomaly in degrees
  const c = 1.9148 * Math.sin(m * RAD) + 0.02 * Math.sin(2 * m * RAD) + 0.0003 * Math.sin(3 * m * RAD) // orbit correction
  const lambda = m + c + 180 + 102.9372 // the sun's ecliptic longitude in degrees
  const transit = J2000 + jStar + 0.0053 * Math.sin(m * RAD) - 0.0069 * Math.sin(2 * lambda * RAD) // moment of solar noon
  const sinDec = Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD) // sine of the sun's declination
  const cosDec = Math.sqrt(1 - sinDec * sinDec) // cosine of the declination
  const cosH = (Math.sin(altitudeDeg * RAD) - Math.sin(lat * RAD) * sinDec) / (Math.cos(lat * RAD) * cosDec) // hour angle test
  if (cosH > 1) return 'never' // the sun stays below this height all day
  if (cosH < -1) return 'always' // the sun stays above this height all day
  const halfDay = Math.acos(cosH) / RAD / 360 // half of the time above this height, in days
  return { rise: fromJulian(transit - halfDay), set: fromJulian(transit + halfDay) } // the two moments
}

// Sunrise, sunset, golden hour and day length for a date like "2026-12-10" at a place.
export function sunInfo(dateString: string, lat: number, lon: number): SunInfo {
  const [y, m, d] = dateString.slice(0, 10).split('-').map(Number) // year, month, day
  const noon = Date.UTC(y, m - 1, d, 12) // 12:00 UTC on that date
  if (Number.isNaN(noon)) return { kind: 'unknown' } // unreadable date
  const n = Math.round(toJulian(noon) - J2000) // whole days since the year 2000
  const base = crossing(n, lat, lon, -0.833) // -0.833 degrees counts the sun's size and the air bending light
  if (base === 'never') return { kind: 'polarNight' } // no sunrise today
  if (base === 'always') return { kind: 'midnightSun' } // no sunset today
  const golden = crossing(n, lat, lon, 6) // golden light lasts until the sun is 6 degrees high
  return {
    kind: 'normal',
    sunrise: base.rise,
    sunset: base.set,
    goldenStart: typeof golden === 'object' ? golden.set : null, // the evening golden hour starts when the sun drops to 6 degrees
    dayLengthMin: Math.round((base.set.getTime() - base.rise.getTime()) / 60_000) // minutes of daylight
  }
}

// The moon phase at a moment: its name, a matching emoji and how much of it is lit (0 to 100).
export function moonPhase(date: Date): { name: string; emoji: string; illumination: number } {
  const age = (((toJulian(date.getTime()) - NEW_MOON_JD) % SYNODIC) + SYNODIC) % SYNODIC // days since the last new moon
  const fraction = age / SYNODIC // 0 to 1 through the month
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent']
  const emojis = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘']
  const index = Math.floor(fraction * 8 + 0.5) % 8 // which of the eight phases
  return {
    name: names[index],
    emoji: emojis[index],
    illumination: Math.round(((1 - Math.cos(2 * Math.PI * fraction)) / 2) * 100) // lit part in percent
  }
}

// "5:42 PM" in the given time zone (falls back to UTC if the zone name is not valid).
export function clockTime(date: Date, timeZone: string): string {
  const options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' } // the format
  try {
    return new Intl.DateTimeFormat('en-US', { ...options, timeZone }).format(date) // the city's own time
  } catch {
    return `${new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(date)} UTC` // bad zone name
  }
}

// 672 minutes -> "11 h 12 min".
export function dayLength(minutes: number): string {
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min` // hours and the rest
}