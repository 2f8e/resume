// Somebody's history: jobs, schools, projects and the rest, each a list with the newest first.
import { detailsOf, entriesOf, KIND, ownOf, pointsOf, whenOf } from '../parts/resume-read.js'
import { listPage, openMenu } from '../shell/listpage.js'
import { initials } from '../shell/pieces.js'
import { count } from './common.js'
import { newEntry } from './make.js'

export const MORE = Object.freeze(['certificate', 'award', 'publication', 'volunteer', 'other'])
export const resumesWith = (store, id) => store.list('resume', { where: { entries: id } })

/** The same once more: for a second position at the same company, or a wording to try. */
export function copyEntry(ctx, id) {
  const { store } = ctx
  const rec = store.get(id)
  const fields = Object.fromEntries(['kind', 'title', 'org', 'place', 'start', 'end', 'link', 'about', 'note'].map((field) => [field, store.value(rec, field)]).filter(([, value]) => value !== null))
  const to = store.tx('Copy entry', (t) => {
    const made = t.create('entry', fields)
    for (const type of ['point', 'detail']) for (const one of store.children(id, type)) t.create(type, { entry: made, ...(type === 'point' ? { text: one.text } : { label: one.label, value: store.value(one, 'value'), own: store.value(one, 'own') }) })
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
}
export const mountWork = (kinds) => (ctx) => {
  const { store } = ctx
  const [kind] = kinds
  const several = kinds.length > 1
  const name = several ? 'more' : kind
  const make = (anchor) => (several ? openMenu(ctx, anchor, kinds.map((one) => ({ label: KIND[one].one, test: 'make-' + one, run: () => newEntry(ctx, one) }))) : newEntry(ctx, kind))
  const page = listPage(ctx, {
    test: name, title: several ? 'More' : kind === 'job' ? 'Jobs' : KIND[kind].section, search: 'Search',
    action: { label: several ? 'New' : 'New ' + KIND[kind].one.toLowerCase(), test: name + '-new', run: () => make(page.el.querySelector('[data-test="more-new"]')) },
    columns: [{ id: 'title', label: 'What' }, { id: 'when', label: 'When', down: true }, { id: 'points', label: 'Bullet points', end: true, down: true, wide: true, before: 'points:' }, { id: 'details', label: 'Details', end: true, down: true, wide: true, before: 'details:' }, { id: 'on', label: 'On resumes', end: true, down: true, before: 'on resumes:' }],
    read: () => ({ groups: kinds.map((one) => ({ id: one, title: several ? KIND[one].section : '', rows: entriesOf(store, one).map((rec) => {
      const [points, details, on] = [pointsOf(store, rec.id).length, detailsOf(store, rec.id).length + ownOf(store, rec.id).length, resumesWith(store, rec.id).length]
      return {
        id: rec.id, title: store.value(rec, 'title'), line: [store.value(rec, 'org'), store.value(rec, 'place')].filter(Boolean).join(' \u00b7 '), mark: { text: initials(store.value(rec, 'org') || store.value(rec, 'title')), colour: 0 }, path: 'entry/' + rec.id,
        cells: { when: whenOf(store, rec), points: points ? String(points) : '', details: details ? String(details) : '', on: on ? String(on) : '' }, by: { when: store.value(rec, 'end') === 'now' ? '9999' : store.value(rec, 'end') || store.value(rec, 'start'), points, details, on },
        menu: () => [{ label: 'Open', icon: 'pen', test: 'entry-open', run: () => ctx.go('entry/' + rec.id) }, { label: 'Copy', icon: 'copy', test: 'entry-copy', run: () => ctx.act('Copy entry', () => copyEntry(ctx, rec.id)) }, { label: 'Delete', icon: 'trash', danger: true, test: 'entry-delete', run: () => ctx.act('Delete entry', () => removeEntry(ctx, rec.id)) }],
      }
    }) })) }),
    empty: () => (several ? { title: 'Everything else', text: 'Certificates, awards, publications, volunteering.', actions: MORE.slice(0, 4).map((one) => ({ label: KIND[one].one, test: 'first-' + one, run: () => newEntry(ctx, one) })) } : { ...EMPTY[kind], actions: [{ label: 'Add ' + (kind === 'job' ? 'your latest job' : 'one'), icon: 'plus', test: name + '-first', run: () => newEntry(ctx, kind) }] }),
  })
  return page
}
