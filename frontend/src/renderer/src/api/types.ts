// A "union type": a value of this type can ONLY be one of these exact strings.
// This is the fixed list of weather conditions your partner's backend must use.
export type ConditionCode =
  | 'clear'          // sunny or clear night sky
  | 'partly_cloudy'  // some clouds
  | 'cloudy'         // fully overcast
  | 'rain'           // any rain
  | 'thunderstorm'   // storms with lightning
  | 'snow'           // any snow
  | 'fog'            // fog or mist

// An "interface" describes the shape of an object: which keys it has and their types.
export interface Condition {
  code: ConditionCode // one of the strings above, used to pick icons and backgrounds
  label: string       // human-readable text, e.g. "Partly cloudy"
  isDay: boolean      // true in daytime; picks the day or night background
}

// Where the weather is for.
export interface Location {
  name: string     // city name, e.g. "Ashta"
  region: string   // state or province
  country: string  // country code, e.g. "IN"
  lat: number      // latitude (a number with decimals)
  lon: number      // longitude
  timezone: string // e.g. "Asia/Kolkata", used for correct local times
}

// The unit labels the backend used, so the UI never has to convert anything.
export interface Units {
  temperature: string   // "C" or "F"
  speed: string         // "km/h" or "mph"
  precipitation: string // "mm" or "in"
  pressure: string      // "hPa" or "inHg"
}

// Weather right now.
export interface CurrentWeather {
  time: string          // ISO 8601 timestamp with offset, e.g. "2026-12-03T14:00:00+05:30"
  temperature: number
  feelsLike: number
  humidity: number      // percent
  windSpeed: number
  windDirection: number // degrees: 0 = north, 90 = east
  pressure: number
  uvIndex: number
  visibility: number
  condition: Condition
  headline: string      // big hero text, e.g. "Storm with heavy rain"
  summary: string       // the short paragraph under the headline
}

// One hour in the hourly forecast.
export interface HourlyForecast {
  time: string
  temperature: number
  precipProbability: number // percent chance of rain, 0 to 100
  precipAmount: number
  windSpeed: number
  condition: Condition
}

// One day in the 7-day forecast.
export interface DailyForecast {
  date: string              // "YYYY-MM-DD"
  tempMax: number
  tempMin: number
  precipProbability: number
  windSpeed: number
  sunrise: string
  sunset: string
  condition: Condition
  headline: string          // the hero text when this day is selected
  summary: string
}

// A severe weather alert.
export interface WeatherAlert {
  id: string
  severity: 'advisory' | 'watch' | 'warning' // used for color and priority
  event: string       // e.g. "Dense Fog"
  headline: string
  description: string
  starts: string
  ends: string
  source: string      // who issued it, e.g. "IMD"
}

// Info about the response itself, so the UI can show "updated 5 min ago".
export interface WeatherMeta {
  fetchedAt: string // when the backend got the data
  isStale: boolean  // true if the backend is serving old cached data
  provider: string  // which weather service supplied it
}

// The complete response of GET /weather: everything above combined.
export interface WeatherResponse {
  location: Location
  units: Units
  current: CurrentWeather
  hourly: HourlyForecast[] // "[]" means "a list of"
  daily: DailyForecast[]
  alerts: WeatherAlert[]
  meta: WeatherMeta
}
// Short version of one city's weather, used by the cards on the right.
// This is also the shape your partner returns from /weather/summary.
export interface CitySummary {
  id: string           // same id as in the locations store (e.g. 'bhopal')
  name: string         // city name shown on the card
  temperature: number  // current temperature, in the units the backend uses
  tempMax: number      // today's high
  tempMin: number      // today's low
  condition: Condition // reuses the Condition type above: code, label, isDay
}