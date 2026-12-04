import type { WeatherResponse } from './types'
import { mockWeather } from './mockWeather'

// One switch to flip between fake data and your partner's real backend.
const USE_MOCK = true

// Where the real backend lives. Change this once your partner has a URL.
const BASE_URL = 'http://localhost:3000'

// "async" means this function returns a Promise (a value that arrives later).
// "Promise<WeatherResponse>" tells TypeScript what the value will be when it arrives.
export async function fetchWeather(
  lat: number,                          // latitude of the place
  lon: number,                          // longitude of the place
  units: 'metric' | 'imperial' = 'metric' // default is metric if not given
): Promise<WeatherResponse> {
  if (USE_MOCK) {
    // Wait 400 ms to imitate a real network delay, so we can test loading states later.
    await new Promise((resolve) => setTimeout(resolve, 400))
    return mockWeather // send back the fake data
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