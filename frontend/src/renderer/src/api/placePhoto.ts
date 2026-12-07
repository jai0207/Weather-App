// What we hand to the screen when a photo is found.
export interface PlacePhoto {
  url: string    // the picture used as the full-screen background
  title: string  // the page it came from, e.g. "Shanghai"
  credit: string // link to that page, so we can credit the source
}

// The few fields we use from Wikipedia's "summary" answer.
interface WikiSummary {
  type?: string
  title?: string
  content_urls?: { desktop?: { page?: string } }
  thumbnail?: { source: string; width: number; height: number }
  originalimage?: { source: string; width: number; height: number }
}

// Wikimedia only serves pictures in fixed widths (20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840).
// Any other width, like 1600, is rejected, so we use 1920.
const PHOTO_WIDTH = 1920

// Originals wider than this are too heavy to use directly.
const MAX_ORIGINAL_WIDTH = 2400

// Remember answers, so opening the same place again doesn't download again.
const cache = new Map<string, PlacePhoto | null>()

// Ask Wikipedia about one page title and pull out a photo, or null if there isn't one.
async function getPhotoFor(title: string): Promise<PlacePhoto | null> {
  const res = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
  )
  if (!res.ok) return null                          // page not found
  const data = (await res.json()) as WikiSummary
  if (data.type === 'disambiguation') return null   // "Springfield could mean 20 places": skip
  const original = data.originalimage
  if (!original) return null                        // the page has no picture

  // Huge originals (several MB) make the screen slow, so use a 1920px version instead.
  let url = original.source
  if (original.width > MAX_ORIGINAL_WIDTH && data.thumbnail) {
    url = data.thumbnail.source.replace(/\/\d+px-/, `/${PHOTO_WIDTH}px-`)
  }
  return { url, title: data.title ?? title, credit: data.content_urls?.desktop?.page ?? '' }
}

// Turns a country code like "CN" into "China" (built into the browser, works for every country).
export function countryName(code?: string): string | undefined {
  if (!code) return undefined
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code.toUpperCase())
  } catch {
    return undefined // not a valid code
  }
}

// Find a photo for a city; if the city has none, try its country.
export async function fetchPlacePhoto(city: string, countryCode?: string): Promise<PlacePhoto | null> {
  const key = `${city}|${countryCode ?? ''}`
  if (cache.has(key)) return cache.get(key) ?? null
  try {
    let photo = await getPhotoFor(city)
    const country = countryName(countryCode)
    if (!photo && country) photo = await getPhotoFor(country)
    cache.set(key, photo) // remember the result, including "no photo"
    return photo
  } catch {
    return null // network problem: don't remember it, so we can try again later
  }
}