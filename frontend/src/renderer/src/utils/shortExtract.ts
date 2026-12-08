// Short forms that end in a period but do NOT end a sentence ("St. Louis", "Mt. Fuji", "e.g. this").
const ABBREVIATIONS = new Set([
  'st', 'mt', 'dr', 'mr', 'mrs', 'ms', 'jr', 'sr', 'vs', 'ca', 'no', 'co', 'ft', 'e.g', 'i.e', 'approx'
])

// Removes "(...)" groups: Wikipedia puts pronunciations and translations there, which clutter a small card.
function stripBrackets(text: string): string {
  let result = text
  for (let i = 0; i < 3; i++) {
    result = result.replace(/\s*[(（][^()（）]*[)）]/g, '') // nested groups need a few passes
  }
  return result
}

// Splits a text into sentences. It also understands the sentence endings of Chinese, Japanese, Hindi and Arabic.
function splitSentences(text: string): string[] {
  const sentences: string[] = []                                  // the finished sentences
  let start = 0                                                   // where the current sentence began
  // Ending 1: a mark that needs no space after it (Chinese, Japanese, Hindi, Arabic).
  // Ending 2: a Latin mark followed by a space or the end of the text.
  const ending = /[。！？।؟]+|[.!?]+["')\]”’]*(?=\s|$)/g

  for (const match of text.matchAll(ending)) {
    const at = match.index ?? 0                                   // position of the mark
    const end = at + match[0].length                              // position right after it
    if (match[0].startsWith('.')) {
      const before = /(\S+)$/.exec(text.slice(start, at))         // the last word before the period
      const word = before ? before[1] : ''
      const isInitials = /^(\p{Lu}\.)*\p{Lu}$/u.test(word)        // "J" in "J. Smith", "U.S" in "U.S. Navy"
      if (isInitials || ABBREVIATIONS.has(word.toLowerCase())) continue // not a real sentence end
    }
    sentences.push(text.slice(start, end).trim())
    start = end
  }

  const rest = text.slice(start).trim()                           // anything after the last ending mark
  if (rest) sentences.push(rest)
  return sentences
}

// Shortens a Wikipedia extract to at most "maxSentences" sentences and "maxChars" characters,
// always cutting where a sentence ends.
export function shortExtract(text: string, maxChars = 280, maxSentences = 3): string {
  const clean = stripBrackets(text)
    .replace(/\s+/g, ' ')                                         // one space between words
    .replace(/\s+([,.;:])/g, '$1')                                // no space before a comma or period
    .trim()
  const sentences = splitSentences(clean)
  if (sentences.length === 0) return ''

  let result = ''
  for (const sentence of sentences.slice(0, maxSentences)) {
    const glue = result === '' || /[。！？]$/.test(result) ? '' : ' ' // Chinese and Japanese need no space between sentences
    const next = result + glue + sentence
    if (next.length > maxChars) break                             // adding this sentence would be too long
    result = next
  }
  if (result !== '') return result

  // The very first sentence is already too long: cut it at a word and add "…".
  const cut = sentences[0].slice(0, maxChars - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return (lastSpace > maxChars / 2 ? cut.slice(0, lastSpace) : cut).trimEnd() + '…'
}