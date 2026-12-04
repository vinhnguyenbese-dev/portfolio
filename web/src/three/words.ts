const ARROW = /^(→|->|=>)$/
// A short Latin unit after a number: s, ms, MB, %, CPU... Vietnamese words carry diacritics, so
// "300 đơn" or "3.6 lên" still break as usual.
const UNIT = /^(%|[A-Za-z]{1,3})[.,;:)]?$/
const ENDS_IN_DIGIT = /\d$/
// A figure: starts with a digit, perhaps after one sign or bracket ("(27", "~3", "-5").
const FIGURE = /^\W?\d/

/**
 * Splits a line of text into the pieces line wrapping may not break: usually single words, but a
 * number stays with its unit ("0.9 s") and an arrow between two figures stays with both
 * ("27 s → 0.9 s"), so a result never reads "27 s → 0.9" with "s" on the next line. An arrow
 * between words ("handler → service") breaks as usual, so no piece grows past a short figure.
 */
export function wrapUnits(text: string): string[] {
  const out: string[] = []
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const prev = out.at(-1)
    const glue =
      prev !== undefined &&
      ((ENDS_IN_DIGIT.test(prev) && UNIT.test(word)) ||
        (ARROW.test(word) && FIGURE.test(prev)) ||
        (ARROW.test(prev.split(' ').at(-1)!) && FIGURE.test(prev) && FIGURE.test(word)))
    if (glue) out[out.length - 1] = `${prev} ${word}`
    else out.push(word)
  }
  return out
}
