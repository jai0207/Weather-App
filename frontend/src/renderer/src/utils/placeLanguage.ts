// A language the card can show next to English.
export interface PlaceLanguage {
  code: string          // Wikipedia language code, e.g. "zh"
  label: string         // the language's own name, e.g. "中文"
  dir: 'ltr' | 'rtl'    // text direction
}

// Country code -> the main local language (a Wikipedia language code).
// English-speaking countries are left out on purpose: they have no second language to show.
// A country that is missing here simply gets no language switch.
const COUNTRY_LANGUAGE: Record<string, string> = {
  CN: 'zh', TW: 'zh', HK: 'zh', MO: 'zh', JP: 'ja', KR: 'ko', KP: 'ko', MN: 'mn',
  IN: 'hi', PK: 'ur', BD: 'bn', LK: 'si', NP: 'ne', AF: 'fa', IR: 'fa',
  TH: 'th', VN: 'vi', ID: 'id', MY: 'ms', PH: 'tl', KH: 'km', LA: 'lo', MM: 'my',
  RU: 'ru', UA: 'uk', DE: 'de', AT: 'de', CH: 'de', LI: 'de', FR: 'fr',
  ES: 'es', MX: 'es', AR: 'es', CL: 'es', CO: 'es', PE: 'es', VE: 'es', EC: 'es', BO: 'es',
  UY: 'es', PY: 'es', CU: 'es', DO: 'es', GT: 'es', HN: 'es', SV: 'es', NI: 'es', CR: 'es', PA: 'es',
  PT: 'pt', BR: 'pt', IT: 'it', NL: 'nl', PL: 'pl', CZ: 'cs', SK: 'sk', HU: 'hu', RO: 'ro', BG: 'bg',
  GR: 'el', CY: 'el', TR: 'tr', SE: 'sv', NO: 'no', DK: 'da', FI: 'fi', IS: 'is', EE: 'et', LV: 'lv',
  LT: 'lt', SI: 'sl', HR: 'hr', RS: 'sr', BA: 'bs', MK: 'mk', AL: 'sq', GE: 'ka', AM: 'hy', AZ: 'az', UZ: 'uz',
  SA: 'ar', AE: 'ar', QA: 'ar', KW: 'ar', BH: 'ar', OM: 'ar', JO: 'ar', LB: 'ar', SY: 'ar', IQ: 'ar',
  YE: 'ar', EG: 'ar', LY: 'ar', TN: 'ar', DZ: 'ar', MA: 'ar', SD: 'ar', IL: 'he',
  KE: 'sw', TZ: 'sw', ET: 'am'
}

// Languages that are written from right to left.
const RIGHT_TO_LEFT = new Set(['ar', 'he', 'fa', 'ur'])

// Returns the local language of a country, or null when there is none to show.
export function placeLanguage(countryCode?: string): PlaceLanguage | null {
  if (!countryCode) return null
  const code = COUNTRY_LANGUAGE[countryCode.toUpperCase()]
  if (!code) return null

  let label = code
  try {
    // The language's name written in that language: "zh" -> "中文", "de" -> "Deutsch".
    label = new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code
  } catch {
    // an unknown code keeps the plain code as its label
  }
  label = label.charAt(0).toLocaleUpperCase(code) + label.slice(1) // "español" -> "Español"

  return { code, label, dir: RIGHT_TO_LEFT.has(code) ? 'rtl' : 'ltr' }
}