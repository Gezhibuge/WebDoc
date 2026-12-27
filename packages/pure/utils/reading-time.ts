// Tks for issue https://github.com/cworld1/astro-theme-pure/issues/36
// CJK character ranges
const CJK_RANGES = [
  [0x4e00, 0x9fff], // CJK Unified Ideographs
  [0x3400, 0x4dbf], // CJK Extension A
  [0x20000, 0x2a6df], // CJK Extension B
  [0x2a700, 0x2b73f], // CJK Extension C
  [0x2b740, 0x2b81f], // CJK Extension D
  [0x2b820, 0x2ceaf], // CJK Extension E
  [0xf900, 0xfaff], // CJK Compatibility Ideographs
  [0x2f800, 0x2fa1f] // CJK Compatibility Ideographs Supplement
]
// CJK punctuation ranges
const CJK_PUNCTUATION = /[\u3000-\u303F\uff00-\uffef]/

interface ReadingTimeResult {
    text: `${displayed} min`,
  minutes: number
  time: number
  words: number
}

/** Checks whether a Unicode code point belongs to a supported CJK range. */
function isCJK(char: string): boolean {
  const code = char.codePointAt(0) ?? 0
  return CJK_RANGES.some(([start, end]) => code >= start && code <= end)
}

/**
 * Calculates reading time for mixed CJK and whitespace-delimited text.
 * Supplementary-plane characters are iterated as full Unicode code points.
 */
export function getReadingTime(text: string, wordsPerMinute: number = 200): ReadingTimeResult {
  if (!Number.isFinite(wordsPerMinute) || wordsPerMinute <= 0) {
    throw new RangeError('wordsPerMinute must be a finite number greater than zero')
  }

  let words = 0
  let inWord = false
  const characters = Array.from(text)

  for (let i = 0; i < characters.length; i++) {
    const char = characters[i]
    if (isCJK(char)) {
      words++
      // Skip following CJK punctuation
      while (i + 1 < characters.length && CJK_PUNCTUATION.test(characters[i + 1])) {
        i++
      }
      inWord = false
    } else if (/\S/.test(char)) {
      if (!inWord) {
        words++
        inWord = true
      }
    } else {
      inWord = false
    }
  }

  const minutes = words / wordsPerMinute
  const time = Math.round(minutes * 60 * 1000)
  const displayed = Math.ceil(minutes)

  return {
    text: `${displayed} min`,
    minutes,
    time,
    words
  }
}

export default getReadingTime
