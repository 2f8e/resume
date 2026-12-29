// Which skills were used where: an entry names them (`skills`), and everything else is worked out from that. Pure.
import { put } from './resume-actions.js'
import { detailsOf, entriesOf, pointsOf } from './resume-read.js'

const lower = (text) => String(text || '').toLowerCase()
/** The skills that were used at an entry, in the order of the skills. What was deleted since is left out. */
export function skillsAt(store, entry) {
  const mine = store.value(entry, 'skills') || []
  return mine.length ? store.list('skill').filter((rec) => mine.includes(rec.id)) : []
}
/** A skill as it is told apart: with its group, when another one has the same name. */
export function labelOf(store, skill) {
  const name = store.value(skill, 'name')
  const twice = store.list('skill').some((one) => one.id !== skill.id && lower(store.value(one, 'name')) === lower(name))
  return twice && store.value(skill, 'group') ? name + ' (' + store.value(skill, 'group') + ')' : name
}
/** Their names, each once: a skill may stand in two groups. */
export const namesOf = (store, skills) => skills.map((rec) => store.value(rec, 'name')).filter((name, i, all) => all.findIndex((one) => lower(one) === lower(name)) === i)
export const placesOf = (store, skill) => entriesOf(store).filter((rec) => (store.value(rec, 'skills') || []).includes(skill))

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

// Names that are words of the language as well: "we go far" is no Go, and "less" no LESS. These have to be written alike
const WORDS = new Set('access apex assembly backbone basic chef consul crystal dart elm ember excel express flask go helm illustrator julia less next nomad notion outlook packer puppet react ruby rust salt scheme scratch sketch slack spring swift teams unity vault word'.split(' '))
// one thing under several names
const ALIKE = [['go', 'golang'], ['javascript', 'js'], ['typescript', 'ts'], ['kubernetes', 'k8s'], ['postgresql', 'postgres'], ['node.js', 'node', 'nodejs'], ['react', 'react.js', 'reactjs'], ['vue', 'vue.js', 'vuejs'], ['next.js', 'nextjs'], ['aws', 'amazon web services'], ['gcp', 'google cloud', 'google cloud platform'], ['azure', 'microsoft azure'], ['html', 'html5'], ['css', 'css3'], ['c#', 'csharp'], ['rails', 'ruby on rails'], ['excel', 'microsoft excel'], ['ci/cd', 'cicd'], ['rest api', 'rest apis', 'restful api', 'restful apis']]
const familyOf = (name) => ALIKE.find((all) => all.includes(lower(name))) || [lower(name)]
export const sameSkill = (a, b) => familyOf(a).includes(lower(b))

/** Whether a text names a skill, as a word of its own, by this name or another one it goes by. */
export function namesSkill(text, name) {
  return names(text, name) || familyOf(name).some((other) => other !== lower(name) && names(text, WORDS.has(other) ? other.charAt(0).toUpperCase() + other.slice(1) : other))
}
function names(text, name) {
  const alike = name.length < 3 || WORDS.has(lower(name))
  const [here, what] = alike ? [text, name] : [lower(text), lower(name)]
  for (let at = here.indexOf(what); at >= 0; at = here.indexOf(what, at + 1)) {
    const [before, after] = [here[at - 1] || ' ', here[at + what.length] || ' ']
    // "C" is no part of "C++" or "C#", but "SQL." at the end of a sentence is SQL
    if (!/[\p{L}\p{N}_]/u.test(before) && !/[\p{L}\p{N}_+#]/u.test(after) && !(after === '.' && /[\p{L}\p{N}]/u.test(here[at + what.length + 1] || ' '))) return true
  }
  return false
}
/** The skills that somebody mentions at an entry and has not linked. What is only for the person is not looked at. */
export function mentionedAt(store, entry) {
  const mine = store.value(entry, 'skills') || []
  const text = [store.value(entry, 'title'), store.value(entry, 'about'), ...pointsOf(store, entry.id).map((one) => store.value(one, 'text')), ...detailsOf(store, entry.id).map((one) => store.value(one, 'value'))].filter(Boolean).join('\n').replace(/\*\*|__/g, '')
  return store.list('skill').filter((rec) => !mine.includes(rec.id) && namesSkill(text, store.value(rec, 'name')))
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
  const wanted = text.split(/[,;\n]/).map((one) => one.trim()).filter((one, i, all) => one && all.findIndex((other) => lower(other) === lower(one)) === i)
  if (!wanted.length) return 0
  const had = store.value(entry, 'skills') || []
  const next = store.tx('Link skills', (t) => {
    const ids = wanted.map((name) => {
      const known = store.list('skill').find((rec) => lower(store.value(rec, 'name')) === lower(name))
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
/** On a resume exactly the skills that were used at what stands on it. */
export function tickUsed(store, resumeId) {
  const entries = store.value(store.get(resumeId), 'entries')
  const used = new Set(entriesOf(store).filter((rec) => entries.includes(rec.id)).flatMap((rec) => skillsAt(store, rec).map((one) => one.id)))
  store.tx('Choose skills', (t) => t.update(resumeId, { skills: Array.from(used) }))
}
