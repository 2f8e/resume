// An old resume, line by line, sorted into what this app keeps (docs/app/SPEC.md, "Reading in"). Rules and no model. Pure.
//
// No rule reads every resume right. So what comes out is a draft that somebody looks through before anything is kept, and what
// found no place is given back as it is, in `left`, and not dropped.
import { readWhen } from './resume-dates.js'
import { once } from './skill-names.js'

// ---- what a section is called ----

const WORDS = new Set('work professional relevant related employment career job other additional selected key core technical personal academic community service leadership experience experiences history positions position held education training qualifications skills skill abilities competencies expertise technologies tools languages language areas proficiencies strengths summary profile objective about me overview statement introduction projects project portfolio open source certifications certification certificates certificate licenses licences license credentials awards award honors honours honor achievements accomplishments recognition publications publication writing papers articles presentations presentation talks speaking volunteer volunteering involvement activities extracurricular interests hobbies memberships membership affiliations associations committees program references courses coursework contact information details background and of the in'.split(' '))
const SECTION = [
  [/volunteer|community/, 'volunteer'], [/certificat|licen[cs]e|credential/, 'certificate'], [/award|hono[u]?r|achievement|accomplishment|recognition/, 'award'], [/publication|writing|papers|articles/, 'publication'],
  [/reference/, 'none'], [/contact|personal (information|details)/, 'contact'], [/skill|competenc|technolog|expertise|proficienc|language|strength|abilit|^(technical )?tools$/, 'skills'], [/project|portfolio|open source/, 'project'], [/education|academic|qualification|training/, 'education'],
  [/experience|employment|career|history|positions? held|^positions?$|^work$/, 'job'], [/summary|profile|objective|about|overview|statement|introduction|background/, 'summary'],
  [/interest|hobb|membership|affiliation|association|activit|extracurricular|committee|involvement|course|presentation|talk|speaking|leadership/, 'other'],
]
/** What the heading of a section says, or null when a line is none. */
export function sectionOf(text) {
  const said = text.toLowerCase().replace(/[&/+,]/g, ' and ').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!said || text.length > 48 || /[.;]$/.test(text.trim()) || !said.split(' ').every((word) => WORDS.has(word))) return null
  const found = SECTION.find(([form]) => form.test(said))
  return found ? found[1] : null
}

// ---- dates ----

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const DAY = '(?:' + MONTH + '\\.?(?:\\s+\\d{1,2}(?:st|nd|rd|th)?)?,?\\s+(?:19|20)\\d\\d|\\d{1,2}[/.](?:\\d{1,2}[/.])?(?:19|20)\\d\\d|(?:19|20)\\d\\d[-/.](?:0[1-9]|1[0-2])(?![\\d-])|(?:(?:spring|summer|fall|autumn|winter)\\s+)?(?:19|20)\\d\\d)'
const NOW = '(?:present|now|current|currently|today|ongoing)'
const RANGE = new RegExp('\\(?\\b(' + DAY + ')\\s*(?:-|\\u2010|\\u2011|\\u2012|\\u2013|\\u2014|to|until|through|till)+\\s*(' + DAY + '|' + NOW + ')\\b\\)?', 'i')
const SINCE = new RegExp('\\(?\\b(?:since|from)\\s+(' + DAY + ')\\b\\)?', 'i')
const ONE = new RegExp('(?:^|[\\t(|,\\u00b7\\u2013\\u2014-])\\s*(?:expected\\s+|issued\\s+|graduated\\s+)?(' + DAY + ')\\)?\\s*$|^(' + DAY + ')(?=\\t)', 'i')
const when = (text) => {
  const got = readWhen(text.replace(/^(spring|summer|fall|autumn|winter)\s+/i, '').replace(/sept\b/i, 'Sep'), { now: true })
  return got.value || null
}
/** The dates in a line, and what is left of it: { start, end, rest }, or null. `loose`: one date by itself counts too. */
export function datesIn(text, loose = false) {
  const m = RANGE.exec(text)
  const rest = (match) => (text.slice(0, match.index) + '\t' + text.slice(match.index + match[0].length)).replace(/^[\s,|\u00b7()\u2013\u2014-]+|[\s,|\u00b7(\u2013\u2014-]+$/g, '').replace(/\s*\t[\s,|\u00b7)]*/g, '\t')
  if (m && when(m[1])) return { start: when(m[1]), end: when(m[2]), rest: rest(m) }
  const since = SINCE.exec(text)
  if (since && when(since[1])) return { start: when(since[1]), end: 'now', rest: rest(since) }
  const one = loose && ONE.exec(text)
  return one && when(one[1] || one[2]) ? { start: when(one[1] || one[2]), end: null, rest: rest(one) } : null
}

// ---- lines ----

const DOT = /^\s*(?:[\u2022\u25cf\u25aa\u25e6\u2023\u2219\u25cb\u25a0\u25b8\u27a2\u2756\u00b7]\s*|[-*\u2013\u2014o]\s+)/
const ACRONYM = new Set('PHP IT CTO CEO CFO COO CIO VP SVP EVP HR QA UX UI AWS SQL IOS API ERP CRM SEO SAP II III IV USA US UK EU MBA RN LPN CNC CAD GIS PR TV NYC LA'.split(' '))
const SMALL = new Set('and of the for in at to a an on with or'.split(' '))
/** WORDS IN CAPITALS as they are written: the capitals were the look of that resume. */
export function calm(text) {
  const said = text.replace(/\*\*|__/g, '').replace(/(?<![\w])[A-Z][A-Zi]*i[A-Zi]*(?![\w])/g, (word) => ((word.match(/[A-Z]/g) || []).length > 1 && word !== 'WiFi' ? word.toUpperCase() : word)) // small capitals without one for the i
  if (/[a-z]/.test(said) || !/[A-Z]{4}/.test(said)) return said
  let first = true
  return said.replace(/[A-Z][A-Z']*/g, (word) => {
    const keep = ACRONYM.has(word) || (word.length > 1 && !/[AEIOUY]/.test(word))
    const out = keep ? word : !first && SMALL.has(word.toLowerCase()) ? word.toLowerCase() : word.charAt(0) + word.slice(1).toLowerCase()
    first = false
    return out
  })
}

/** Lines from a reader or from a text, without what stands on every page, with what was broken at the edge put together again. */
function whole(raw) {
  // page numbers and the line at the foot: the same but for its numbers, on more than one page or with a page in it
  const same = (line) => line.text.replace(/\d+/g, '#').toLowerCase()
  const pages = new Map()
  for (const line of raw) if (line.page !== undefined) pages.set(same(line), new Set([...(pages.get(same(line)) || []), line.page]))
  const edge = new Map() // the right edge of the text on each page
  for (const line of raw) if (line.end !== undefined) edge.set(line.page, Math.max(edge.get(line.page) || 0, line.end))
  const foot = (line, i) => line.page !== undefined && (!raw[i + 1] || raw[i + 1].page !== line.page) && line.text.length < 90 && /\b(r[e\u00e9]sum[e\u00e9]|curriculum vitae|cv|page \d+)\b/i.test(line.text) && /\d/.test(line.text)
  const lines = raw.filter((line, i) => !foot(line, i) && !(line.page !== undefined && pages.get(same(line)).size > 1 && /\d/.test(line.text)) && !/^(page\s*)?\d+(\s*(of|\/)\s*\d+)?$/i.test(line.text.trim()))
  const out = []
  let begun = false // above the first section stand lines and no paragraphs
  for (const line of lines) {
    const bullet = line.bullet === true || DOT.test(line.text)
    const text = (bullet ? line.text.replace(DOT, '') : line.text).trim()
    if (!text) continue
    const last = out[out.length - 1]
    const word = text.split(/\s/)[0]
    let goesOn = false
    if (!bullet && sectionOf(text)) begun = true
    if (last && (begun || last.text.length > 70) && !bullet && !line.head && !last.head && !sectionOf(text) && !/\t/.test(last.text + text) && !datesIn(text)) {
      if (line.end !== undefined && last.end !== undefined) goesOn = last.text.length > 30 && Math.abs(line.size - last.size) < 0.6 && (line.bold === last.bold || (last.bullet && line.x > last.x + 3)) && line.x >= last.x - 2 && last.end + (word.length + 1) * line.size * 0.42 > edge.get(last.page)
      else if (line.bullet === undefined) goesOn = /^[a-z(]/.test(text) || (last.bullet && last.text.length > 60 && !/[.!?:]$/.test(last.text) && text.length > 3 && !last.gap)
      if (/,$/.test(last.text) && last.bullet && line.bullet === undefined) goesOn = true
    }
    if (goesOn) {
      last.text = /[a-z][-\u2010\u2011]$/.test(last.text) && /^[a-z]/.test(text) ? last.text.slice(0, -1) + text : last.text + ' ' + text
      last.end = line.end
      last.page = line.page
    } else out.push({ ...line, text, bullet, ...(bullet ? { lead: 0 } : {}) })
    out[out.length - 1].gap = false
    if (line.after) out[out.length - 1].gap = true
  }
  return out
}
/** A text that was pasted, as lines. An empty line ends a paragraph. */
export function linesOfText(text) {
  const out = []
  for (const raw of String(text).replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.replace(/\u00a0/g, ' ').trimEnd()
    if (!line.trim()) {
      if (out.length) out[out.length - 1].after = true
      continue
    }
    const head = /^\s*#{1,4}\s+(.*)$/.exec(line)
    out.push({ text: (head ? head[1] : line).trim().replace(/ {3,}/g, '\t'), ...(head ? { head: true } : {}) })
  }
  return out
}

// ---- who it is ----

const MAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/
const PHONE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/
const WEB = /\b(?:https?:\/\/)?(?:www\.)?(?:[\w-]+\.)+(?:com|org|net|io|dev|me|app|co|info|edu|us|uk|ca|de|eu|tech|ai|xyz|blog|page|example)\b(?:\/[^\s|,;)]*)?/i
const STATE = /\b(?:A[KLRZ]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\b/
const FIRM = /\b(inc|llc|ltd|llp|corp|corporation|company|co|gmbh|ag|plc|group|partners|solutions|systems|services|technologies|studio|studios|labs|bank|hospital|agency|association|foundation|museum|university|college|school|institute|academy|church|library|department|center|centre)\b\.?/i
/** Whether a piece of a line is a place: "Boise, ID", "Berlin, Germany", "Remote". */
const isPlace = (text) => /^(remote|hybrid|on-?site)$/i.test(text) || (/^[A-Z\u00c0-\u00dd][\w\u00c0-\u017f.' -]{1,30},\s*[A-Z][A-Za-z. ]{1,20}(\s+\d{5})?$/.test(text) && !FIRM.test(text) && text.split(' ').length < 7 && !/,\s*(remote|hybrid)$/i.test(text))
function contactsIn(lines, links) {
  const out = []
  const add = (kind, value) => {
    const key = kind + value.toLowerCase().replace(/[^\w@+]/g, '')
    if (value && !out.some((one) => one.key === key)) out.push({ kind, value, key })
  }
  const site = (address) => {
    const at = address.replace(/[.,;]+$/, '')
    if (/linkedin\.com\/(in|pub)\//i.test(at)) add('linkedin', at.replace(/^.*\/(in|pub)\//i, '').replace(/[/?#].*$/, ''))
    else if (/github\.com\/[\w-]+\/?$/i.test(at)) add('github', at.replace(/^.*github\.com\//i, '').replace(/\/$/, ''))
    else if (!/(linkedin|github|google|facebook|twitter|x)\.com\/?$/i.test(at)) add('website', at.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''))
  }
  for (const { text } of lines) {
    let rest = text
    for (let m = MAIL.exec(rest); m; m = MAIL.exec(rest)) {
      add('email', m[0])
      rest = rest.replace(m[0], '\t')
    }
    for (let m = WEB.exec(rest); m; m = WEB.exec(rest)) {
      site(m[0])
      rest = rest.replace(m[0], '\t')
    }
    const phone = PHONE.exec(rest)
    if (phone && phone[0].replace(/\D/g, '').length >= 7) {
      add('phone', phone[0].trim())
      rest = rest.replace(phone[0], '\t')
    }
    for (const piece of rest.split(/\t|\s*[|\u00b7\u2022]\s*/).map((one) => one.trim())) if (isPlace(piece) || (/,/.test(piece) && STATE.test(piece) && piece.length < 70)) add('place', piece)
  }
  for (const link of links) if (/^https?:/i.test(link) && /linkedin\.com\/(in|pub)\/|github\.com\/[\w-]+\/?$/i.test(link)) site(link)
  return out.map(({ kind, value }) => ({ kind, value }))
}

// ---- jobs, schools and all else with a date ----

const ROLE = /\b(engineer|developer|manager|director|analyst|lead|leader|designer|consultant|assistant|associate|intern|officer|specialist|teacher|nurse|administrator|admin|architect|owner|founder|president|chief|head|coordinator|supervisor|technician|clerk|cashier|driver|cook|chef|baker|accountant|scientist|researcher|professor|instructor|tutor|editor|writer|programmer|representative|agent|operator|mechanic|janitor|receptionist|secretary|producer|artist|attorney|lawyer|paralegal|therapist|counselor|advisor|planner|buyer|sales|marketing|staff|cto|ceo|cfo|vp|freelance|volunteer|member|mentor|aid|aide|worker|server|bartender)\b/i
const DEGREE = /\b(b\.?\s?sc?|b\.?\s?a|m\.?\s?sc?|m\.?\s?a|mba|ph\.?\s?d|bachelor|master|associate|diploma|degree|doctor|certificate|ged|major|minor|engineering|science|arts|course)\b/i
const SCHOOL = /\b(university|college|school|institute|academy|polytechnic|universit\u00e4t|universidad|bootcamp)\b/i
const texty = (line) => line.text.length > 95 || (/[.!?]$/.test(line.text) && line.text.split(' ').length > 6)
const LABEL = /^([A-Z][A-Za-z ]{2,20}):\s+(\S.*)$/

function entriesFrom(lines, kind, left) {
  const loose = kind !== 'job'
  // where no point has a dot, those that stand further in are the points: some programs draw their dots
  const base = Math.min(...lines.map((one) => (one.x === undefined ? Infinity : one.x)))
  const inside = !lines.some((one) => one.bullet) && lines.some((one) => one.x > base + 8)
  const all = lines.map((one) => ({ ...one, bullet: one.bullet || (inside && one.x > base + 8), dates: one.bullet || (inside && one.x > base + 8) || texty(one) ? null : datesIn(one.text, loose) }))
  const entries = []
  let now = null
  const begin = (dates) => entries.push((now = { heads: [], start: null, end: null, about: [], points: [], details: [], ...dates }))
  for (let i = 0; i < all.length;) {
    if (all[i].bullet) {
      if (!now) begin({})
      now.points.push(all[i++].text)
      continue
    }
    let end = i
    while (end < all.length && !all[end].bullet) end++
    const group = all.slice(i, end)
    i = end
    const dated = group.map((one, n) => (one.dates ? n : -1)).filter((n) => n >= 0)
    if (!dated.length) {
      // no date: what follows the points of an entry is its details, a paragraph is about it, and a short line begins another
      for (const line of group) {
        const label = LABEL.exec(line.text)
        if (now && label && (now.points.length || now.heads.length)) now.details.push({ label: label[1], value: label[2] })
        else if (now && (texty(line) || (!now.points.length && now.heads.length > 1 && !loose))) now.about.push(line.text)
        else if (now && !now.points.length && !now.about.length && now.heads.length < 2 && !(loose && now.start)) now.heads.push(line)
        else begin({ heads: [line] })
      }
      continue
    }
    // so many lines of a head stand before its date: as with the first of the group, so with the others
    let before = 0
    for (let n = dated[0] - 1; n >= 0 && before < 2 && !texty(group[n]) && !LABEL.test(group[n].text); n--) before++
    const starts = dated.map((n, k) => Math.max(k ? dated[k - 1] + 1 : 0, n - before))
    const rest = (line) => {
      const label = LABEL.exec(line.text)
      if (!now) left.push(line.text)
      else if (label) now.details.push({ label: label[1], value: label[2] })
      else if (now.points.length && !texty(line)) now.points.push(line.text)
      else now.about.push(line.text)
    }
    group.slice(0, starts[0]).forEach(rest)
    dated.forEach((n, k) => {
      const { dates } = group[n]
      begin({ start: dates.start, end: dates.end })
      now.heads.push(...group.slice(starts[k], n), { ...group[n], text: dates.rest })
      for (const line of group.slice(n + 1, k + 1 < dated.length ? starts[k + 1] : group.length)) {
        const heads = now.heads.filter((one) => one.text).flatMap((one) => piecesOf(one.text)).filter((one) => !isPlace(one) && !WEB.test(one)).length
        if (!texty(line) && !LABEL.test(line.text) && !now.about.length && (heads < 2 || isPlace(line.text)) && now.heads.length < 4) now.heads.push(line)
        else rest(line)
      }
    })
  }
  return named(entries, kind)
}
const piecesOf = (text) => text.split(/\t|\s+[|\u00b7\u2022]\s+|\s+[\u2013\u2014]\s+|\s+-\s+/).map((one) => one.trim().replace(/^[,;]|[,;]$/g, '').trim()).filter(Boolean)

/** Which of the words in the head of an entry are its title, whom it was for, and where. */
function named(entries, kind) {
  const made = entries.map((one) => {
    const heads = []
    let [place, link] = ['', '']
    for (const piece of one.heads.flatMap((line) => piecesOf(line.text))) {
      const web = WEB.exec(piece)
      if (isPlace(piece) && !place && (heads.length || one.heads.length > 1 || /remote/i.test(piece))) place = piece
      else if (web && web[0].length > piece.length - 3) link = web[0]
      else {
        // "Acme, Boise, ID" and "Acme (Remote)" have the place behind the name
        const behind = /^(.*?)(?:,\s*|\s+\()((?:[A-Z][\w.' -]+,\s*[A-Z]{2})|Remote|Hybrid)\)?$/.exec(piece)
        if (behind && !place && (STATE.test(behind[2]) || /^(remote|hybrid)$/i.test(behind[2])) && behind[1]) {
          place = behind[2]
          heads.push(behind[1])
        } else heads.push(piece)
      }
    }
    // everything in one line: "Engineer, Acme", "Engineer at Acme"
    if (heads.length === 1 && ['job', 'volunteer', 'education', 'certificate'].includes(kind)) {
      const m = /^(.+?)\s+(?:at|@)\s+(.+)$/.exec(heads[0]) || (/^([^,]+),\s+(.+)$/.exec(heads[0]) && !/^[^,]+,\s*(inc|llc|ltd|co|corp)\b\.?$/i.test(heads[0]) ? /^([^,]+),\s+(.+)$/.exec(heads[0]) : null)
      if (m) heads.splice(0, 1, m[1], m[2])
    }
    return { ...one, heads, place, link }
  })
  const [title, org] = kind === 'education' ? [DEGREE, SCHOOL] : [ROLE, FIRM]
  const score = (text) => (text ? (title.test(text) ? 1 : 0) - (org.test(text) ? 1 : 0) : 0)
  // the order is the same in a whole section: one name that says nothing goes by the others
  const vote = ['job', 'education', 'volunteer'].includes(kind) ? made.reduce((sum, { heads }) => sum + (heads.length > 1 ? score(heads[0]) - score(heads[1]) : 0), 0) : 1
  let above = null
  return made.map(({ heads, place, link, start, end, about, points, details }) => {
    const [a, b, ...more] = heads
    const [first, second] = b && vote < 0 ? [b, a] : [a, b]
    const alone = !b && a && score(a) < 0 // only a company
    // where the company stands above its roles, a role by itself is one more at the same company
    const again = !b && a && vote < 0 && !alone && above
    above = {
      kind, title: calm(alone ? '' : first || ''), org: again ? above.org : calm(alone ? a : second || ''), place: calm(place) || (again ? above.place : ''), start, end: end === start ? null : end, link,
      about: [...more.map(calm), ...about].join('\n'), points, details,
    }
    return above
  }).filter((one) => one.title || one.org || one.points.length)
}

// ---- skills ----

function skillsFrom(lines) {
  const out = []
  let group = ''
  for (const line of lines) {
    let { text } = line
    const named = line.lead && line.lead < text.length ? [text.slice(0, line.lead), text.slice(line.lead)] : (/^([^:\t,]{2,40})(?::|\t)\s*(\S.*)$/.exec(text) || []).slice(1)
    if (named.length === 2) [group, text] = [named[0].replace(/[:\s]+$/, ''), named[1].replace(/^[:\s]+/, '')]
    else if (!/[,;\t|\u00b7\u2022]/.test(text) && !line.bullet && (line.bold || /:$/.test(text))) {
      group = text.replace(/:$/, '')
      continue
    }
    if (/[.!?]$/.test(text) && text.split(' ').length > 12) continue // a sentence and no list
    for (const piece of text.replace(/\.$/, '').split(/[;\t|\u00b7\u2022]|,(?![^(]*\))|\s\/\s/)) {
      const m = /^(.*?)\s*\(([^)]*)\)$/.exec(piece.trim())
      const name = (m ? m[1] : piece).trim().replace(/^and\s+/i, '')
      if (name && name.length <= 50 && name.split(' ').length <= 6) out.push({ name, group, level: m ? m[2] : '' })
    }
  }
  return once(out, (one) => one.name)
}

/**
 * `lines`: from readPdf(), readDocx() or linesOfText(). `links`: where links of it lead. → a draft:
 * { name, headline, contacts: [{ kind, value }], summary, entries: [{ kind, title, org, place, start, end, link, about, points, details }],
 *   skills: [{ name, group, level }], left: [text], references: [text] }. `references`: those of `left` that are about other people
 */
export function readResume(raw, links = []) {
  // the name of a section can stand in the line of what follows it
  const lines = whole(raw.flatMap((line) => {
    const at = line.text.indexOf('\t')
    const head = at > 0 && !line.bullet && sectionOf(line.text.slice(0, at)) ? line.text.slice(0, at) : null
    return head && !datesIn(line.text) ? [{ ...line, text: head, end: line.x, head: true }, { ...line, text: line.text.slice(at + 1), x: line.x + 1, lead: 0 }] : [line]
  }))
  const parts = [{ id: 'top', lines: [] }]
  for (const line of lines) {
    const id = line.bullet ? null : sectionOf(line.text)
    // where headings have a look of their own, a word in the text that is alike is none
    if (id && !(line.size && parts.length > 1 && parts[1].size && line.size < parts[1].size - 0.6 && !line.bold)) parts.push({ id, size: line.size, lines: [] })
    else parts[parts.length - 1].lines.push(line)
  }
  const draft = { name: '', headline: '', contacts: [], summary: '', entries: [], skills: [], left: [], references: [] }
  const reach = (line) => MAIL.test(line.text) || WEB.test(line.text) || (PHONE.test(line.text) && line.text.replace(/\D/g, '').length >= 7)
  const top = parts.flatMap((part) => (part.id === 'top' || part.id === 'contact' ? part.lines : []))
  draft.contacts = contactsIn(top, links)
  const isName = (line) => /^[\p{L}.,'\u2019 -]+$/u.test(line.text) && line.text.split(/\s+/).length >= 2 && line.text.length < 50 && !isPlace(line.text)
  const names = top.filter((line) => isName(line) && !reach(line))
  const largest = Math.max(0, ...names.map((line) => line.size || 0))
  const name = names.find((line) => !largest || line.size === largest)
  // a side column can come first: then the name begins the text after it
  const other = !name && lines.find((line) => isName(line) && line.size && line.size >= Math.max(...lines.map((one) => one.size || 0)))
  const who = name || other
  if (who) draft.name = calm(who.text)
  const after = who ? lines.slice(lines.indexOf(who) + 1, lines.indexOf(who) + 4) : []
  const headline = after.find((line) => !reach(line) && !isPlace(line.text) && !sectionOf(line.text) && line.text.length < 90 && !/^["\u201c]|[.!?]$/.test(line.text) && !/\d{4}/.test(line.text) && !line.bullet && (top.includes(line) || other))
  if (headline) draft.headline = calm(headline.text)
  const placed = new Set([who, headline])
  const long = top.filter((line) => !placed.has(line) && !reach(line) && texty(line) && !/^["\u201c]/.test(line.text))
  const paragraphs = [...long.map((line) => line.text)]
  for (const line of top) if (!placed.has(line) && !long.includes(line) && !reach(line) && !contactsIn([line], []).length) draft.left.push(line.text)
  for (const { id, lines: own } of parts.slice(1)) {
    const mine = own.filter((line) => !placed.has(line))
    if (id === 'summary') paragraphs.push(...mine.map((line) => (line.bullet ? '- ' : '') + line.text))
    else if (id === 'skills') draft.skills.push(...skillsFrom(mine))
    else if (id === 'none') {
      draft.references.push(...mine.map((line) => line.text)) // other people: they are never handed on
      draft.left.push(...mine.map((line) => line.text))
    }
    else if (id !== 'contact' && mine.length) draft.entries.push(...entriesFrom(mine, id, draft.left))
  }
  draft.summary = paragraphs.join('\n').trim()
  draft.skills = once(draft.skills, (one) => one.name)
  return draft
}
