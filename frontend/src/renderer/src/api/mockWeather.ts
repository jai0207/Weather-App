// Import ONLY the types. "import type" is erased at build time and never ends up in the app.
import type { WeatherResponse, CitySummary } from './types'

// ": WeatherResponse" makes TypeScript check this object against the contract.
// If a field is missing or has the wrong type, you get an error right here.
export const mockWeather: WeatherResponse = {
  location: {
    name: 'Ashta',
    region: 'Madhya Pradesh',
    country: 'IN',
    lat: 23.02,
    lon: 76.72,
    timezone: 'Asia/Kolkata'
  },
  units: { temperature: 'C', speed: 'km/h', precipitation: 'mm', pressure: 'hPa' },
  current: {
    time: '2026-12-03T14:00:00+05:30',
    temperature: 27,
    feelsLike: 26,
    humidity: 41,
    windSpeed: 12,
    windDirection: 220,
    pressure: 1013,
    uvIndex: 5,
    visibility: 10,
    condition: { code: 'partly_cloudy', label: 'Partly cloudy', isDay: true },
    headline: 'Partly cloudy and pleasant',
    summary: 'Mostly sunny with passing clouds. Light wind from the southwest. Low chance of rain.'
  },
  hourly: [
    {
      time: '2026-12-03T15:00:00+05:30',
      temperature: 28,
      precipProbability: 10,
      precipAmount: 0,
      windSpeed: 11,
      condition: { code: 'partly_cloudy', label: 'Partly cloudy', isDay: true }
    }
  ],
  // Seven days. Each line is one day, kept compact so the file stays short.
  daily: [
    { date: '2026-12-03', tempMax: 29, tempMin: 14, precipProbability: 10, windSpeed: 12, sunrise: '2026-12-03T06:58:00+05:30', sunset: '2026-12-03T17:42:00+05:30', condition: { code: 'partly_cloudy', label: 'Partly cloudy', isDay: true }, headline: 'Partly cloudy and pleasant', summary: 'Sunny spells with light clouds.' },
    { date: '2026-12-04', tempMax: 30, tempMin: 15, precipProbability: 5, windSpeed: 10, sunrise: '2026-12-04T06:59:00+05:30', sunset: '2026-12-04T17:42:00+05:30', condition: { code: 'clear', label: 'Clear', isDay: true }, headline: 'Clear and warm', summary: 'Plenty of sunshine all day.' },
    { date: '2026-12-05', tempMax: 28, tempMin: 16, precipProbability: 20, windSpeed: 14, sunrise: '2026-12-05T06:59:00+05:30', sunset: '2026-12-05T17:42:00+05:30', condition: { code: 'cloudy', label: 'Cloudy', isDay: true }, headline: 'Cloudy skies', summary: 'Overcast with a slight chance of drizzle.' },
    { date: '2026-12-06', tempMax: 25, tempMin: 17, precipProbability: 70, windSpeed: 19, sunrise: '2026-12-06T07:00:00+05:30', sunset: '2026-12-06T17:43:00+05:30', condition: { code: 'rain', label: 'Rain', isDay: true }, headline: 'Rain through the day', summary: 'Steady rain, breezy from the east.' },
    { date: '2026-12-07', tempMax: 24, tempMin: 17, precipProbability: 80, windSpeed: 22, sunrise: '2026-12-07T07:00:00+05:30', sunset: '2026-12-07T17:43:00+05:30', condition: { code: 'thunderstorm', label: 'Thunderstorm', isDay: true }, headline: 'Storm with heavy rain', summary: 'Thunderstorms likely. Stay indoors if possible.' },
    { date: '2026-12-08', tempMax: 26, tempMin: 16, precipProbability: 30, windSpeed: 13, sunrise: '2026-12-08T07:01:00+05:30', sunset: '2026-12-08T17:43:00+05:30', condition: { code: 'fog', label: 'Fog', isDay: true }, headline: 'Morning fog', summary: 'Dense fog early, clearing by midday.' },
    { date: '2026-12-09', tempMax: 29, tempMin: 15, precipProbability: 5, windSpeed: 9, sunrise: '2026-12-09T07:01:00+05:30', sunset: '2026-12-09T17:43:00+05:30', condition: { code: 'clear', label: 'Clear', isDay: true }, headline: 'Back to clear skies', summary: 'Sunny and calm.' }
  ],
  alerts: [], // an empty list means no active alerts
  meta: { fetchedAt: '2026-12-03T13:55:00+05:30', isStale: false, provider: 'mock' }
}

// Fake "weather for any city": reuses the Ashta data, but with the requested
// name, country and position, and a small temperature shift so you can SEE it change.
export function getMockWeatherFor(
  name: string,     // city name to show
  lat: number,      // latitude of the city
  lon: number,      // longitude of the city
  country?: string  // country code; falls back to the Ashta one if not given
): WeatherResponse {
  const offset = (name.length % 7) - 3 // a fake but stable shift between -3 and +3 degrees
  return {
    ...mockWeather, // start from the Ashta data
    // Swap in the requested city details.
    location: { ...mockWeather.location, name, lat, lon, country: country ?? mockWeather.location.country },
    // Shift today's temperatures.
    current: {
      ...mockWeather.current,
      temperature: mockWeather.current.temperature + offset,
      feelsLike: mockWeather.current.feelsLike + offset
    },
    // Shift every forecast day too.
    daily: mockWeather.daily.map((d) => ({
      ...d,
      tempMax: d.tempMax + offset,
      tempMin: d.tempMin + offset
    }))
  }
}

// Fake summaries for the saved cities, keyed by city id.
const mockSummaries: Record<string, CitySummary> = {
  ashta: { id: 'ashta', name: 'Ashta', temperature: 27, tempMax: 29, tempMin: 14, condition: { code: 'partly_cloudy', label: 'Partly cloudy', isDay: true } },
  bhopal: { id: 'bhopal', name: 'Bhopal', temperature: 25, tempMax: 28, tempMin: 15, condition: { code: 'clear', label: 'Clear', isDay: true } },
  indore: { id: 'indore', name: 'Indore', temperature: 23, tempMax: 26, tempMin: 16, condition: { code: 'rain', label: 'Rain', isDay: true } }
}

// Mock version of the /weather/summary call.
// It takes the ids of the saved cities and returns one summary per id.
export async function getMockSummary(ids: string[]): Promise<CitySummary[]> {
  // Wait 300 ms so loading states behave like a real network call.
  await new Promise((resolve) => setTimeout(resolve, 300))
  // Keep the order the caller asked for, and skip ids we have no data for.
  return ids.map((id) => mockSummaries[id]).filter((s): s is CitySummary => Boolean(s))
}