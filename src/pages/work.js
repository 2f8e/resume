// Somebody's history: jobs, schools, projects and the rest, each a list with the newest first.
import { detailsOf, entriesOf, KIND, ownOf, pointsOf, whenOf, wordingsOf } from '../parts/resume-read.js'
import { skillsAt } from '../parts/skill-use.js'
import { listPage } from '../shell/listpage.js'
import { initials } from '../shell/pieces.js'
import { count } from './common.js'
import { newEntry } from './make.js'

export const homeOf = (kind) => 'history/' + kind
/** What the list of a kind is called in the menu, and at the top of its page. */
export const placeOf = (kind) => (kind === 'job' ? 'Jobs' : KIND[kind].section)
export const resumesWith = (store, id) => store.list('resume', { where: { entries: id } })

/** The same once more: for a second position at the same company, or a wording to try. */
export function copyEntry(ctx, id) {
  const { store } = ctx
  const rec = store.get(id)
  const fields = Object.fromEntries(['kind', 'title', 'org', 'place', 'start', 'end', 'link', 'about', 'note'].map((field) => [field, store.value(rec, field)]).filter(([, value]) => value !== null))
  const skills = skillsAt(store, rec).map((one) => one.id) // not what was deleted since: that cannot be named anew
  const to = store.tx('Copy entry', (t) => {
    const made = t.create('entry', { ...fields, ...(skills.length ? { skills } : {}) })
    for (const one of pointsOf(store, id)) {
      const point = t.create('point', { entry: made, text: one.text })
      for (const other of wordingsOf(store, one.id)) t.create('wording', { point, text: other.text })
    }
    for (const one of store.children(id, 'detail')) t.create('detail', { entry: made, label: one.label, value: store.value(one, 'value'), own: store.value(one, 'own') })
    return made
  })
  ctx.go('entry/' + to)
  ctx.sayUndo('A copy of it, on no resume yet', 'entry')
}
export function removeEntry(ctx, id) {
  const { store } = ctx
  const on = resumesWith(store, id).length
  store.tx('Delete entry', (t) => t.remove(id))
  ctx.sayUndo('Deleted' + (on ? ', and gone from ' + count(on, 'resume', 'resumes') : ''), 'entry')
}

const EMPTY = {
  job: { title: 'Your jobs go here', text: 'Write down everything about each of them once: what you did, the team, the tools, what only you should know. A resume shows the part of it that you choose.' },
  education: { title: 'Your education goes here', text: 'Schools, degrees, courses.' },
  project: { title: 'Your projects go here', text: 'Things you built or took part in, at work or in your own time.' },
  certificate: { title: 'Your certificates go here', text: 'Certificates and licences, with who gave them and when.' },
  award: { title: 'Your awards go here', text: 'Prizes, scholarships and honours.' },
  publication: { title: 'Your publications go here', text: 'Articles, papers, books, talks.' },
  volunteer: { title: 'Your volunteering goes here', text: 'What you do for others without pay. It is told like a job.' },
  other: { title: 'Everything else goes here', text: 'Memberships, courses, interests: whatever fits nowhere else.' },
}
export const mountWork = (kind) => (ctx) => {
  const { store } = ctx
  const make = () => newEntry(ctx, kind)
  return listPage(ctx, {
    test: kind, title: placeOf(kind), search: 'Search',
    action: { label: 'New ' + KIND[kind].one.toLowerCase(), test: kind + '-new', run: make },
    columns: [{ id: 'title', label: 'What' }, { id: 'when', label: 'When', down: true }, { id: 'points', label: 'Bullet points', end: true, down: true, wide: true, before: 'points:' }, { id: 'details', label: 'Details', end: true, down: true, wide: true, before: 'details:' }, { id: 'on', label: 'On resumes', end: true, down: true, before: 'on resumes:' }],
    read: () => ({ groups: [{ id: kind, rows: entriesOf(store, kind).map((rec) => {
      const [points, details, on] = [pointsOf(store, rec.id).length, detailsOf(store, rec.id).length + ownOf(store, rec.id).length, resumesWith(store, rec.id).length]
      return {
        id: rec.id, title: store.value(rec, 'title'), line: [store.value(rec, 'org'), store.value(rec, 'place')].filter(Boolean).join(' \u00b7 '), mark: { text: initials(store.value(rec, 'org') || store.value(rec, 'title')), colour: 0 }, path: 'entry/' + rec.id,
        cells: { when: whenOf(store, rec, 'day'), points: points ? String(points) : '', details: details ? String(details) : '', on: on ? String(on) : '' }, by: { when: store.value(rec, 'end') === 'now' ? '9999' : store.value(rec, 'end') || store.value(rec, 'start'), points, details, on },
        menu: () => [{ label: 'Open', icon: 'pen', test: 'entry-open', run: () => ctx.go('entry/' + rec.id) }, { label: 'Copy', icon: 'copy', test: 'entry-copy', run: () => ctx.act('Copy entry', () => copyEntry(ctx, rec.id)) }, { label: 'Delete', icon: 'trash', danger: true, test: 'entry-delete', run: () => ctx.act('Delete entry', () => removeEntry(ctx, rec.id)) }],
      }
    }) }] }),
    empty: () => ({ ...EMPTY[kind], actions: [{ label: 'Add ' + (kind === 'job' ? 'your latest job' : 'one'), icon: 'plus', test: kind + '-first', run: make }] }),
  })
}
