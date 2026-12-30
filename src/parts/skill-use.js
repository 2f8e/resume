// Which skills were used where: an entry names them (`skills`), and everything else is worked out from that. Pure.
import { put } from './resume-actions.js'
import { detailsOf, entriesOf, isOn, pointsOf, skillsBelow, wordingsOf } from './resume-read.js'
import { namesSkill, once, sameSkill } from './skill-names.js'

/** The skills that were used at an entry, in the order of the skills. What was deleted since is left out. */
export function skillsAt(store, entry) {
  const mine = store.value(entry, 'skills') || []
  return mine.length ? once(store.list('skill').filter((rec) => mine.includes(rec.id)), (rec) => store.value(rec, 'name')) : []
}
export const namesOf = (store, skills) => once(skills.map((rec) => store.value(rec, 'name')))
export function placesOf(store, skill) {
  const own = store.get(skill)
  const ids = store.list('skill').filter((rec) => rec.id === skill || (own && sameSkill(store.value(rec, 'name'), store.value(own, 'name')))).map((rec) => rec.id)
  return entriesOf(store).filter((rec) => (store.value(rec, 'skills') || []).some((id) => ids.includes(id)))
}

const month = (value) => Number(value.slice(0, 4)) * 12 + (value.length > 4 ? Number(value.slice(5, 7)) - 1 : 0)
/** How many months lie in at least one of the entries. Two jobs at the same time count once, and what has no date not at all. */
export function monthsAt(store, entries, today) {
  const spans = entries.map((rec) => [store.value(rec, 'start'), store.value(rec, 'end')]).filter(([start, end]) => /^\d{4}/.test(start || '') && (end === 'now' || /^\d{4}/.test(end || '')))
    .map(([start, end]) => [month(start), Math.max(month(start), month(end === 'now' ? today : end)) + 1]).sort((a, b) => a[0] - b[0])
  let sum = 0
  let till = -Infinity
  for (const [from, to] of spans) {
    sum += Math.max(0, to - Math.max(from, till))
    till = Math.max(till, to)
  }
  return sum
}

/** The skills that somebody mentions at an entry and has not linked. What is only for the person is not looked at. */
export function mentionedAt(store, entry) {
  const mine = skillsAt(store, entry).map((rec) => store.value(rec, 'name'))
  const text = [store.value(entry, 'title'), store.value(entry, 'about'), ...pointsOf(store, entry.id).flatMap((one) => [one, ...wordingsOf(store, one.id)]).map((one) => store.value(one, 'text')), ...detailsOf(store, entry.id).map((one) => store.value(one, 'value'))].filter(Boolean).join('\n').replace(/\*\*|__/g, '')
  const found = store.list('skill').filter((rec) => !mine.some((name) => sameSkill(name, store.value(rec, 'name'))) && namesSkill(text, store.value(rec, 'name')))
  return once(found, (rec) => store.value(rec, 'name'))
}
/** All of that, everywhere: [{ entry, skills }] */
export const mentioned = (store) => entriesOf(store).map((entry) => ({ entry, skills: mentionedAt(store, entry) })).filter((one) => one.skills.length > 0)

// ---- the changes, each one step of undo ----

const plus = (store, entry, ids) => Array.from(new Set([...(store.value(entry, 'skills') || []), ...ids]))
export function linkSkill(store, entryId, skillId, on) {
  const entry = store.get(entryId)
  store.tx(on ? 'Link skill' : 'Unlink skill', (t) => t.update(entryId, { skills: on ? plus(store, entry, [skillId]) : (store.value(entry, 'skills') || []).filter((id) => id !== skillId) }))
}
/** "Go, Rust": those that are there are linked, the others are made. → how many are new to the entry */
export function useSkills(store, entryId, text) {
  const entry = store.get(entryId)
  const wanted = text.split(/[,;\n]/).map((one) => one.trim()).filter(Boolean)
  if (!wanted.length) return 0
  const had = store.value(entry, 'skills') || []
  const next = store.tx('Link skills', (t) => {
    const ids = once(wanted).map((name) => {
      const known = store.list('skill').find((rec) => sameSkill(store.value(rec, 'name'), name))
      return known ? known.id : put(store, t, 'skill', { name })
    })
    const all = plus(store, entry, ids)
    t.update(entryId, { skills: all })
    return all
  })
  return next.length - had.length
}
/** Link what is mentioned: at these entries, or at all of them. → how many links */
export function linkMentioned(store, found = mentioned(store)) {
  if (found.length) store.tx('Link skills', (t) => found.forEach(({ entry, skills }) => t.update(entry.id, { skills: plus(store, entry, skills.map((rec) => rec.id)) })))
  return found.reduce((n, one) => n + one.skills.length, 0)
}
/** A skill below an entry on a resume, or not. */
export function showBelow(store, resumeId, entryId, skillId, on) {
  const now = store.value(store.get(resumeId), 'offSkills')
  const key = entryId + ' ' + skillId
  const rest = (Array.isArray(now) ? now : []).filter((one) => one !== key)
  store.tx(on ? 'Show skill' : 'Leave out skill', (t) => t.update(resumeId, { offSkills: on ? rest : [...rest, key] }))
}
/** Whether a resume shows a skill anywhere: in its section, or below one of its entries. */
export function shownOn(store, resume) {
  const names = [...(store.value(resume, 'noSkills') === true ? [] : store.list('skill').filter((rec) => isOn(store, resume, rec))), ...entriesOf(store).filter((rec) => isOn(store, resume, rec)).flatMap((rec) => skillsBelow(store, resume, rec))].map((rec) => store.value(rec, 'name'))
  return (skill) => names.some((name) => sameSkill(name, store.value(skill, 'name')))
}
/** The section of a resume has exactly the skills that were used at what stands on it. */
export function tickUsed(store, resumeId) {
  const entries = store.value(store.get(resumeId), 'entries')
  const used = new Set(entriesOf(store).filter((rec) => entries.includes(rec.id)).flatMap((rec) => skillsAt(store, rec).map((one) => one.id)))
  store.tx('Choose skills', (t) => t.update(resumeId, { skills: Array.from(used) }))
}

// ---- a skill that was written down twice ----

/** Skills that are one: [{ keep, others, name }], `name` as it was written first. It stays in the group that is made up of such skills the most: that one would be left bare without them. */
export function twinsOf(store) {
  const all = store.list('skill')
  const name = (rec) => store.value(rec, 'name')
  const families = once(all, name).map((rec) => all.filter((one) => sameSkill(name(one), name(rec)))).filter((family) => family.length > 1)
  const twins = families.flat()
  const share = (rec) => {
    const group = (one) => (store.value(one, 'group') || '').toLowerCase()
    const part = twins.filter((one) => group(one) === group(rec)).length / all.filter((one) => group(one) === group(rec)).length
    return part === 1 ? 0 : part // a group of nothing else is the one that can go
  }
  return families.map((family) => {
    const keep = family.reduce((best, rec) => (share(rec) > share(best) ? rec : best))
    return { keep, others: family.filter((rec) => rec !== keep), name: name(family[0]) }
  })
}
/** Make one of each. It is linked to all jobs and stands on all resumes that had one of them. → how many are gone */
export function makeOne(store, twins = twinsOf(store)) {
  if (!twins.length) return 0
  const to = new Map(twins.flatMap(({ keep, others }) => others.map((rec) => [rec.id, keep.id])))
  store.tx('Make one skill of each', (t) => {
    for (const type of ['entry', 'resume']) for (const rec of store.list(type)) {
      const now = store.value(rec, 'skills') || []
      if (now.some((id) => to.has(id))) t.update(rec.id, { skills: Array.from(new Set(now.map((id) => to.get(id) || id))).filter((id) => store.get(id)) })
    }
    for (const { keep, others, name } of twins) {
      const level = others.map((rec) => store.value(rec, 'level')).find(Boolean)
      t.update(keep.id, { name, ...(level && !store.value(keep, 'level') ? { level } : {}) })
      others.forEach((rec) => t.remove(rec.id))
    }
  })
  return to.size
}
