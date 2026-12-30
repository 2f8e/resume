// What the pages and the commands need to know about applications. Pure: nothing here changes anything.
import { contentOf, isBare, personOf, reachOf } from './resume-read.js'
import { ACCENTS, TEMPLATES } from './resume.js'

/** The states of an application, in the order they usually come. `closed`: nothing is to be done any more. */
export const STATES = Object.freeze({
  saved: { word: 'Not sent yet', tone: 'plain' },
  applied: { word: 'Applied', tone: 'info' },
  interview: { word: 'Interview', tone: 'info' },
  offer: { word: 'Offer', tone: 'good' },
  accepted: { word: 'Accepted', tone: 'good', closed: true },
  rejected: { word: 'They said no', tone: 'plain', closed: true },
  withdrawn: { word: 'Withdrawn', tone: 'plain', closed: true },
})
/** What can stand in the history of one. A state is told there, too, on the day it came. */
export const STEPS = Object.freeze({ followup: 'Follow up', call: 'Call or email', interview: 'Interview', task: 'Test task', note: 'Note', applied: 'Applied', offer: 'Offer', accepted: 'Accepted', rejected: 'They said no', withdrawn: 'Withdrawn' })
export const PLANNED = Object.freeze(['interview', 'call', 'task', 'followup', 'note'])

export const stateOf = (store, app) => (Object.hasOwn(STATES, store.value(app, 'state') || '') ? store.value(app, 'state') : 'saved')
export const isClosed = (store, app) => STATES[stateOf(store, app)].closed === true
export const stepWord = (store, step) => (Object.hasOwn(STEPS, store.value(step, 'kind') || '') ? STEPS[store.value(step, 'kind')] : 'Note')
export const titleOfApplication = (store, app) => [store.value(app, 'company'), store.value(app, 'role')].filter(Boolean).join(', ')
export const applicationsWith = (store, resume) => store.list('application').filter((app) => store.value(app, 'resume') === resume)
export const resumeFor = (store, app) => store.get(store.value(app, 'resume') || '-') || null

const byDay = (store) => (a, b) => (store.value(a, 'day') || '').localeCompare(store.value(b, 'day') || '')
/** Its history: what is still to come, the next first, and what has been, the latest first. */
export function stepsOf(store, id) {
  const all = store.children(id, 'step')
  const open = (one) => store.value(one, 'open') === true
  return { ahead: all.filter(open).sort(byDay(store)), done: all.filter((one) => !open(one)).reverse().sort((a, b) => byDay(store)(b, a)) }
}
const days = (from, to) => Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000)
export const QUIET = 14 // days without a word, after which somebody may ask
/**
 * What an application needs from the person today, or null: { what: 'due', step } for something planned that has come, or
 * { what: 'answer', day } when they wait for one to their offer within the week, or
 * { what: 'quiet', days } when nothing was heard and nothing is planned.
 */
export function needOf(store, app, today) {
  if (isClosed(store, app)) return null
  const { ahead, done } = stepsOf(store, app.id)
  const due = ahead.find((one) => (store.value(one, 'day') || '') <= today)
  if (due) return { what: 'due', step: due }
  const until = stateOf(store, app) === 'offer' ? store.value(app, 'offerUntil') : null
  if (until && days(today, until) <= 3) return { what: 'answer', day: until }
  const last = done.map((one) => store.value(one, 'day')).filter(Boolean)[0]
  if (ahead.length || !last || stateOf(store, app) === 'saved') return null
  const quiet = days(last, today)
  return quiet >= QUIET ? { what: 'quiet', days: quiet } : null
}
/** The day it was sent first, by its history: a corrected version may have followed. */
export const dayApplied = (store, app) => stepsOf(store, app.id).done.filter((one) => store.value(one, 'kind') === 'applied').map((one) => store.value(one, 'day')).pop() || (sentOf(store, app) || {}).day || null

// ---- the letter ----

export const hasLetter = (store, app) => !!(store.value(app, 'letter') || '').trim()
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** The day as a letter says it: "December 29, 2026", or "29 December 2026" on A4. */
const letterDay = (day, paper) => {
  const [year, month, nth] = day.split('-').map(Number)
  return paper === 'a4' ? nth + ' ' + MONTHS[month - 1] + ' ' + year : MONTHS[month - 1] + ' ' + nth + ', ' + year
}
/**
 * What stands on the cover letter, and nothing else of the application: the only thing a page, a text and a PDF of it are given.
 * It looks like the resume that goes with it. Without one it has every way to reach the person.
 */
export function letterContent(store, app, day) {
  const resume = resumeFor(store, app)
  const like = resume ? contentOf(store, resume) : { template: 'classic', accent: 'ink', paper: 'letter', headline: personOf(store).headline, contacts: store.list('contact').map((rec) => ({ kind: store.value(rec, 'kind'), ...reachOf(store.value(rec, 'kind'), store.value(rec, 'value')) })) }
  const value = (field) => store.value(app, field) || ''
  return {
    name: personOf(store).name, headline: like.headline, contacts: like.contacts, sections: [], template: like.template, accent: like.accent, paper: like.paper, size: 'normal', fit: 'one',
    letter: { day: letterDay(day, like.paper), to: value('letterTo'), text: value('letter'), close: value('letterClose') || 'Sincerely,' },
  }
}
/** The letter as text, for a form or an email: without the head, which nobody types into one. */
export const letterText = ({ letter, name }) => [letter.text.trim(), [letter.close, name].filter(Boolean).join('\n')].filter(Boolean).join('\n\n').replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, '$1').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)') + '\n'

// ---- what was sent ----

const str = (value) => (typeof value === 'string' ? value : '')
const list = (value) => (Array.isArray(value) ? value.filter((one) => one && typeof one === 'object') : [])
/** Content that was kept, made whole again: it comes from a file that anybody may have changed by hand. null when it is none. */
function kept(raw) {
  if (!raw || typeof raw !== 'object') return null
  const letter = raw.letter && typeof raw.letter === 'object' ? { letter: { day: str(raw.letter.day), to: str(raw.letter.to), text: str(raw.letter.text), close: str(raw.letter.close) } } : {}
  const link = (one) => (/^(https?:|mailto:|tel:)/i.test(str(one.link)) ? one.link : null)
  const section = (one) => {
    const head = { id: str(one.id), title: str(one.title) }
    if (one.kind === 'text') return { ...head, kind: 'text', text: str(one.text) }
    if (one.kind === 'skills') return { ...head, kind: 'skills', groups: list(one.groups).map((group) => ({ name: str(group.name), items: list(group.items).map((item) => ({ name: str(item.name), level: str(item.level) })) })) }
    return { ...head, kind: 'entries', entries: list(one.entries).map((entry) => ({
      title: str(entry.title), org: str(entry.org), place: str(entry.place), when: str(entry.when), about: str(entry.about),
      web: entry.web && typeof entry.web === 'object' && link(entry.web) ? { text: str(entry.web.text), link: link(entry.web) } : null,
      points: (Array.isArray(entry.points) ? entry.points : []).map(str).filter(Boolean), details: list(entry.details).map((detail) => ({ label: str(detail.label), value: str(detail.value) })),
    })) }
  }
  const one = (value, of) => (of.includes(value) ? value : of[0])
  return {
    name: str(raw.name), headline: str(raw.headline), contacts: list(raw.contacts).map((way) => ({ kind: str(way.kind), text: str(way.text), link: link(way) })), sections: list(raw.sections).map(section),
    template: one(raw.template, TEMPLATES), accent: one(raw.accent, ACCENTS), paper: one(raw.paper, ['letter', 'a4']), size: one(raw.size, ['normal', 'small', 'large']), fit: one(raw.fit, ['any', 'one', 'two']), ...letter,
  }
}
/** What went out, as it was on that day: { day, resume, letter, mail }, or null. Nothing that is changed since changes it. */
export const sentOf = (store, app) => copyOf(store.value(app, 'sent'))
/** The email that the app began to send, while nobody knows what became of it: { at } and what went with it, or null. */
export function triedOf(store, app) {
  const raw = store.value(app, 'tried')
  const copy = copyOf(raw)
  return copy && copy.mail ? { at: Number.isFinite(raw.at) ? raw.at : 0, ...copy } : null
}
function copyOf(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const [resume, letter] = [kept(raw.resume), kept(raw.letter)]
  const mail = raw.mail && typeof raw.mail === 'object' && str(raw.mail.to) ? { mail: { to: str(raw.mail.to), subject: str(raw.mail.subject), text: str(raw.mail.text) } } : {}
  return resume || letter || mail.mail ? { day: /^\d{4}-\d\d-\d\d$/.test(raw.day) ? raw.day : null, resume, letter: letter && letter.letter ? letter : null, ...mail } : null
}
/** What would go out now: { resume, letter }, each null when there is none. */
export function papersNow(store, app, today) {
  const resume = resumeFor(store, app)
  const content = resume && contentOf(store, resume)
  return { resume: content && !isBare(content) ? content : null, letter: hasLetter(store, app) ? letterContent(store, app, today) : null }
}
