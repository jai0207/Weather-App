import type { WeatherResponse, CitySummary } from './types'
import { mockWeather, getMockSummary, getMockWeatherFor } from './mockWeather'

// One switch to flip between fake data and your partner's real backend.
const USE_MOCK = false

// Where the real backend lives. Use 127.0.0.1 to match uvicorn directly and avoid IPv6 localhost collisions.
const BASE_URL = 'http://127.0.0.1:8000'

// "async" means this function returns a Promise (a value that arrives later).
// "Promise<WeatherResponse>" tells TypeScript what the value will be when it arrives.
export async function fetchWeather(
  lat: number,                                  // latitude of the place
  lon: number,                                  // longitude of the place
  units: 'metric' | 'imperial' = 'metric',      // default is metric if not given
  name?: string,                                // city name, only used by the mock
  country?: string                              // country code, only used by the mock
): Promise<WeatherResponse> {
  if (USE_MOCK) {
    // Wait 400 ms to imitate a real network delay, so we can test loading states later.
    await new Promise((resolve) => setTimeout(resolve, 400))
    // Fake data, but shaped for THIS city so the screen visibly changes.
    return getMockWeatherFor(name ?? mockWeather.location.name, lat, lon, country)
  }

  // Real request. "await" pauses here until the server answers.
  const response = await fetch(`${BASE_URL}/weather?lat=${lat}&lon=${lon}&units=${units}`)

  // response.ok is false for HTTP errors like 404 or 500.
  if (!response.ok) {
    throw new Error(`Weather request failed: ${response.status}`) // the caller will catch this
  }

  // Parse the JSON body and tell TypeScript it matches our contract.
  return (await response.json()) as WeatherResponse
}

// The minimum we must tell the backend about each saved city.
// The backend needs lat/lon to look up weather; id lets us match answers to cards.
export interface CityRef {
  id: string   // same id as in the locations store
  name: string // shown on the card
  lat: number
  lon: number
}

// Fetch the short summaries for all saved cities in ONE request.
// Returns one CitySummary per city, in the same order we asked.
export async function fetchSummary(cities: CityRef[]): Promise<CitySummary[]> {
  if (USE_MOCK) {
    // Mock mode: the fake data only needs the ids.
    return getMockSummary(cities.map((c) => c.id))
  }

  // Real request: POST because we send a list of cities in the body.
  const response = await fetch(`${BASE_URL}/weather/summary`, {
    method: 'POST', // we are sending data, not just asking for it
    headers: { 'Content-Type': 'application/json' }, // tells the server the body is JSON
    body: JSON.stringify({ cities }) // turn our list into JSON text
  })

  // Same error handling as fetchWeather: HTTP errors become exceptions.
  if (!response.ok) {
    throw new Error(`Summary request failed: ${response.status}`)
  }

  // Parse the JSON and tell TypeScript it matches our contract.
  return (await response.json()) as CitySummary[]
}