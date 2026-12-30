// What LinkedIn hands out when somebody asks for a copy of their data (Settings, Data privacy): a ZIP with a table for each part of
// the profile. Pure, but for unpacking. The names of the columns are those of 2026; one that is missing is empty.
import { readWhen } from './resume-dates.js'
import { filesIn } from './zip.js'

/** A table with commas (RFC 4180) → [{ <column in small letters>: text }]. What stands above the first line with the columns is stepped over. */
export function readTable(text, columns) {
  const rows = [[]]
  let field = ''
  let quoted = false
  const said = text.replace(/^\ufeff/, '')
  for (let i = 0; i < said.length; i++) {
    const c = said[i]
    if (quoted) {
      if (c === '"' && said[i + 1] === '"') field += said[++i]
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"' && field === '') quoted = true
    else if (c === ',' || c === '\n') {
      rows[rows.length - 1].push(field.replace(/\r$/, ''))
      field = ''
      if (c === '\n') rows.push([])
    } else field += c
  }
  rows[rows.length - 1].push(field.replace(/\r$/, ''))
  const head = rows.findIndex((row) => columns.some((name) => row.some((one) => one.trim().toLowerCase() === name)))
  if (head < 0) return []
  const names = rows[head].map((one) => one.trim().toLowerCase())
  return rows.slice(head + 1).filter((row) => row.some((one) => one.trim())).map((row) => Object.fromEntries(names.map((name, i) => [name, (row[i] || '').trim()])))
}

const when = (text) => readWhen(text || '').value || null
/** A description: its lines with a dot or a stroke are points, the others are about it. */
function told(text) {
  const lines = (text || '').split('\n').map((line) => line.trim()).filter(Boolean)
  const dot = /^[-*\u2022\u25cf\u25aa\u25e6\u2013\u2014]\s*/
  return { about: lines.filter((line) => !dot.test(line)).join('\n'), points: lines.filter((line) => dot.test(line)).map((line) => line.replace(dot, '')).filter(Boolean) }
}

/** `files`: what filesIn() gives. → a draft as readResume() gives it, or null when these are not LinkedIn's */
export async function readLinkedIn(files) {
  const table = async (name, ...columns) => {
    const file = files.find((one) => one.name.split('/').pop().toLowerCase() === name + '.csv')
    return file ? readTable(await file.text(), columns) : []
  }
  const [profile] = await table('profile', 'first name')
  const positions = await table('positions', 'company name')
  if (!profile && !positions.length) return null
  const entries = []
  const add = (kind, title, org, { start, end, place = '', link = '', text = '', details = [] }) => {
    if (title || org) entries.push({ kind, title: title || org, org: title ? org || '' : '', place, start: when(start), end: end === undefined ? null : when(end) || (kind !== 'education' && when(start) && ['job', 'volunteer'].includes(kind) ? 'now' : null), link: /^https?:/i.test(link) ? link : '', ...told(text), details })
  }
  for (const one of positions) add('job', one.title, one['company name'], { start: one['started on'], end: one['finished on'], place: one.location, text: one.description })
  for (const one of await table('education', 'school name')) add('education', [one['degree name'], one['field of study']].filter(Boolean).join(', '), one['school name'], { start: one['start date'], end: one['end date'], text: [one.notes, one.activities].filter(Boolean).join('\n') })
  for (const one of await table('projects', 'title')) add('project', one.title, '', { start: one['started on'], end: one['finished on'], link: one.url, text: one.description })
  for (const one of await table('certifications', 'name')) add('certificate', one.name, one.authority, { start: one['started on'], end: one['finished on'], link: one.url, details: one['license number'] ? [{ label: 'Number', value: one['license number'] }] : [] })
  for (const one of await table('honors', 'title')) add('award', one.title, one.issuer, { start: one['issued on'] || one.date, text: one.description })
  for (const one of await table('publications', 'name', 'title')) add('publication', one.name || one.title, one.publisher, { start: one['published on'] || one['publication date'] || one.date, link: one.url, text: one.description })
  for (const one of await table('volunteering', 'role')) add('volunteer', one.role, one['company name'] || one.organization, { start: one['started on'] || one['start date'], end: one['finished on'] || one['end date'] || '', text: one.description })
  for (const one of await table('courses', 'name', 'course name')) add('other', one.name || one['course name'], '', {})
  const contacts = []
  for (const one of await table('email addresses', 'email address')) if (!contacts.length || /yes/i.test(one.primary)) contacts.splice(0, 1, { kind: 'email', value: one['email address'] })
  const [phone] = await table('phonenumbers', 'number')
  if (phone && phone.number) contacts.push({ kind: 'phone', value: phone.number })
  if (profile) {
    if (profile['geo location']) contacts.push({ kind: 'place', value: profile['geo location'] })
    const web = /https?:\/\/[^\s,\]]+/.exec(profile.websites || '')
    if (web) contacts.push({ kind: 'website', value: web[0] })
  }
  return {
    name: profile ? [profile['first name'], profile['last name']].filter(Boolean).join(' ') : '', headline: (profile && profile.headline) || '', contacts, summary: (profile && profile.summary) || '', entries,
    skills: [...(await table('skills', 'name')).map((one) => ({ name: one.name, group: '', level: '' })), ...(await table('languages', 'name')).map((one) => ({ name: one.name, group: 'Languages', level: (one.proficiency || '').toLowerCase() }))].filter((one) => one.name),
    left: [],
  }
}
