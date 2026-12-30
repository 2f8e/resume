// What is in the file, as its pages, its commands and a resume need it. Pure: nothing here changes anything.
import { newestFirst, stretchWords } from './resume-dates.js'
import { KINDS } from './resume.js'
import { once } from './skill-names.js'

/** What each kind of entry is called: one of them, the button that adds one, its fields, and its section on a resume. */
export const KIND = Object.freeze({
  job: { one: 'Job', section: 'Experience', title: 'Job title', org: 'Company', points: 'What you did and achieved' },
  education: { one: 'Education', section: 'Education', title: 'Degree or course', org: 'School', points: 'Worth mentioning' },
  project: { one: 'Project', section: 'Projects', title: 'Name of the project', org: 'Your role, or for whom', points: 'What you did' },
  certificate: { one: 'Certificate', section: 'Certificates', title: 'Certificate', org: 'Given by', points: 'Worth mentioning' },
  award: { one: 'Award', section: 'Awards', title: 'Award', org: 'Given by', points: 'Worth mentioning' },
  publication: { one: 'Publication', section: 'Publications', title: 'Title', org: 'Where it appeared', points: 'Worth mentioning' },
  volunteer: { one: 'Volunteering', section: 'Volunteering', title: 'What you do there', org: 'Organisation', points: 'What you did' },
  other: { one: 'Something else', section: 'Other', title: 'What', org: 'Where', points: 'Worth mentioning' },
})
/** The sections of a resume, in the order they have until somebody changes it. */
export const SECTIONS = Object.freeze(['summary', 'job', 'project', 'education', 'skills', 'certificate', 'award', 'publication', 'volunteer', 'other'])
export const sectionName = (id) => (id === 'summary' ? 'Summary' : id === 'skills' ? 'Skills' : KIND[id].section)

export const personOf = (store) => {
  const ws = store.get('ws')
  return { name: (ws && store.value(ws, 'fullName')) || '', headline: (ws && store.value(ws, 'headline')) || '' }
}
/** The entries of one kind, or of all: kind by kind, the newest first. */
export const entriesOf = (store, kind) => {
  const all = store.list('entry')
  return (kind ? [kind] : KINDS).flatMap((one) => all.filter((rec) => store.value(rec, 'kind') === one).sort(newestFirst))
}
export const pointsOf = (store, id) => store.children(id, 'point')
/** The other wordings of a bullet point. */
export const wordingsOf = (store, point) => store.children(point, 'wording')
/** The one a resume shows in place of the usual one, or null. */
export const wordingOn = (store, resume, point) => {
  const chosen = store.value(resume, 'wordings') || []
  return chosen.length ? wordingsOf(store, point.id).find((one) => chosen.includes(one.id)) || null : null
}
/** What a bullet point says on a resume. */
export const textOn = (store, resume, point) => store.value(wordingOn(store, resume, point) || point, 'text') || ''
/** The details of an entry that may stand on a resume. */
export const detailsOf = (store, id) => store.children(id, 'detail').filter((rec) => store.value(rec, 'own') !== true)
export const ownOf = (store, id) => store.children(id, 'detail').filter((rec) => store.value(rec, 'own') === true)
export const titleOfEntry = (store, rec) => [store.value(rec, 'title'), store.value(rec, 'org')].filter(Boolean).join(', ')
export const whenOf = (store, rec, by) => stretchWords(store.value(rec, 'start'), store.value(rec, 'end'), by)

/** The skills by their groups, in the order each group first comes. Without a group: ''. */
export function groupsOf(store, skills = store.list('skill')) {
  const groups = []
  for (const rec of skills) {
    const name = store.value(rec, 'group') || ''
    const same = groups.find((one) => one.name.toLowerCase() === name.toLowerCase())
    if (same) same.skills.push(rec)
    else groups.push({ name, skills: [rec] })
  }
  return groups
}

const WEB = /^(https?:\/\/)?((?:[\w-]+\.)+[a-z]{2,}(?:[:/?#]\S*)?)$/i
/** An address of the web as it is shown, and where it leads; null for anything else. */
export function webOf(value) {
  const m = WEB.exec(String(value || '').trim())
  return m ? { text: m[2].replace(/^www\./i, '').replace(/\/$/, ''), link: (m[1] || 'https://') + m[2] } : null
}
/** A way to reach somebody: what stands on the resume, and where a press leads. */
export function reachOf(kind, value) {
  const said = String(value || '').trim()
  if (kind === 'email') return { text: said, link: /^\S+@\S+$/.test(said) ? 'mailto:' + said : null }
  if (kind === 'phone') return { text: said, link: /\d/.test(said) ? 'tel:' + (/^\s*\+/.test(said) ? '+' : '') + said.replace(/\D/g, '') : null }
  if (kind === 'place') return { text: said, link: null }
  const web = webOf(said)
  if (web) return web
  const handle = /^@?([\w.-]+)$/.exec(said)
  if (handle && kind === 'linkedin') return { text: 'linkedin.com/in/' + handle[1], link: 'https://www.linkedin.com/in/' + handle[1] }
  if (handle && kind === 'github') return { text: 'github.com/' + handle[1], link: 'https://github.com/' + handle[1] }
  return { text: said, link: null }
}

/** The sections of a resume in its order. What it does not name, or no longer knows, does no harm. */
export function orderOf(store, resume) {
  const own = store.value(resume, 'order')
  const known = Array.isArray(own) ? own.filter((id, i) => SECTIONS.includes(id) && own.indexOf(id) === i) : []
  return known.length ? [...known, ...SECTIONS.filter((id) => !known.includes(id))] : [...SECTIONS]
}

/** The entries of a kind in the order they have on a resume: what somebody put on top, then by date. */
export function inOrder(store, resume, kind) {
  const top = store.value(resume, 'first') || []
  const all = entriesOf(store, kind)
  return [...all.filter((rec) => top.includes(rec.id)), ...all.filter((rec) => !top.includes(rec.id))]
}

const SETS = Object.freeze({ contact: 'contacts', entry: 'entries', point: 'points', detail: 'details', skill: 'skills' })
/** The field of a resume that says whether a record of this type stands on it. */
export const setFor = (type) => SETS[type]
export const isOn = (store, resume, rec) => store.value(resume, SETS[rec.type]).includes(rec.id)

const offSkills = (store, resume) => (Array.isArray(store.value(resume, 'offSkills')) ? store.value(resume, 'offSkills') : [])
/** The skills that stand below an entry on a resume: those used there, whether or not the section of the skills has them. `all`: also those put off. */
export function skillsBelow(store, resume, rec, all = false) {
  const mine = store.value(resume, 'jobSkills') === true ? store.value(rec, 'skills') || [] : []
  const off = all ? [] : offSkills(store, resume)
  return mine.length ? once(store.list('skill').filter((one) => mine.includes(one.id)), (one) => store.value(one, 'name')).filter((one) => !off.includes(rec.id + ' ' + one.id)) : []
}

/**
 * What stands on a resume, and nothing else of the file: this is all that a template, a text and a PDF are given. A detail
 * that is only for the person is left out whatever the resume says, and so are notes.
 */
export function contentOf(store, resume) {
  const on = (rec) => isOn(store, resume, rec)
  const value = (rec, field) => store.value(rec, field) || ''
  const dates = store.value(resume, 'dates')
  const by = dates === 'month' && store.value(resume, 'days') === true ? 'day' : dates
  // the skills of an entry are a detail of it like any other, so every template and every text knows how to show them
  const used = (rec) => {
    const names = skillsBelow(store, resume, rec).map((one) => value(one, 'name'))
    return names.length ? [{ label: 'Skills', value: names.join(', ') }] : []
  }
  // several roles at one company, one after the other: it is named at the first of them
  const named = (all) => (store.value(resume, 'oneOrg') !== true ? all : all.map((one, i) => {
    const above = all[i - 1]
    if (!above || !one.org || above.org.trim().toLowerCase() !== one.org.trim().toLowerCase()) return one
    return { ...one, org: '', web: one.web && above.web && one.web.link === above.web.link ? null : one.web, place: one.place === above.place ? '' : one.place }
  }))
  const person = personOf(store)
  const summary = store.get(store.value(resume, 'summary') || '-')
  const section = {
    summary: () => ({ kind: 'text', text: summary ? value(summary, 'text') : '' }),
    skills: () => ({ kind: 'skills', groups: groupsOf(store, once(store.list('skill').filter((rec) => store.value(resume, 'noSkills') !== true && on(rec)), (rec) => value(rec, 'name'))).map((group) => ({ name: group.name, items: group.skills.map((rec) => ({ name: value(rec, 'name'), level: value(rec, 'level') })) })) }),
  }
  const entries = (kind) => ({ kind: 'entries', entries: named(inOrder(store, resume, kind).filter(on).map((rec) => ({
    title: value(rec, 'title'), org: value(rec, 'org'), place: store.value(resume, 'noPlaces') ? '' : value(rec, 'place'), when: whenOf(store, rec, by), web: webOf(value(rec, 'link')), about: value(rec, 'about'),
    points: pointsOf(store, rec.id).filter(on).map((one) => textOn(store, resume, one)),
    details: [...detailsOf(store, rec.id).filter(on).map((one) => ({ label: value(one, 'label'), value: value(one, 'value') })), ...used(rec)],
  }))) })
  const full = (one) => (one.kind === 'text' ? one.text.trim() !== '' : (one.entries || one.groups).length > 0)
  return {
    name: person.name, headline: value(resume, 'headline') || person.headline,
    contacts: store.list('contact').filter(on).map((rec) => ({ kind: store.value(rec, 'kind'), ...reachOf(store.value(rec, 'kind'), value(rec, 'value')) })),
    sections: orderOf(store, resume).map((id) => ({ id, title: sectionName(id), ...(section[id] ? section[id]() : entries(id)) })).filter(full),
    ...Object.fromEntries(['template', 'accent', 'paper', 'size', 'fit'].map((field) => [field, store.value(resume, field)])),
  }
}

/** Nothing stands on it but perhaps a name. */
export const isBare = (content) => content.sections.length === 0 && content.contacts.length === 0

/** What a file is called: "Kim Example, resume, Acme". The company is only in the name, never in a resume, where the next one could read it. */
export const fileName = (store, company, what = 'resume') => [personOf(store).name, what, company].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase())

const bare = (text) => String(text).replace(/(\*\*|__)(?=\S)(.+?)(?<=\S)\1/g, '$2').replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1 ($2)')
/** The resume as text: `md` as Markdown, otherwise plain, for the fields of a form that takes no PDF. */
export function textOf(content, md = false) {
  const said = md ? (text) => text : bare
  const head = (text, level) => (md ? '#'.repeat(level) + ' ' + text : level === 2 ? text.toUpperCase() : text)
  const out = [[content.name && head(content.name, 1), content.headline, content.contacts.map((one) => one.text).join(' | ')].filter(Boolean).join('\n')]
  for (const section of content.sections) {
    out.push(head(section.title, 2))
    if (section.kind === 'text') out.push(said(section.text.trim()))
    else if (section.kind === 'skills') out.push(section.groups.map((group) => (md ? '- ' : '') + (group.name ? group.name + ': ' : '') + skillWords(group.items)).join('\n'))
    else for (const one of section.entries) {
      out.push([head([one.title, one.org].filter(Boolean).join(', '), 3), [one.when, one.place, one.web && one.web.text].filter(Boolean).join(' | '), one.about && said(one.about.trim()), ...one.points.map((text) => '- ' + said(text.trim().replace(/\s*\n\s*/g, ' '))), one.details.map((detail) => detail.label + (detail.value ? ': ' + detail.value : '')).join(' | ')].filter(Boolean).join('\n'))
    }
  }
  return out.filter(Boolean).join('\n\n') + '\n'
}
export const skillWords = (items) => items.map((one) => one.name + (one.level ? ' (' + one.level + ')' : '')).join(', ')
