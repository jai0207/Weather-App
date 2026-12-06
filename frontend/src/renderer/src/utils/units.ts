import type { Units } from '../state/settings' // "metric" or "imperial"

// Converts a temperature to the unit the user chose.
// "from" is the unit the data came in, as the backend wrote it ("C", "°C", "F"...).
export function convertTemp(value: number, from: string, to: Units): number {
  const fromF = from.toUpperCase().includes('F')                       // true if the data is already Fahrenheit
  if (to === 'imperial') return fromF ? value : (value * 9) / 5 + 32   // C -> F, or keep as it is
  return fromF ? ((value - 32) * 5) / 9 : value                        // F -> C, or keep as it is
}

// Converts a wind speed to the unit the user chose.
export function convertSpeed(value: number, from: string, to: Units): number {
  const f = from.toLowerCase()                                         // "km/h", "mph", "m/s"
  const kmh = f.includes('mph') ? value * 1.609344 : f.includes('m/s') ? value * 3.6 : value // first bring it to km/h
  return to === 'imperial' ? kmh / 1.609344 : kmh                      // then to the unit that was chosen
}

// The letter shown after a temperature: "C" or "F".
export const tempSymbol = (to: Units): string => (to === 'imperial' ? 'F' : 'C')

// The text shown after a wind speed: "km/h" or "mph".
export const speedLabel = (to: Units): string => (to === 'imperial' ? 'mph' : 'km/h')