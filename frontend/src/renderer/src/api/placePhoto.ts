import { placeLanguage } from '../utils/placeLanguage' // the local language of a country
import { shortExtract } from '../utils/shortExtract'   // cuts a long text to 2-3 sentences

// ---------- types ----------

// What we hand to a screen when a photo is found.
export interface PlacePhoto {
  url: string    // the picture used as the background
  title: string  // the page it came from, e.g. "Shanghai"
  credit: string // link to that page, so we can credit the source
}

// The text of a place in its local language.
export interface LocalText {
  lang: string            // Wikipedia language code, e.g. "zh"
  languageLabel: string   // the language's own name, e.g. "中文"
  dir: 'ltr' | 'rtl'      // text direction
  title: string           // the local page title
  description: string     // one line: what kind of place it is
  extract: string         // 2-3 sentences
  pageUrl: string         // link to the local page
}

// Everything the place card shows.
export interface PlaceInfo {
  title: string           // the page the English text came from
  description: string     // one line: what kind of place it is
  extract: string         // 2-3 sentences, cut where a sentence ends
  pageUrl: string         // link to the page (the licence requires a source link)
  fromCountry: boolean    // true when the city had no page and the COUNTRY page was used
  countryLabel: string    // "China", used for the "About China" label
  photo: PlacePhoto | null
  local: LocalText | null // the text in the local language, or null when there is none
}

// What we ask about.
export interface PlaceQuery {
  city: string
  countryCode?: string
  lat?: number   // when both lat and lon are given, a city page must lie near that spot
  lon?: number
}

// The fields we use from Wikipedia's "summary" answer.
interface WikiSummary {
  type?: string
  title?: string
  description?: string
  extract?: string
  coordinates?: { lat: number; lon: number }
  content_urls?: { desktop?: { page?: string } }
  thumbnail?: { source: string; width: number; height: number }
  originalimage?: { source: string; width: number; height: number }
}

// The fields we use from the "language links" answer.
interface LangLinksAnswer {
  query?: { pages?: { langlinks?: { lang: string; title: string }[] }[] }
}

// ---------- settings ----------

// Wikimedia only serves pictures in fixed widths (20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840).
// Any other width, like 1600, is rejected, so we use 1920.
const PHOTO_WIDTH = 1920

// Originals wider than this are too heavy to use directly.
const MAX_ORIGINAL_WIDTH = 2400

// A city page counts as "the right place" only if its coordinates are within this distance of the click.
const MAX_DISTANCE_KM = 150

// ---------- one shared Wikipedia request ----------

// Every summary is asked for once and remembered (the request itself, so two screens asking at the same time share it).
const summaryCache = new Map<string, Promise<WikiSummary | null>>()

// Asks Wikipedia about one page. Returns null if the page does not exist or is a "could mean many things" page.
// A network problem throws, and is NOT remembered, so it can be tried again later.
function fetchSummary(title: string, lang = 'en'): Promise<WikiSummary | null> {
  const key = `${lang}|${title}`
  const known = summaryCache.get(key)
  if (known) return known

  const request = (async (): Promise<WikiSummary | null> => {
    const res = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)
    if (res.status === 404) return null                          // no such page
    if (!res.ok) throw new Error(`Wikipedia answered ${res.status}`) // a temporary problem: do not remember it
    const data = (await res.json()) as WikiSummary
    return data.type === 'disambiguation' ? null : data          // "Springfield could mean 20 places": skip
  })()

  request.catch(() => summaryCache.delete(key))                  // a failed request is forgotten
  summaryCache.set(key, request)
  return request
}

// Pulls a photo out of a summary, or null if the page has none.
function photoFrom(data: WikiSummary | null, fallbackTitle: string): PlacePhoto | null {
  if (!data) return null
  const original = data.originalimage
  if (!original) return null                                     // the page has no picture

  // Huge originals (several MB) make the screen slow, so use a 1920px version instead.
  let url = original.source
  if (original.width > MAX_ORIGINAL_WIDTH && data.thumbnail) {
    url = data.thumbnail.source.replace(/\/\d+px-/, `/${PHOTO_WIDTH}px-`)
  }
  return { url, title: data.title ?? fallbackTitle, credit: data.content_urls?.desktop?.page ?? '' }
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

// ---------- photo only (used by the Places screen; behaves exactly as before) ----------

const photoCache = new Map<string, PlacePhoto | null>()

// Find a photo for a city; if the city has none, try its country.
export async function fetchPlacePhoto(city: string, countryCode?: string): Promise<PlacePhoto | null> {
  const key = `${city}|${countryCode ?? ''}`
  if (photoCache.has(key)) return photoCache.get(key) ?? null
  try {
    let photo = photoFrom(await fetchSummary(city), city)
    const country = countryName(countryCode)
    if (!photo && country) photo = photoFrom(await fetchSummary(country), country)
    photoCache.set(key, photo) // remember the result, including "no photo"
    return photo
  } catch {
    return null // network problem: don't remember it, so we can try again later
  }
}

// ---------- the full place card data ----------

// Distance in kilometres between two points on Earth.
function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180                                      // degrees -> radians
  const dLat = (bLat - aLat) * rad
  const dLon = (bLon - aLon) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))                      // 6371 km = the radius of the Earth
}

// Is this page really about a place near the given spot?
function isNearby(page: WikiSummary, lat?: number, lon?: number): boolean {
  if (lat === undefined || lon === undefined) return true        // no position given: nothing to compare
  const c = page.coordinates
  if (!c) return false                                           // a real city page has coordinates; one without is probably not a place
  return distanceKm(lat, lon, c.lat, c.lon) <= MAX_DISTANCE_KM
}

// Finds the same page in the local language and returns its short text, or null if there is none.
async function fetchLocalText(englishTitle: string, countryCode?: string): Promise<LocalText | null> {
  const language = placeLanguage(countryCode)
  if (!language) return null                                     // this country has no language to show

  // Ask the English Wikipedia for the link to the article in that language.
  const url =
    'https://en.wikipedia.org/w/api.php?action=query&prop=langlinks&redirects=1&format=json&formatversion=2&origin=*' +
    `&lllang=${language.code}&titles=${encodeURIComponent(englishTitle)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Wikipedia answered ${res.status}`)
  const data = (await res.json()) as LangLinksAnswer
  const localTitle = data.query?.pages?.[0]?.langlinks?.[0]?.title
  if (!localTitle) return null                                   // no article in that language

  const summary = await fetchSummary(localTitle, language.code)  // the short text from that language's Wikipedia
  if (!summary) return null
  const extract = shortExtract(summary.extract ?? '')
  if (!extract) return null

  return {
    lang: language.code,
    languageLabel: language.label,
    dir: language.dir,
    title: summary.title ?? localTitle,
    description: summary.description ?? '',
    extract,
    pageUrl: summary.content_urls?.desktop?.page ?? ''
  }
}

const infoCache = new Map<string, PlaceInfo | null>()

// The key under which one place is remembered.
export function placeInfoKey(q: PlaceQuery): string {
  return `${q.city}|${q.countryCode ?? ''}|${q.lat ?? ''}|${q.lon ?? ''}`
}

// Looks in the memory only. Returns the info, null ("we checked: nothing found"), or undefined ("never asked").
export function peekPlaceInfo(q: PlaceQuery): PlaceInfo | null | undefined {
  return infoCache.get(placeInfoKey(q))
}

// Photo, description, short text and local-language text for one place. Returns null when nothing is found.
export async function fetchPlaceInfo(q: PlaceQuery): Promise<PlaceInfo | null> {
  const key = placeInfoKey(q)
  if (infoCache.has(key)) return infoCache.get(key) ?? null

  try {
    const country = countryName(q.countryCode)

    // Ask for the city page and the country page at the same time (the country page is shared by all its cities).
    const [cityData, countryData] = await Promise.all([
      fetchSummary(q.city),
      country ? fetchSummary(country) : Promise.resolve(null)
    ])

    // The city page is used only if it has text AND lies near the place that was clicked.
    const useCity = cityData !== null && Boolean(cityData.extract) && isNearby(cityData, q.lat, q.lon)
    const text = useCity ? cityData : countryData                // otherwise the country page
    if (!text || !text.extract) {
      infoCache.set(key, null)                                   // nothing to show; remember that we checked
      return null
    }

    const fromCountry = !useCity
    // The photo comes from the page the text came from; if that page has none, the country's photo.
    const photo = photoFrom(text, q.city) ?? photoFrom(countryData, country ?? '')

    // The local-language text. If only this step fails, the English info is still shown (but not remembered).
    let local: LocalText | null = null
    let localFailed = false
    try {
      local = await fetchLocalText(text.title ?? q.city, q.countryCode)
    } catch {
      localFailed = true
    }

    const info: PlaceInfo = {
      title: text.title ?? q.city,
      description: text.description ?? '',
      extract: shortExtract(text.extract),
      pageUrl: text.content_urls?.desktop?.page ?? '',
      fromCountry,
      countryLabel: country ?? '',
      photo,
      local
    }
    if (!localFailed) infoCache.set(key, info)                   // remember it, unless the local text should be retried
    return info
  } catch {
    return null // network problem: don't remember it, so we can try again later
  }
}