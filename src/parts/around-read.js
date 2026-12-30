// What the pages need to know about answers, people, times, offers and how it goes. Pure: nothing here changes anything.
import { dayApplied, isClosed, stateOf, stepsOf, stepWord, titleOfApplication } from './apply-read.js'
import { personOf, titleOfEntry } from './resume-read.js'

// ---- answers and stories ----

export const isStory = (store, answer) => store.value(answer, 'kind') === 'story'
/** What forms ask again and again, and what is asked in most interviews. */
export const ASKED = Object.freeze({
  form: ['Why do you want to work here?', 'Why are you looking for something new?', 'What pay do you expect?', 'When can you begin?', 'Are you allowed to work in this country?', 'Tell us about yourself in a few sentences'],
  story: ['Something difficult that you solved', 'A mistake, and what you learned from it', 'A conflict at work, and how it ended', 'Something you are proud of', 'A time you led others', 'A time you had to learn something fast'],
  theirs: ['What does a normal week look like?', 'What should be better in half a year, because I am here?', 'Who will I work with every day?', 'How do you decide what is done next?', 'What comes after this conversation, and when?'],
})
export const questionsOf = (store, app, ask) => store.children(app, 'question').filter((one) => (store.value(one, 'ask') === true) === ask)
export const storyLine = (store, answer) => {
  const entry = store.get(store.value(answer, 'entry') || '-')
  return entry ? titleOfEntry(store, entry) : ''
}

// ---- people ----

export const PEOPLE = Object.freeze({ recruiter: 'Recruiter', reference: 'Speaks for you', other: 'Somebody else' })
export const kindOfPerson = (store, person) => (Object.hasOwn(PEOPLE, store.value(person, 'kind') || '') ? store.value(person, 'kind') : 'other')
export const peopleOf = (store, app) => (store.value(app, 'people') || []).map((id) => store.get(id)).filter(Boolean)
export const applicationsOf = (store, person) => store.list('application').filter((app) => (store.value(app, 'people') || []).includes(person))
export const personLine = (store, person) => [store.value(person, 'role'), store.value(person, 'org')].filter(Boolean).join(', ')
/** The people who speak for somebody, as a list to hand over: it is given only when somebody asks for it, and never stands on a resume. */
export function referencesText(store) {
  const all = store.list('person').filter((one) => kindOfPerson(store, one) === 'reference')
  const { name } = personOf(store)
  return all.length ? ['References' + (name ? ' for ' + name : ''), ...all.map((one) => [store.value(one, 'name'), personLine(store, one), [store.value(one, 'phone'), store.value(one, 'email')].filter(Boolean).join(', ')].filter(Boolean).join('\n'))].join('\n\n') + '\n' : ''
}

// ---- a word to them ----

const first = (name) => (name || '').split(',')[0].trim().split(/\s+/)[0]
/** A short email about an application: `kind` 'followup' or 'thanks'. → { to, subject, text } */
export function noteOf(store, app, kind) {
  const value = (field) => store.value(app, field) || ''
  const [person] = peopleOf(store, app)
  const to = /\S+@\S+/.exec(value('reach')) ? /[^\s<>]+@[^\s<>]+/.exec(value('reach'))[0] : (person && store.value(person, 'email')) || ''
  const name = first(value('contact')) || (person ? first(store.value(person, 'name')) : '')
  const role = value('role')
  const company = value('company')
  const me = personOf(store).name
  const hello = 'Hi' + (name ? ' ' + name : '') + ','
  const what = role ? 'the ' + role + ' position' : 'my application'
  const words = kind === 'thanks'
    ? 'Thank you for your time today. I enjoyed our conversation about ' + what + ', and it made me want to work with you more.\n\nIf anything is still open, please ask.'
    : 'I applied for ' + what + (role && company ? ' at ' + company : '') + ' and would like to ask how it stands. I am still very interested.\n\nIf you need anything else from me, please tell me.'
  return { to, subject: (kind === 'thanks' ? 'Thank you' : 'My application') + (role ? ': ' + role : ''), text: [hello, words, 'Best regards,\n' + me].join('\n\n').trimEnd() }
}

// ---- times ----

const two = (n) => String(n).padStart(2, '0')
const CLOCK = /^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/i
function minuteOf(text, half) {
  const m = CLOCK.exec(text.trim())
  if (!m || (!m[2] && !m[3] && !half && +m[1] > 24)) return null
  const part = (m[3] || half || '').toLowerCase().charAt(0)
  const hour = part ? (+m[1] > 12 || +m[1] < 1 ? NaN : (+m[1] % 12) + (part === 'p' ? 12 : 0)) : +m[1]
  const minute = +(m[2] || 0)
  return hour < 24 && minute < 60 ? hour * 60 + minute : null
}
const clock = (minute) => two(Math.floor(minute / 60) % 24) + ':' + two(minute % 60)
/** "10:00", "2pm", "10-11:30", "2:30pm to 3pm" → { value: '14:30-15:00' } or { problem } */
export function readTime(text) {
  const parts = text.trim().split(/\s*(?:-|\u2013|\u2014|\bto\b|\buntil\b)\s*/i)
  const half = /([ap])\.?m\.?\s*$/i.exec(parts[1] || '')
  const till = parts.length === 2 ? minuteOf(parts[1]) : null
  let from = minuteOf(parts[0], /[ap]\.?m/i.test(parts[0]) || !half ? '' : half[1])
  if (half && from !== null && till !== null && from > till && !/[ap]\.?m/i.test(parts[0])) from = minuteOf(parts[0], 'a') // "11-1pm" begins before noon
  if (from === null || parts.length > 2 || (parts.length === 2 && till === null)) return { problem: 'Try \u201c10:00\u201d, \u201c2:30pm\u201d or \u201c10:00-10:45\u201d.' }
  return { value: clock(from) + (till === null ? '' : '-' + clock(till)) }
}
/** What a time holds: { from, till } in minutes, `till` null when nobody said; or null. */
export function timeOf(value) {
  const m = /^(\d\d):(\d\d)(?:-(\d\d):(\d\d))?$/.exec(value || '')
  return m && +m[1] < 24 && +m[2] < 60 ? { from: +m[1] * 60 + +m[2], till: m[3] ? +m[3] * 60 + +m[4] : null } : null
}
/** The time as somebody reads it where they are: `half`, with am and pm. */
export function timeWords(value, half = false) {
  const time = timeOf(value)
  if (!time) return ''
  const one = (minute) => (half ? (Math.floor(minute / 60) % 12 || 12) + (minute % 60 ? ':' + two(minute % 60) : '') + (minute % 1440 < 720 ? ' am' : ' pm') : clock(minute))
  return one(time.from) + (time.till === null ? '' : ' \u2013 ' + one(time.till))
}

/** Text as a calendar takes it (RFC 5545): marks put right, and lines of at most 75 bytes. */
const said = (text) => String(text).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n').replace(/[\0-\x1f]/g, '')
function folded(line) {
  const out = []
  let now = ''
  let size = 0
  for (const letter of line) {
    const n = new TextEncoder().encode(letter).length
    if (size + n > 73) {
      out.push(now)
      now = ' '
      size = 1
    }
    now += letter
    size += n
  }
  return [...out, now].join('\r\n')
}
/**
 * Steps as a calendar file. A time is that of the clock where it happens, whatever zone the calendar is in. A step without one takes the whole day.
 * `stamp`: now, as ISO text. The same step has the same name in every file, so a calendar changes it and has it only once.
 */
export function calendarOf(store, steps, stamp) {
  const at = stamp.replace(/[-:]|\.\d+/g, '')
  const plus = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10).replace(/-/g, '')
  const events = steps.filter((step) => /^\d{4}-\d\d-\d\d$/.test(store.value(step, 'day') || '')).map((step) => {
    const app = store.get(store.value(step, 'application'))
    const day = store.value(step, 'day')
    const time = timeOf(store.value(step, 'time'))
    const till = time && (time.till === null ? time.from + 60 : time.till <= time.from ? time.till + 1440 : time.till)
    const moment = (minute) => plus(day, Math.floor(minute / 1440)) + 'T' + clock(minute % 1440).replace(':', '') + '00'
    const about = [store.value(step, 'text'), app && store.value(app, 'contact') && 'With ' + store.value(app, 'contact'), app && store.value(app, 'link')].filter(Boolean).join('\n')
    const before = time ? 60 + (store.value(step, 'travel') || 0) : 0
    return ['BEGIN:VEVENT', 'UID:' + step.id + '@resume', 'DTSTAMP:' + at,
      ...(time ? ['DTSTART:' + moment(time.from), 'DTEND:' + moment(till)] : ['DTSTART;VALUE=DATE:' + plus(day, 0), 'DTEND;VALUE=DATE:' + plus(day, 1)]),
      'SUMMARY:' + said([stepWord(store, step), app ? titleOfApplication(store, app) : ''].filter(Boolean).join(': ')),
      store.value(step, 'where') && 'LOCATION:' + said(store.value(step, 'where')), about && 'DESCRIPTION:' + said(about),
      ...(time ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + said(stepWord(store, step)), 'TRIGGER:-PT' + before + 'M', 'END:VALARM'] : ['TRANSP:TRANSPARENT']), 'END:VEVENT'].filter(Boolean)
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//2f8e//Resume//EN', 'CALSCALE:GREGORIAN', ...events.flat(), 'END:VCALENDAR'].map(folded).join('\r\n') + '\r\n'
}
/** The steps to come that have a day, of every application that is open; the next first. */
export const datesAhead = (store) => store.list('application').filter((app) => !isClosed(store, app)).flatMap((app) => stepsOf(store, app.id).ahead).filter((step) => store.value(step, 'day')).sort((a, b) => (store.value(a, 'day') + (store.value(a, 'time') || '')).localeCompare(store.value(b, 'day') + (store.value(b, 'time') || '')))

// ---- offers ----

const PER = { year: 1, month: 12 }
/** What an offer comes to: { year, together, hour }, each null when it cannot be known. `hour`: for an hour that is really worked. */
export function offerSums(store, app) {
  const value = (field) => store.value(app, field)
  const pay = value('offerPay')
  const hours = value('hours') || 40
  if (!(pay > 0)) return { year: null, together: null, hour: null }
  const per = value('payPer')
  const year = per === 'hour' ? pay * hours * 52 : pay * (PER[per] || 1)
  const together = year + (value('bonus') || 0)
  const worked = 52 * hours - ((value('daysOff') || 0) * hours) / 5
  return { year, together, hour: worked > 0 ? together / worked : null }
}
export const hasOffer = (store, app) => ['offer', 'accepted'].includes(stateOf(store, app)) || store.value(app, 'offerPay') > 0
export const offersOf = (store) => store.list('application').filter((app) => hasOffer(store, app) && !['rejected', 'withdrawn'].includes(stateOf(store, app)))

// ---- how it goes ----

const ANSWERS = ['interview', 'offer', 'accepted', 'rejected']
/** What became of one that was sent: { sent, answered, days, interview, offer }, or null when it was not sent. */
export function wentOf(store, app) {
  const sent = dayApplied(store, app)
  const state = stateOf(store, app)
  if (!sent) return null
  const { ahead, done } = stepsOf(store, app.id)
  const kinds = [...ahead, ...done].map((step) => store.value(step, 'kind'))
  const heard = done.filter((step) => [...ANSWERS, 'call', 'task'].includes(store.value(step, 'kind')) && (store.value(step, 'day') || '') >= sent).map((step) => store.value(step, 'day')).sort()[0]
  const offer = ['offer', 'accepted'].includes(state) || kinds.includes('offer')
  const interview = offer || state === 'interview' || kinds.includes('interview')
  return { sent, interview, offer, answered: !!heard || interview || ['rejected', 'accepted'].includes(state), days: heard ? Math.round((Date.parse(heard) - Date.parse(sent)) / 86400000) : null }
}
const middle = (list) => {
  const all = list.slice().sort((a, b) => a - b)
  return all.length ? (all.length % 2 ? all[(all.length - 1) / 2] : (all[all.length / 2 - 1] + all[all.length / 2]) / 2) : null
}
/** All that were sent, and the same by resume and by where they were found: { all, resumes, sources }, each { name, sent, answered, interview, offer, days }. */
export function goesOf(store) {
  const each = store.list('application').map((app) => ({ app, went: wentOf(store, app) })).filter((one) => one.went)
  const sum = (name, list) => ({ name, sent: list.length, ...Object.fromEntries(['answered', 'interview', 'offer'].map((what) => [what, list.filter(({ went }) => went[what]).length])), days: middle(list.map(({ went }) => went.days).filter((n) => n !== null)) })
  const by = (nameOf) => {
    const groups = new Map()
    for (const one of each) {
      const name = nameOf(one.app)
      const key = name.toLowerCase()
      groups.set(key, { name: (groups.get(key) || { name }).name, list: [...(groups.get(key) || { list: [] }).list, one] })
    }
    return Array.from(groups.values(), ({ name, list }) => sum(name, list)).sort((a, b) => b.sent - a.sent)
  }
  const resumeName = (app) => {
    const resume = store.get(store.value(app, 'resume') || '-')
    return resume ? store.value(resume, 'name') : ''
  }
  return { all: sum('', each), resumes: by(resumeName), sources: by((app) => (store.value(app, 'source') || '').trim()) }
}

/** The log as a table for another program (CSV). A cell that a table program would run is made a text. */
export function logTable(store) {
  const cell = (value) => {
    const text = String(value ?? '')
    const safe = /^[=+\-@\t\r]/.test(text) ? "'" + text : text
    return /[",\n\r]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe
  }
  const rows = store.list('application').map((app) => {
    const went = wentOf(store, app)
    const [next] = stepsOf(store, app.id).ahead
    const resume = store.get(store.value(app, 'resume') || '-')
    return [store.value(app, 'company'), store.value(app, 'role'), stateOf(store, app), went && went.sent, went && went.answered ? 'yes' : went ? 'no' : '', went && went.days, next ? stepWord(store, next) + ' ' + (store.value(next, 'day') || '') : '', resume ? store.value(resume, 'name') : '', store.value(app, 'source'), store.value(app, 'place'), store.value(app, 'pay'), store.value(app, 'contact'), store.value(app, 'reach'), store.value(app, 'link')]
  })
  return [['Company', 'Role', 'State', 'Applied', 'Answered', 'Days until then', 'Next', 'Resume', 'Found', 'Place', 'Pay', 'Contact', 'Reach', 'Link'], ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}
