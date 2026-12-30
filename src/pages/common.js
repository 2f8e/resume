// What several pages use: fields for a month, a day and one of a few, and words with a number.
import { readWhen, showWhen } from '../parts/resume-dates.js'
import { button, h } from '../shell/dom.js'
import { dayPick, monthPick } from '../shell/calendar.js'
import { dayAt, dayPlus } from '../shell/dates.js'
import { openMenu } from '../shell/listpage.js'
import { stretchPick } from '../shell/clockpick.js'
import { readTime, timeOf, timeWords } from '../parts/around-read.js'

export const count = (n, one, many) => n + ' ' + (n === 1 ? one : many)
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const todayOf = (ctx) => dayAt(ctx.now())
/** A day that is over: 'today', 'yesterday', 'Jan 8', 'Jan 8, 2025'. */
export const beenWords = (day, today) => (day === today ? 'today' : day === dayPlus(today, -1) ? 'yesterday' : MONTHS[+day.slice(5, 7) - 1] + ' ' + +day.slice(8) + (day.slice(0, 4) === today.slice(0, 4) ? '' : ', ' + day.slice(0, 4)))
/** The weekday a week begins with where this browser is at home: Sunday in the United States, Monday in most of Europe. */
function firstWeekday() {
  try {
    const here = new Intl.Locale(navigator.language)
    return (here.getWeekInfo ? here.getWeekInfo() : here.weekInfo).firstDay % 7
  } catch (err) {
    return 1
  }
}
/** What the dates of each kind are called. Without `end` there is one date; `still`: the words of the tick for what goes on. */
const SPAN = { start: 'From', end: 'To' }
const DATES = {
  job: { ...SPAN, still: 'I still work here' }, education: { ...SPAN, still: 'I still study here' }, project: { ...SPAN, still: 'It is still going on' }, volunteer: { ...SPAN, still: 'I still do this' }, other: { ...SPAN, still: 'It is still going on' },
  certificate: { start: 'Given', end: 'Valid until' }, award: { start: 'When' }, publication: { start: 'When' },
}
export const datesOf = (kind) => DATES[kind]
/** The same for a day that may be to come: 'tomorrow'. */
export const dayWords = (day, today) => (day === dayPlus(today, 1) ? 'tomorrow' : beenWords(day, today))
/** A field for a month, a year or a day, typed or chosen; with `now` it also takes "now". `near()`: where an empty calendar opens. */
export const whenField = (ctx, { now = false, near } = {}) => ({ placeholder: 'Mar 2021', read: (text) => readWhen(text, { now }), show: (value) => (value === 'now' ? 'now' : showWhen(value, 'day')), pick: monthPick(ctx, { first: firstWeekday, near }) })
/** A field for a day, as 2027-01-08. `ahead`: one that is mostly still to come. */
export const dayField = (ctx, ahead = false) => ({
  placeholder: '2027-01-08',
  read: (text) => (/^\d{4}-\d\d-\d\d$/.test(text.trim()) && dayPlus(text.trim(), 0) === text.trim() ? { value: text.trim() } : { problem: 'Not a day. Try \u201c2027-01-08\u201d.' }),
  show: (day) => day,
  pick: dayPick(ctx, { first: firstWeekday, quick: ahead ? [{ label: 'Tomorrow', days: 1 }, { label: 'In a week', days: 7 }] : [{ label: 'Today', days: 0 }, { label: 'Yesterday', days: -1 }] }),
})

/** Whether the clock here is read with am and pm. */
export function halfDay() {
  try {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 === true
  } catch (err) {
    return false
  }
}
/** A field for a time, or from when to when. */
export function timeField(ctx) {
  const show = (value) => timeWords(value, halfDay())
  return { placeholder: '10:00-10:45', read: readTime, show, pick: stretchPick(ctx, { read: readTime, show, stretch(value) {
    const time = timeOf(value)
    return time && { from: time.from, till: time.till === null ? (time.from + 60) % 1440 : time.till, minutes: time.till === null ? 60 : (time.till - time.from + 1440) % 1440 }
  }, lengths: [15, 30, 45, 60, 90, 120] }) }
}

/** One of a few for a field of a record, all in sight, changed at once. `options`: [[id, label]] → { el, paint() } */
export function choiceField(ctx, { id, field, label, options, test }) {
  const { store } = ctx
  const pick = (value) => ctx.act('Change ' + label.toLowerCase(), () => store.tx('Change ' + label.toLowerCase(), (t) => t.update(id(), { [field]: value })))
  const all = options.map(([value, words]) => ({ value, el: h('button', { type: 'button', class: 'pf-seg-btn', test: test + '-' + value, onclick: () => pick(value) }, words) }))
  return {
    el: h('div', { class: 'pf-field' }, h('span', { class: 'pf-field-label' }, label), h('div', { class: 'pf-seg', role: 'group', 'aria-label': label, test }, all.map((one) => one.el))),
    paint() {
      const rec = store.get(id())
      if (!rec) return
      for (const one of all) {
        one.el.setAttribute('aria-pressed', String(store.value(rec, field) === one.value))
        one.el.disabled = ctx.frozen()
      }
    },
  }
}

/** A tick with its words, for anything that is on or off. `read()` → { on, label, line }; `set(on)` changes it. → { el, paint() } */
export function tick(ctx, { test, id, read, set, strong }) {
  const label = h('span', { class: 'rs-tick-label', 'data-strong': strong ? 'true' : null })
  const line = h('span', { class: 'rs-tick-line' })
  const input = h('input', { type: 'checkbox', test, id, onchange: () => set(input.checked) })
  return {
    el: h('label', { class: 'pf-check rs-tick' }, input, h('span', { class: 'rs-tick-words' }, label, line)),
    paint() {
      const now = read()
      input.checked = now.on
      input.disabled = ctx.frozen()
      if (label.textContent !== now.label) label.textContent = now.label
      const said = now.line || ''
      if (line.textContent !== said) line.textContent = said
      line.hidden = !said
    },
  }
}

/** The "⋯" of a row that has a place among others: up, down, away with it. */
export function rowMenu(ctx, { test, label, rec, siblings, more = () => [], remove }) {
  const { store } = ctx
  const move = (to) => ctx.act('Move', () => store.tx('Move', (t) => t.move(rec().id, to)))
  const el = button('', { class: 'pf-icon-btn', test, icon: 'more', label, 'aria-haspopup': 'menu', onclick: () => {
    const all = siblings()
    const at = all.findIndex((one) => one.id === rec().id)
    openMenu(ctx, el, [
      ...more(),
      at > 0 && { label: 'Move up', icon: 'up', test: test + '-up', run: () => move({ before: all[at - 1].id }) },
      at >= 0 && at < all.length - 1 && { label: 'Move down', icon: 'down', test: test + '-down', run: () => move({ after: all[at + 1].id }) },
      { label: 'Delete', icon: 'trash', danger: true, test: test + '-delete', run: remove },
    ])
  } })
  return el
}
