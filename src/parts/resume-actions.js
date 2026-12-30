// The changes that are one step of undo (docs/PARTS.md, rule 3), for the pages and the commands alike. Pure.
import { contentOf, detailsOf, entriesOf, orderOf, pointsOf, setFor, wordingsOf } from './resume-read.js'
import { once, sameSkill } from './skill-names.js'

const LABEL = { contact: 'Add a way to reach you', entry: 'Add entry', point: 'Add bullet point', detail: 'Add detail', skill: 'Add skill' }
const plus = (list, ids) => Array.from(new Set([...list, ...ids]))

/**
 * Add a record, and put it on every resume that takes what is new. A point or a detail goes only where its entry stands, and
 * what is only for the person goes nowhere. → its id
 */
export function add(store, type, fields) {
  return store.tx(LABEL[type], (t) => put(store, t, type, fields))
}
/** The same inside a change that does more. */
export function put(store, t, type, fields) {
  const id = t.create(type, fields)
  if (fields.own === true) return id
  for (const { id: at } of store.list('resume')) {
    const resume = t.get(at)
    if (store.value(resume, 'grows') !== true || store.value(resume, 'archived') === true) continue
    if (fields.entry && !store.value(resume, 'entries').includes(fields.entry)) continue
    t.update(at, { [setFor(type)]: plus(store.value(resume, setFor(type)), [id]) })
  }
  return id
}
/** Several at once: one line each, as somebody pastes them. A leading stroke or dot is no part of it. → their ids */
export function addPoints(store, entry, text) {
  const lines = text.split('\n').map((line) => line.trim().replace(/^([-*\u2022\u2013]|\d{1,2}[.)])\s+/, '')).filter(Boolean)
  return lines.length ? store.tx(lines.length > 1 ? 'Add bullet points' : LABEL.point, (t) => lines.map((line) => put(store, t, 'point', { entry, text: line }))) : []
}
/** "Go, Rust, SQL" is three skills. What is there already is not added twice. → the new ids */
export function addSkills(store, text, group, level) {
  const have = store.list('skill').map((rec) => store.value(rec, 'name'))
  const names = text.split(/[,;\n]/).map((one) => one.trim()).filter((one) => one && !have.some((other) => sameSkill(other, one)))
  return names.length ? store.tx(names.length > 1 ? 'Add skills' : LABEL.skill, (t) => once(names).map((name) => put(store, t, 'skill', { name, group, level }))) : []
}

/** Put a record on a resume, or take it off. An entry that comes without a single point brings all of its points. */
export function show(store, resumeId, rec, on) {
  const resume = store.get(resumeId)
  const field = setFor(rec.type)
  const now = store.value(resume, field)
  const patch = { [field]: on ? plus(now, [rec.id]) : now.filter((id) => id !== rec.id) }
  if (on && rec.type === 'entry') {
    const mine = pointsOf(store, rec.id).map((one) => one.id)
    const has = store.value(resume, 'points')
    if (!mine.some((id) => has.includes(id))) patch.points = plus(has, mine)
  }
  store.tx(on ? 'Show it on the resume' : 'Take it off the resume', (t) => t.update(resumeId, patch))
}
/** All of these on, or all off. */
export function showAll(store, resumeId, recs, on) {
  const resume = store.get(resumeId)
  const patch = {}
  for (const rec of recs) {
    const field = setFor(rec.type)
    const now = patch[field] || store.value(resume, field)
    patch[field] = on ? plus(now, [rec.id]) : now.filter((id) => id !== rec.id)
  }
  store.tx(on ? 'Show all of it' : 'Take all of it off', (t) => t.update(resumeId, patch))
}
/** The wordings a resume shows, with `id` for this bullet point, or with null the usual one. */
function withWording(store, resumeId, point, id) {
  const mine = wordingsOf(store, point).map((one) => one.id)
  return { wordings: [...(store.value(store.get(resumeId), 'wordings') || []).filter((one) => store.get(one) && !mine.includes(one)), ...(id ? [id] : [])] }
}
export const chooseWording = (store, resumeId, point, id) => store.tx('Choose wording', (t) => t.update(resumeId, withWording(store, resumeId, point, id)))
/** One more way to say a bullet point; with `resumeId` it is the one that stands there. → its id */
export function addWording(store, point, text, resumeId = null) {
  return store.tx('Add wording', (t) => {
    const id = t.create('wording', { point, text: text.trim().replace(/\s*\n\s*/g, ' ') })
    if (resumeId) t.update(resumeId, withWording(store, resumeId, point, id))
    return id
  })
}
/** An entry above the others of its kind on this resume, or back in its place by date. */
export function pin(store, resumeId, entryId, on) {
  const now = store.value(store.get(resumeId), 'first') || []
  store.tx(on ? 'Keep it on top' : 'Back in its order', (t) => t.update(resumeId, { first: on ? plus(now, [entryId]).filter((id) => store.get(id)) : now.filter((id) => id !== entryId) }))
}
export function moveSection(store, resumeId, id, by) {
  const order = orderOf(store, store.get(resumeId))
  const at = order.indexOf(id)
  // it changes places with the next one that stands on the resume: the others are not to be seen
  const seen = contentOf(store, store.get(resumeId)).sections.map((one) => one.id)
  let to = at + by
  while (to >= 0 && to < order.length && seen.length && !seen.includes(order[to])) to += by
  if (to < 0 || to >= order.length) return
  order.splice(at, 1)
  order.splice(to, 0, id)
  store.tx('Move section', (t) => t.update(resumeId, { order }))
}

const COPIED = ['headline', 'summary', 'contacts', 'entries', 'points', 'details', 'skills', 'noSkills', 'jobSkills', 'offSkills', 'template', 'accent', 'paper', 'size', 'fit', 'dates', 'days', 'noPlaces', 'order', 'first', 'oneOrg', 'fine', 'wordings']
/** Everything there is, except the details: those are chosen one by one. */
function allOf(store) {
  const entries = entriesOf(store)
  const first = store.list('summary')[0]
  return { contacts: store.list('contact').map((rec) => rec.id), entries: entries.map((rec) => rec.id), points: entries.flatMap((rec) => pointsOf(store, rec.id)).map((rec) => rec.id), skills: store.list('skill').map((rec) => rec.id), summary: first ? first.id : null }
}
/** A new resume: of everything, or like the resume `from`. `application`: the one that takes it. → its id */
export function addResume(store, { from, application, ...fields }) {
  const like = from ? store.get(from) : null
  const base = like ? Object.fromEntries(COPIED.map((field) => [field, store.value(like, field)])) : allOf(store)
  // what was deleted since is still named there, and cannot be named anew
  for (const field of ['contacts', 'entries', 'points', 'details', 'skills', 'first', 'wordings']) if (base[field]) base[field] = base[field].filter((id) => store.get(id))
  if (base.summary && !store.get(base.summary)) base.summary = null
  const own = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== null && value !== undefined && value !== ''))
  return store.tx('Add resume', (t) => {
    const id = t.create('resume', { ...base, ...own })
    if (application) t.update(application, { resume: id })
    return id
  })
}
/** Whether something that could stand on this resume does not: how many entries, points and skills. */
export function leftOut(store, resume) {
  const off = (field, all) => all.filter((rec) => !store.value(resume, field).includes(rec.id)).length
  const on = entriesOf(store).filter((rec) => store.value(resume, 'entries').includes(rec.id))
  return { entries: off('entries', entriesOf(store)), points: off('points', on.flatMap((rec) => pointsOf(store, rec.id))), details: off('details', on.flatMap((rec) => detailsOf(store, rec.id))), skills: off('skills', store.list('skill')) }
}
