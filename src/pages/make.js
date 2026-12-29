// The windows for something new, and for what has no page of its own.
import { add, addPoints, addResume, addSkills } from '../parts/resume-actions.js'
import { isBackwards } from '../parts/resume-dates.js'
import { entriesOf, KIND, reachOf, titleOfEntry, whenOf } from '../parts/resume-read.js'
import { linkSkill } from '../parts/skill-use.js'
import { KINDS } from '../parts/resume.js'
import { LOOKS } from '../parts/resume-layout.js'
import { openFields, openForm } from '../shell/forms.js'
import { h } from '../shell/dom.js'
import { createRows } from '../shell/rows.js'
import { choiceField, datesOf, tick, whenField } from './common.js'

export const REACH = Object.freeze([['email', 'Email'], ['phone', 'Phone'], ['place', 'Place'], ['website', 'Website'], ['linkedin', 'LinkedIn'], ['github', 'GitHub'], ['other', 'Other']])
const EXAMPLE = { email: 'you@example.com', phone: '(555) 010-0100', place: 'Town, State', website: 'example.com', linkedin: 'Your name there, or the address', github: 'Your name there', other: 'What should stand there' }

/** Something in somebody's history. Its page opens, where the rest is added. */
export function newEntry(ctx, kind = 'job') {
  const words = KIND[kind]
  const dates = datesOf(kind)
  let began = null // the calendar of the end opens where it began
  openForm(ctx, {
    test: 'add-entry', title: kind === 'job' ? 'New job' : 'New: ' + words.one.toLowerCase(), submit: 'Add',
    fields: [
      { id: 'title', label: words.title, required: 'What should it be called?' },
      { id: 'org', label: words.org },
      { id: 'start', label: dates.start, kind: 'smart', ...whenField(ctx) },
      ...(dates.end ? [{ id: 'end', label: dates.end, kind: 'smart', when: ({ still }) => !still, ...whenField(ctx, { now: !!dates.still, near: () => began }) }] : []),
      ...(dates.still ? [{ id: 'still', label: dates.still, kind: 'check' }] : []),
      { id: 'place', label: 'Place', more: true, placeholder: 'Town, or Remote' },
      { id: 'points', label: words.points, kind: 'long', placeholder: 'One in each line' },
    ],
    told({ start, end, still }) {
      began = start
      return !still && isBackwards(start, end) ? 'It ends before it begins. Is that right?' : ''
    },
    run({ points, still, ...fields }) {
      if (still) fields.end = 'now'
      const id = add(ctx.store, 'entry', { kind, ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value)) })
      if (points) addPoints(ctx.store, id, points)
      return 'entry/' + id
    },
  })
}

/** `like`: the resume it begins like. `application`: the one it is for. */
export function newResume(ctx, { like, application } = {}) {
  const { store } = ctx
  const others = store.list('resume')
  const label = (rec) => ({ id: rec.id, label: store.value(rec, 'name') })
  const from = like ? store.get(like) : null
  const app = application ? store.get(application) : null
  openForm(ctx, {
    test: 'add-resume', title: 'New resume', submit: 'Make it',
    intro: others.length ? 'It begins like another one, or with everything you have. Then you untick what does not belong.' : 'It begins with everything you have. Then you untick what does not belong, and choose how it looks.',
    fields: [
      { id: 'name', label: 'What do you call it?', value: app ? store.value(app, 'company') : null, required: 'Give it a name. Only you see it.', placeholder: 'Backend jobs, or the name of a company' },
      ...(others.length ? [{ id: 'from', label: 'Begin like', kind: 'pick', value: from ? label(from) : null, none: 'With everything', options: () => others.map(label), placeholder: 'With everything' }] : []),
      ...(from ? [] : [{ id: 'template', label: 'How it looks', kind: 'choice', value: 'classic', options: Object.entries(LOOKS).map(([id, look]) => ({ id, label: look.label })), when: (now) => !(now.from && now.from.id) }]),
      { id: 'grows', label: 'Put on it what I add later', kind: 'check', value: !others.length, more: others.length > 0 },
    ],
    run({ from: other, template, grows, ...fields }) {
      const id = other && other.id ? other.id : null
      return 'resume/' + addResume(store, { ...fields, application, from: id, template: id ? null : template, grows: grows === true })
    },
  })
}

export function newSkill(ctx, group = '', name = null) {
  const { store } = ctx
  const groups = () => Array.from(new Set(store.list('skill').map((rec) => store.value(rec, 'group')).filter(Boolean)))
  openForm(ctx, {
    test: 'add-skill', title: 'New skills', submit: 'Add',
    fields: [
      { id: 'name', label: 'Skills', kind: 'long', value: name, required: 'Write at least one.', placeholder: 'Several at once: Go, Rust, SQL' },
      { id: 'group', label: 'Group', kind: 'pick', value: group ? { id: group, label: group } : null, options: () => groups().map((name) => ({ id: name, label: name })), create: (text) => 'New group \u201c' + text + '\u201d', placeholder: 'Languages, Tools, \u2026' },
      { id: 'level', label: 'Level', more: true, placeholder: 'Fluent, 5 years, \u2026' },
    ],
    run({ name: names, group: into, level }) {
      const made = addSkills(store, names, into ? into.create || into.id : null, level || null)
      ctx.layers.toast(made.length ? (made.length === 1 ? 'Added' : made.length + ' skills added') : 'You have these already', { key: 'skills' })
    },
  })
}

/** The answer of a window that lets somebody choose a kind first, and says how it will stand there. */
export function newContact(ctx) {
  const say = h('p', { class: 'pf-form-told', test: 'add-contact-say' })
  openForm(ctx, {
    test: 'add-contact', title: 'How can they reach you?', submit: 'Add',
    fields: [
      { id: 'kind', label: 'What is it?', kind: 'choice', value: 'email', options: REACH.map(([id, label]) => ({ id, label })) },
      { id: 'value', label: 'What should stand there', required: 'Write what should stand there.' },
      { id: 'say', kind: 'own', el: say, paint: ({ kind, value }) => {
        const shown = value ? reachOf(kind, value) : null
        say.textContent = shown && shown.text !== value.trim() ? 'On a resume: ' + shown.text : 'For example: ' + EXAMPLE[kind]
      } },
    ],
    run: ({ kind, value }) => void add(ctx.store, 'contact', { kind, value }),
  })
}
export const newSummary = (ctx) => openForm(ctx, {
  test: 'add-summary', title: 'New summary', submit: 'Add',
  intro: 'Two or three sentences at the top of a resume. Write one for each kind of job; every resume uses the one that fits.',
  fields: [{ id: 'name', label: 'What do you call it?', placeholder: 'Backend, Management, \u2026' }, { id: 'text', label: 'The summary', kind: 'long', required: 'Write the summary.' }],
  run: ({ name, text }) => void ctx.store.tx('Add summary', (t) => {
    const id = t.create('summary', { name, text })
    for (const { id: at } of ctx.store.list('resume')) if (t.get(at).grows === true && !ctx.store.value(t.get(at), 'summary')) t.update(at, { summary: id })
  }),
})

const away = (ctx, id, what) => () => {
  ctx.store.tx('Delete ' + what, (t) => t.remove(id))
  ctx.sayUndo(what.charAt(0).toUpperCase() + what.slice(1) + ' deleted', what)
}
/** Where a skill was used: a tick for each job, school and project. */
function usedAt(ctx, id) {
  const { store } = ctx
  const list = h('ul', { class: 'rs-ticks', test: 'edit-skill-used' })
  const rows = createRows(store)
  const row = ({ id: entry }) => {
    const box = tick(ctx, {
      test: 'skill-at', id: entry,
      read: () => ({ on: (store.value(store.get(entry), 'skills') || []).includes(id), label: titleOfEntry(store, store.get(entry)), line: whenOf(store, store.get(entry)) }),
      set: (on) => ctx.act('Link skill', () => linkSkill(store, entry, id, on)),
    })
    return { el: h('li', { class: 'rs-tick-row' }, box.el), paint: () => box.paint() }
  }
  const el = h('div', { class: 'pf-field' }, h('span', { class: 'pf-field-label' }, 'Where you used it'), list)
  return { el, paint() {
    const all = entriesOf(store)
    rows.arrange(list, all.map((rec) => rows.of(rec, row)))
    el.hidden = all.length === 0
    rows.sweep()
  } }
}
export const openSkill = (ctx, id) => openFields(ctx, id, {
  test: 'edit-skill', title: 'Skill',
  fields: [{ field: 'name', label: 'Skill', keep: true, test: 'edit-skill-name' }, { field: 'group', label: 'Group', test: 'edit-skill-group' }, { field: 'level', label: 'Level', placeholder: 'Fluent, 5 years, \u2026', test: 'edit-skill-level' }, usedAt(ctx, id)],
  remove: away(ctx, id, 'skill'),
})
export const openContact = (ctx, id) => openFields(ctx, id, {
  test: 'edit-contact', title: 'How they reach you',
  fields: [{ field: 'value', label: 'What stands there', keep: true, test: 'edit-contact-value' }, choiceField(ctx, { id: () => id, field: 'kind', label: 'What it is', options: REACH, test: 'edit-contact-kind' })],
  remove: away(ctx, id, 'way to reach you'),
})
export const openSummary = (ctx, id) => openFields(ctx, id, {
  test: 'edit-summary', title: 'Summary', size: 'wide',
  fields: [{ field: 'name', label: 'What you call it', test: 'edit-summary-name' }, { field: 'text', label: 'The summary', long: true, test: 'edit-summary-text' }],
  remove: away(ctx, id, 'summary'),
})
export const KIND_OPTIONS = KINDS.map((id) => [id, KIND[id].one])
