// The changes to applications that are one step of undo (docs/PARTS.md, rule 3), for the pages and the commands alike. Pure.
import { papersNow, stateOf, STATES } from './apply-read.js'

const said = (fields) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== null && value !== undefined && value !== ''))
const after = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)

export const addApplication = (store, fields) => store.tx('Add application', (t) => t.create('application', said(fields)))

/** Something that happened, or with a day to come something that is planned. An interview says that it has come so far. → its id */
export function addStep(store, id, { kind, day, text, time, where }, today) {
  return store.tx('Add step', (t) => {
    if (kind === 'interview' && ['saved', 'applied'].includes(stateOf(store, store.get(id)))) t.update(id, { state: 'interview' })
    return t.create('step', said({ application: id, kind, day, time, where, text, open: day > today ? true : null }))
  })
}
export const finishStep = (store, id, done) => store.tx(done ? 'Done' : 'Not done yet', (t) => t.update(id, { open: done ? null : true }))

/**
 * Another state, told in the history on that day. One that lies before the present one puts something right, and is no news: then
 * what the present one had told today is taken back.
 */
export function setState(store, id, state, day) {
  const was = stateOf(store, store.get(id))
  if (was === state) return
  const order = Object.keys(STATES)
  const back = order.indexOf(state) < order.indexOf(was)
  store.tx('Change state', (t) => {
    t.update(id, { state })
    if (!back) t.create('step', { application: id, kind: state, day })
    else for (const step of store.children(id, 'step')) if (store.value(step, 'kind') === was && store.value(step, 'day') === day && !store.value(step, 'text') && store.value(step, 'open') !== true) t.remove(step.id)
  })
}
/**
 * It went out on `day`: the resume and the letter are kept as they are now, because both go on changing, and with `mail` the email too. `followUp`: after how many
 * days to ask, or 0. `papers`: what they were when it left, when that was not now. `final`: the app sent it itself, and no undo brings it back.
 */
export function markApplied(store, id, { day, followUp = 0, mail = null, papers = null, final = false }) {
  const { resume, letter } = papers || papersNow(store, store.get(id), day)
  store.tx('Applied', (t) => {
    t.update(id, { ...(['saved', 'applied'].includes(stateOf(store, store.get(id))) ? { state: 'applied' } : {}), sent: resume || letter || mail ? { day, resume, letter, ...(mail ? { mail } : {}) } : null, ...(store.value(store.get(id), 'tried') ? { tried: null } : {}) })
    t.create('step', { application: id, kind: 'applied', day })
    if (followUp > 0) t.create('step', { application: id, kind: 'followup', day: after(day, followUp), open: true })
  }, final ? { final: true } : {})
}
/** The email is about to leave: `tried` is { at, day, mail, resume, letter }. Or, with null, it is known that it did not. */
export const markTried = (store, id, tried) => store.tx(tried ? 'Send email' : 'Not sent', (t) => t.update(id, { tried }), { final: true })

/** The first line of a letter, to whom one talks there. */
export const beginLetter = (store, id) => store.tx('Begin letter', (t) => t.update(id, { letter: 'Dear ' + (store.value(store.get(id), 'contact') || 'Hiring Manager').split(',')[0].trim() + ',\n\n' }))
/** The letter of another application, for this one: where it names that company or that role, it names this one. → whether it did */
export function letterLike(store, id, from) {
  const [here, there] = [store.get(id), store.get(from)]
  const value = (rec, field) => store.value(rec, field) || ''
  const before = value(there, 'letter')
  let text = before
  for (const field of ['company', 'role']) if (value(there, field).length > 2 && value(here, field)) text = text.split(value(there, field)).join(value(here, field))
  store.tx('Begin letter', (t) => t.update(id, { letter: text, letterClose: value(there, 'letterClose') || null }))
  return text !== before
}

const OLD = ['role', 'company', 'link', 'sent']
/** Until 2026.12.1 a resume said itself whom it was for. Whether this one does. */
export const saysForWhom = (store, resume) => OLD.some((field) => !!store.value(resume, field))
/** What it said, as an application. What was sent then was not kept, so there is no copy of it. → its id */
export function applicationFrom(store, resumeId) {
  const resume = store.get(resumeId)
  const value = (field) => store.value(resume, field)
  return store.tx('Make an application of it', (t) => {
    const id = t.create('application', said({ company: value('company') || value('role') || value('name'), role: value('company') ? value('role') : null, link: value('link'), resume: resumeId, state: value('sent') ? 'applied' : null }))
    if (value('sent')) t.create('step', { application: id, kind: 'applied', day: value('sent') })
    t.update(resumeId, Object.fromEntries(OLD.map((field) => [field, null])))
    return id
  })
}
