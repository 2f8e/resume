// What was read from an old resume, on its way into the file (docs/app/SPEC.md, "Reading in"). Pure, but for unpacking.
import { readDocx } from './read-docx.js'
import { readLinkedIn } from './read-linkedin.js'
import { readPdf } from './read-pdf.js'
import { linesOfText, readResume } from './read-resume.js'
import { put } from './resume-actions.js'
import { entriesOf, personOf } from './resume-read.js'
import { once, sameSkill } from './skill-names.js'
import { filesIn } from './zip.js'

/** A file somebody chose: → { draft, lines } or it throws in words. `lines`: its text, for whoever sorts it another way. */
export async function readOld(bytes, name = '') {
  const starts = String.fromCharCode(...bytes.subarray(0, 8))
  if (starts.startsWith('PK')) {
    const files = filesIn(bytes)
    if (files.some((one) => one.name === 'word/document.xml')) return sorted(await readDocx(bytes))
    const draft = await readLinkedIn(files)
    if (draft) return { draft, lines: null }
    throw new Error('it is neither a Word file nor what LinkedIn hands out. Choose the .zip as it came')
  }
  if (starts.startsWith('%PDF') || /\.pdf$/i.test(name)) return sorted(await readPdf(bytes))
  if (starts.startsWith('\u00d0\u00cf\u0011\u00e0')) throw new Error('it is an old Word file. Open it in Word, save it as .docx, and choose that')
  if (starts.startsWith('{\\rtf')) throw new Error('it is an RTF file. Open it, copy the text, and paste that')
  const text = new TextDecoder().decode(bytes)
  if (/\0/.test(text.slice(0, 2000))) throw new Error('it is no text, no PDF and no Word file')
  return readPasted(text)
}
export const readPasted = (text) => sorted({ lines: linesOfText(text), links: [] })
const sorted = ({ lines, links }) => ({ draft: readResume(lines, links), lines: lines.map((line) => (line.bullet ? '- ' : '') + line.text) })

const alike = (a, b) => String(a || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') === String(b || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
/** Whether an entry of a draft is in the file already: the same title or company, begun at the same time. */
export const isThere = (store, one) => entriesOf(store, one.kind).some((rec) => alike(store.value(rec, 'title'), one.title) && alike(store.value(rec, 'org'), one.org) && (store.value(rec, 'start') || '').slice(0, 4) === (one.start || '').slice(0, 4))
/** What of a draft is new here: the same draft, each part with `there` when it is known already. */
export function compared(store, draft) {
  const person = personOf(store)
  const skills = store.list('skill').map((rec) => store.value(rec, 'name'))
  const contacts = store.list('contact').map((rec) => store.value(rec, 'value'))
  return {
    name: draft.name && { value: draft.name, there: !!person.name }, headline: draft.headline && { value: draft.headline, there: !!person.headline },
    summary: draft.summary && { value: draft.summary, there: store.list('summary').some((rec) => alike(store.value(rec, 'text'), draft.summary)) },
    contacts: draft.contacts.map((one) => ({ ...one, there: contacts.some((had) => alike(had.split('/').pop(), one.value.split('/').pop())) })),
    entries: draft.entries.map((one) => ({ ...one, there: isThere(store, one) })),
    skills: draft.skills.map((one) => ({ ...one, there: skills.some((had) => sameSkill(had, one.name)) })),
  }
}

/** Take these over, as one step of undo: parts of what compared() gave. → how many entries */
export function takeOver(store, { name, headline, summary, contacts = [], entries = [], skills = [] }) {
  const said = (fields) => Object.fromEntries(Object.entries(fields).filter(([, value]) => value))
  return store.tx('Read in an old resume', (t) => {
    if (name || headline) t.update('ws', said({ fullName: name && name.value, headline: headline && headline.value }))
    for (const { kind, value } of contacts) put(store, t, 'contact', { kind, value })
    if (summary) t.create('summary', { name: 'From an old resume', text: summary.value })
    for (const one of entries) {
      const entry = put(store, t, 'entry', said({ kind: one.kind, title: one.title || one.org || 'Without a title', org: one.title ? one.org : '', place: one.place, start: one.start, end: one.end, link: one.link, about: one.about }))
      for (const text of one.points) put(store, t, 'point', { entry, text })
      for (const { label, value } of one.details) put(store, t, 'detail', { entry, label, value })
    }
    // a skill is one thing: one that is there already is not written down again, although its group was ticked
    const known = store.list('skill').map((rec) => store.value(rec, 'name'))
    for (const { name: skill, group, level } of once(skills, (one) => one.name).filter((one) => !known.some((had) => sameSkill(had, one.name)))) put(store, t, 'skill', said({ name: skill, group, level }))
    return entries.length
  })
}
