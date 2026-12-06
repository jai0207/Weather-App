// The browser already knows every country name in many languages, so we ask it instead of keeping our own list.
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })

// Turns a two-letter country code into a full name: "IN" -> "India", "CN" -> "China".
// Anything that is not a two-letter code (for example a backend that already sends "India") is returned unchanged.
export function countryName(code?: string): string {
  if (!code) return ''                                  // nothing to convert
  if (!/^[A-Za-z]{2}$/.test(code)) return code          // not a two-letter code: keep it as it is
  try {
    return regionNames.of(code.toUpperCase()) ?? code   // "in" -> "IN" -> "India"; unknown code -> the code itself
  } catch {
    return code                                         // an invalid code must never crash the screen
  }
}