// When something was: a year, '2021', a month, '2021-03', or a day, '2021-03-14'. Few people remember the day, and few resumes
// say it. The end can be 'now'. Pure.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const NOW = /^(now|present|today|current|currently|ongoing)$/i

const two = (n) => String(n).padStart(2, '0')
/** The value for a year, a month and a day of numbers; the last two may be missing. null when there is no such day. */
function whenOfNumbers(year, month, day) {
  if (!(year >= 1900 && year <= 2199)) return null
  if (month === undefined) return String(year)
  if (!(month >= 1 && month <= 12)) return null
  if (day === undefined) return year + '-' + two(month)
  return day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate() ? year + '-' + two(month) + '-' + two(day) : null
}
export const isWhen = (value) => value === 'now' || (/^\d{4}(-\d\d(-\d\d)?)?$/.test(value || '') && whenOfNumbers(...value.split('-').map(Number)) === value)

const nameAt = (word) => MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1
// How a date is typed → [year, month, day]. "3/14/2021" has the month first, "14.3.2021" the day, and so has "14/3/2021"
const FORMS = [
  [/^(\d{4})$/, (y) => [y]],
  [/^(\d{4})[-/.](\d{1,2})$/, (y, m) => [y, m]],
  [/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/, (y, m, d) => [y, m, d]],
  [/^(\d{1,2})\s*[-/.]\s*(\d{4})$/, (m, y) => [y, m]],
  [/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/, (d, m, y) => [y, m, d]],
  [/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/, (m, d, y) => (+m > 12 ? [y, d, m] : [y, m, d])],
  [/^([a-z]{3,9})\.?,?\s+(\d{4})$/i, (m, y) => [y, nameAt(m)]],
  [/^([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i, (m, d, y) => [y, nameAt(m), d]],
  [/^(\d{1,2})(?:st|nd|rd|th|\.)?\s+([a-z]{3,9})\.?,?\s+(\d{4})$/i, (d, m, y) => [y, nameAt(m), d]],
]
/** What somebody typed → { value } or { problem }. "Mar 2021", "3/2021", "2021-03", "2021", "Mar 14, 2021"; with `now` also "now". */
export function readWhen(text, { now = false } = {}) {
  const said = text.trim()
  if (NOW.test(said)) return now ? { value: 'now' } : { problem: 'It has begun: when? Try \u201cMar 2021\u201d.' }
  for (const [form, order] of FORMS) {
    const m = form.exec(said)
    const value = m && whenOfNumbers(...order(...m.slice(1)).map(Number))
    if (value) return { value }
  }
  return { problem: 'Try \u201cMar 2021\u201d or \u201c2021\u201d' + (now ? ', or \u201cnow\u201d.' : '.') }
}

/** 'Mar 14, 2021', 'Mar 2021', '2021', 'Present'. `by`: how exact at most, 'day', 'month' or 'year'. What is no such value is given as it is. */
export function showWhen(value, by = 'month') {
  if (!value) return ''
  if (value === 'now') return 'Present'
  if (!isWhen(value)) return String(value)
  const [year, month, day] = value.split('-')
  if (!month || by === 'year') return year
  return NAMES[+month - 1] + (day && by === 'day' ? ' ' + +day + ',' : '') + ' ' + year
}
/** From when to when: 'Mar 2021 – Present'. Once, when both are the same. */
export function stretchWords(start, end, by) {
  const words = [showWhen(start, by), showWhen(end, by)].filter(Boolean)
  return words[0] === words[1] ? words[0] : words.join(' \u2013 ')
}
/** The end is before the beginning. */
export const isBackwards = (start, end) => isWhen(start) && isWhen(end) && end !== 'now' && end.slice(0, start.length) < start.slice(0, end.length)

const late = (value, usual) => (value === 'now' ? '9999' : isWhen(value) ? value + '-99-99'.slice(value.length - 4) : usual)
/** The newest first: by its end, then by its beginning. What has no day at all stands last. */
export const newestFirst = (a, b) => {
  const [x, y] = [a, b].map((one) => [late(one.end || one.start, ''), late(one.start, '')])
  return x[0] !== y[0] ? (x[0] < y[0] ? 1 : -1) : x[1] !== y[1] ? (x[1] < y[1] ? 1 : -1) : 0
}
