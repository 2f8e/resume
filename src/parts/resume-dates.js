// When something was: a year, '2021', or a month, '2021-03'. Nobody remembers the day, and no resume says it. The end can be
// 'now'. Pure.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const NOW = /^(now|present|today|current|currently|ongoing)$/i

const two = (n) => String(n).padStart(2, '0')
const year = (n) => n >= 1900 && n <= 2199
export const isWhen = (value) => value === 'now' || (/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(value || '') && year(+value.slice(0, 4)))

/** What somebody typed → { value } or { problem }. "Mar 2021", "3/2021", "2021-03", "2021"; with `now` also "now". */
export function readWhen(text, { now = false } = {}) {
  const said = text.trim()
  if (NOW.test(said)) return now ? { value: 'now' } : { problem: 'It has begun: when? Try \u201cMar 2021\u201d.' }
  let m = /^(\d{4})$/.exec(said)
  if (m && year(+m[1])) return { value: m[1] }
  m = /^(\d{4})[-/.](\d{1,2})(?:[-/.]\d{1,2})?$/.exec(said)
  if (m && year(+m[1]) && +m[2] >= 1 && +m[2] <= 12) return { value: m[1] + '-' + two(+m[2]) }
  m = /^(\d{1,2})\s*[-/.]\s*(\d{4})$/.exec(said)
  if (m && year(+m[2]) && +m[1] >= 1 && +m[1] <= 12) return { value: m[2] + '-' + two(+m[1]) }
  m = /^([a-z]{3,9})\.?,?\s+(\d{4})$/i.exec(said)
  const at = m ? MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) : -1
  if (at >= 0 && year(+m[2])) return { value: m[2] + '-' + two(at + 1) }
  return { problem: 'Try \u201cMar 2021\u201d or \u201c2021\u201d' + (now ? ', or \u201cnow\u201d.' : '.') }
}

/** 'Mar 2021', '2021', 'Present'. `by`: 'year' leaves the month out. What is no such value is given as it is. */
export function showWhen(value, by = 'month') {
  if (!value) return ''
  if (value === 'now') return 'Present'
  if (!isWhen(value)) return String(value)
  return value.length > 4 && by !== 'year' ? NAMES[+value.slice(5, 7) - 1] + ' ' + value.slice(0, 4) : value.slice(0, 4)
}
/** From when to when: 'Mar 2021 – Present'. Once, when both are the same. */
export function stretchWords(start, end, by) {
  const words = [showWhen(start, by), showWhen(end, by)].filter(Boolean)
  return words[0] === words[1] ? words[0] : words.join(' \u2013 ')
}
/** The end is before the beginning. */
export const isBackwards = (start, end) => isWhen(start) && isWhen(end) && end !== 'now' && end.slice(0, start.length) < start.slice(0, end.length)

const late = (value, usual) => (value === 'now' ? '9999' : isWhen(value) ? (value.length === 4 ? value + '-99' : value) : usual)
/** The newest first: by its end, then by its beginning. What has no day at all stands last. */
export const newestFirst = (a, b) => {
  const [x, y] = [a, b].map((one) => [late(one.end || one.start, ''), late(one.start, '')])
  return x[0] !== y[0] ? (x[0] < y[0] ? 1 : -1) : x[1] !== y[1] ? (x[1] < y[1] ? 1 : -1) : 0
}
