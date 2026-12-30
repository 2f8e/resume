// What could be better about a resume (docs/app/SPEC.md, "Check"). Pure, and without any model: rules that somebody who reads many
// resumes would name at once. Each finding can be wrong, so each can be put aside for good.
import { showWhen } from './resume-dates.js'
import { entriesOf, isOn, pointsOf, skillsBelow, textOn, titleOfEntry, wordingOn } from './resume-read.js'
import { namesSkill, sameSkill } from './skill-names.js'

const lower = (text) => String(text || '').toLowerCase()
const flat = (text) => String(text || '').replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim()
const first = (text) => (/^[\p{L}'-]+/u.exec(flat(text)) || [''])[0]

// verbs that begin a bullet point, with their past where it is not made with -ed
const PAST = { build: 'built', lead: 'led', write: 'wrote', run: 'ran', make: 'made', bring: 'brought', take: 'took', keep: 'kept', hold: 'held', drive: 'drove', grow: 'grew', cut: 'cut', set: 'set', teach: 'taught', win: 'won', find: 'found', give: 'gave', get: 'got', oversee: 'oversaw', rebuild: 'rebuilt', begin: 'began', speak: 'spoke', sell: 'sold', send: 'sent', spend: 'spent', understand: 'understood', meet: 'met', deal: 'dealt' }
const REGULAR = 'achieve administer advise analyze apply architect assist automate collaborate configure consult coordinate create debug define deliver deploy design develop direct document enhance ensure establish evaluate expand facilitate fix handle help identify implement improve increase integrate introduce launch maintain manage migrate monitor notify operate optimize organize perform plan port prepare present produce program provide redesign redevelop reduce refactor replace report research resolve review scale secure solve streamline supervise support test track train troubleshoot update upgrade work'.split(' ')
const VERBS = new Map([...REGULAR.map((verb) => [verb, verb.endsWith('e') ? verb + 'd' : /[^aeiou]y$/.test(verb) ? verb.slice(0, -1) + 'ied' : verb + 'ed']), ...Object.entries(PAST)])
VERBS.set('plan', 'planned')
VERBS.set('program', 'programmed')
VERBS.set('troubleshoot', 'troubleshot')
const GERUND = new Map(Array.from(VERBS, ([verb, past]) => {
  const stem = verb.endsWith('ee') ? verb : verb.endsWith('e') ? verb.slice(0, -1) : /^(?:run|cut|set|get|win|begin|plan|program)$/.test(verb) ? verb + verb.slice(-1) : verb
  return [stem + 'ing', past]
}))
/** The past of the word a bullet point begins with, when that is a verb in another form. */
export const pastOf = (word) => {
  const past = GERUND.get(lower(word)) || VERBS.get(lower(word))
  if (!past || past === lower(word)) return null
  return /^\p{Lu}/u.test(word) ? past.charAt(0).toUpperCase() + past.slice(1) : past
}

const WEAK = /^(responsible for|in charge of|tasked with|duties (?:included|include)|helped (?:to|with)|assisted (?:in|with)|worked on|involved in|participated in|part of)\b/i
const TOOLS = /^(using|used|worked with|technologies|tools|stack|environment)\b/i
// names that people write in many ways, and that a reader of the trade notices
const SPELLED = ['JavaScript', 'TypeScript', 'GitHub', 'GitLab', 'MySQL', 'PostgreSQL', 'MongoDB', 'SQLite', 'NoSQL', 'jQuery', 'Node.js', 'ColdFusion', 'QuickBooks', 'SingleStore', 'WordPress', 'GraphQL', 'DevOps', 'CircleCI', 'YouTube', 'LinkedIn', 'iPhone', 'iOS', 'macOS', 'PowerPoint', 'PowerShell', 'DynamoDB', 'CloudFormation', 'OpenStack', 'AngularJS', 'LaTeX', 'eCommerce', 'PayPal', 'Salesforce', 'Kubernetes', 'ActiveMQ', 'RabbitMQ', 'Elasticsearch', 'Memcached', 'Laravel', 'Drupal', 'Magento']
/** A text with such names written as their makers write them. */
export function spelled(text) {
  let out = String(text || '')
  for (const name of SPELLED) out = out.replace(new RegExp('(?<![\\p{L}\\p{N}./@-])' + name.replace('.', '\\.') + '(?![\\p{L}\\p{N}@/-]|\\.\\p{L})', 'giu'), (had) => (name === 'eCommerce' ? had : name))
  return out
}
const COUNTED = /\d|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|dozens?|hundreds?|thousands?|millions?|billions?|twice|double[ds]?|tripled?|half|halved|third|quarter|percent)\b/i
const months = (value) => Number(value.slice(0, 4)) * 12 + (value.length > 4 ? Number(value.slice(5, 7)) - 1 : 0)
const words = (text) => new Set((lower(flat(text)).match(/[\p{L}\p{N}]{4,}/gu) || []).map((one) => one.replace(/s$/, '')))
const alike = (a, b) => {
  const [x, y] = [words(a), words(b)]
  if (Math.min(x.size, y.size) < 3) return false
  const both = Array.from(x).filter((one) => y.has(one)).length
  return both / Math.min(x.size, y.size) >= 0.6
}

/**
 * A list of tools beside the skills that the resume shows below that job: what is said twice, and what only the list says. While the
 * resume shows no skills there, such a line is the only place that says what was used, and is as it should be.
 */
function saidBelow(store, resume, entry, line) {
  const below = skillsBelow(store, resume, entry).map((rec) => store.value(rec, 'name'))
  const tools = line.replace(TOOLS, '').replace(/^\s*(?:with|:)/i, '').split(/,|\band\b/).map((one) => one.replace(/[.\s]+$/, '').trim()).filter((one) => one && !/^more$/i.test(one))
  const has = (tool) => below.some((name) => sameSkill(name, tool) || namesSkill(tool, name))
  return { again: tools.filter(has), only: tools.filter((tool) => !has(tool)) }
}

/**
 * → [{ key, kind, say, entry, point, from, fix, off }]. `off`: the point can be taken off this resume.
 * `from`: the record whose words they are, the bullet point or the wording this resume shows.
 * `key`: what it is put aside by. `point` or `entry`: where it is. `fix`: the text the point
 * would have, when there is no doubt about it. What was put aside is left out.
 */
export function checkOf(store, resume, { pages = 1, today = '9999-12-31' } = {}) {
  const found = []
  const aside = new Set(Array.isArray(store.value(resume, 'fine')) ? store.value(resume, 'fine') : [])
  const add = (kind, at, say, more = {}) => {
    const key = kind + ':' + at
    if (!aside.has(key)) found.push({ key, kind, say, ...more })
  }
  const value = (rec, field) => store.value(rec, field) || ''
  const entries = entriesOf(store).filter((rec) => isOn(store, resume, rec))
  const shown = entries.map((entry) => ({ entry, points: pointsOf(store, entry.id).filter((one) => isOn(store, resume, one)) }))
  const every = shown.flatMap(({ entry, points }) => points.map((point) => ({ entry, point, text: textOn(store, resume, point), from: (wordingOn(store, resume, point) || point).id })))

  // ---- the whole ----
  if (!store.list('contact').some((rec) => isOn(store, resume, rec) && ['email', 'phone'].includes(store.value(rec, 'kind')))) add('contact', 'all', 'There is no email and no phone number on it.')
  const jobs = entries.filter((rec) => store.value(rec, 'kind') === 'job')
  if (pages > 2) add('long', 'all', 'It has ' + pages + ' pages. Two are read, and one is enough for the first ten years. Take the oldest jobs down to one line.')
  const dated = jobs.filter((rec) => value(rec, 'start') && value(rec, 'end')).sort((a, b) => months(value(a, 'start')) - months(value(b, 'start')))
  let till = null
  for (const rec of dated) {
    const from = months(value(rec, 'start'))
    if (till && value(rec, 'start').length > 4 && till.exact && from - till.at > 6) add('gap', rec.id, 'Between ' + showWhen(till.said) + ' and ' + showWhen(value(rec, 'start')) + ' there is no job. Somebody will ask.', { entry: rec.id })
    const end = value(rec, 'end') === 'now' ? today : value(rec, 'end')
    if (!till || months(end) > till.at) till = { at: months(end), said: end, exact: end.length > 4 }
  }
  for (const rec of jobs) if (!value(rec, 'start')) add('undated', rec.id, titleOfEntry(store, rec) + ' has no dates.', { entry: rec.id })

  // One word about it for the whole resume, and only when there is no number at all. Many good things have none, and nobody should
  // be made to look for one
  if (jobs.length > 1 && every.length > 5 && !every.some(({ text }) => COUNTED.test(text))) add('number', 'all', 'No bullet point has a number. If you know one, such as how many or how long, it helps. If not, it is fine like this.')

  // ---- each job ----
  for (const { entry, points } of shown) {
    points.forEach((point, i) => {
      const twin = points.slice(0, i).find((other) => alike(textOn(store, resume, other), textOn(store, resume, point)))
      if (twin) add('twice', point.id, 'This says much the same as \u201c' + flat(textOn(store, resume, twin)).slice(0, 60) + '\u201d.', { entry: entry.id, point: point.id })
    })
  }

  // ---- each bullet point ----
  for (const { entry, point, text, from } of every) {
    const said = flat(text)
    const at = { entry: entry.id, point: point.id, from }
    const start = first(said)
    const over = value(entry, 'end') && value(entry, 'end') !== 'now'
    const past = over ? pastOf(start) : null
    const list = TOOLS.test(said) && (said.match(/,/g) || []).length > 1
    if (list) {
      const { again, only } = saidBelow(store, resume, entry, said)
      if (again.length > 1) add('tools', point.id, 'The skills below this job say ' + again.join(', ') + ' as well.' + (only.length ? ' Only here: ' + only.join(', ') + '.' : ' Nothing is lost without this line.'), { ...at, off: true })
    } else if (WEAK.test(said)) add('weak', point.id, '\u201c' + WEAK.exec(said)[0] + '\u201d says little. Begin with what you did.', at)
    else if (past) add('tense', point.id, 'This job is over: \u201c' + past + '\u201d, and not \u201c' + start + '\u201d.', { ...at, fix: text.replace(start, past) })
    if (spelled(text) !== text) {
      const wrong = said.split(' ').filter((word, i) => word !== spelled(said).split(' ')[i])
      add('spelling', point.id, 'Written by its makers as \u201c' + wrong.map((word) => spelled(word).replace(/[.,;:]$/, '')).join(', ') + '\u201d.', { ...at, fix: spelled(text) })
    }
    if (said.length > 230) add('wordy', point.id, 'This is long for a bullet point. Say one thing, or make two of it.', at)
  }

  // ---- all bullet points together ----
  const starts = new Map()
  for (const one of every) {
    const word = lower(first(one.text))
    if (word.length > 2 && !TOOLS.test(one.text)) starts.set(word, [...(starts.get(word) || []), one])
  }
  for (const [word, all] of starts) if (all.length >= 5) add('same', word, all.length + ' bullet points begin with \u201c' + word.charAt(0).toUpperCase() + word.slice(1) + '\u201d. Say it in other words.', { entry: all[0].entry.id })
  const stops = every.filter(({ text }) => /[.]$/.test(flat(text)))
  if (stops.length && stops.length < every.length) add('stops', 'all', stops.length + ' of ' + every.length + ' bullet points end with a full stop, the others do not.', { all: every.filter(({ text }) => stops.length * 2 > every.length ? !/[.!?]$/.test(flat(text)) : /[.]$/.test(flat(text))).map(({ from, text }) => ({ from, text: stops.length * 2 > every.length ? text.trimEnd() + '.' : text.trimEnd().replace(/\.$/, '') })) })
  return found
}

// ---- the changes ----

/** Put a finding aside: it is fine as it is. */
export const setAside = (store, resumeId, key) => store.tx('Fine as it is', (t) => t.update(resumeId, { fine: Array.from(new Set([...(Array.isArray(store.value(store.get(resumeId), 'fine')) ? store.value(store.get(resumeId), 'fine') : []), key])) }))
/** Do what findings with a `fix` say, or all that have one, in one step. → how many bullet points changed */
export function fixAll(store, found) {
  const texts = new Map()
  for (const one of found) for (const { from, text } of one.all || (one.fix ? [{ from: one.from, text: one.fix }] : [])) {
    // two findings about the same words: the second goes on from the first
    const now = texts.get(from) || store.value(store.get(from), 'text')
    texts.set(from, one.kind === 'spelling' ? spelled(now) : one.kind === 'tense' ? now.replace(first(now), pastOf(first(now)) || first(now)) : one.kind === 'stops' ? (text.endsWith('.') ? now.trimEnd().replace(/\.?$/, '.') : now.trimEnd().replace(/\.$/, '')) : text)
  }
  if (texts.size) store.tx(texts.size > 1 ? 'Correct bullet points' : 'Correct bullet point', (t) => texts.forEach((text, id) => t.update(id, { text })))
  return texts.size
}
