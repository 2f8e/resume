// The resumes, each for a kind of job. Before there is anything to put on one, the page says how to begin.
import { applicationsWith } from '../parts/apply-read.js'
import { contentOf, isBare, personOf } from '../parts/resume-read.js'
import { LOOKS } from '../parts/resume-layout.js'
import { listPage } from '../shell/listpage.js'
import { newEntry, newResume } from './make.js'
import { openImport } from './import.js'
import { savePdf } from './resume-out.js'

/** The companies a resume went to, or is to go to. */
export function forWhom(store, rec) {
  const all = Array.from(new Set(applicationsWith(store, rec.id).map((app) => store.value(app, 'company'))))
  return all.slice(0, 3).join(', ') + (all.length > 3 ? ' and ' + (all.length - 3) + ' more' : '')
}
export function archiveResume(ctx, id, archived) {
  ctx.store.tx(archived ? 'Archive resume' : 'Take resume out of the archive', (t) => t.update(id, { archived }))
  ctx.sayUndo(archived ? 'In the archive' : 'Back among the others', 'resume')
}
export function removeResume(ctx, id) {
  ctx.store.tx('Delete resume', (t) => t.remove(id))
  ctx.sayUndo('Resume deleted. Your jobs, and what you sent, are all still there', 'resume')
}
/** What can be done with a resume, wherever it stands. */
export function resumeMenu(ctx, rec) {
  const archived = ctx.store.value(rec, 'archived') === true
  return [
    { label: 'Save as PDF', icon: 'download', test: 'resume-menu-pdf', run: () => savePdf(ctx, rec.id) },
    { label: 'New one like it\u2026', icon: 'copy', test: 'resume-like', run: () => newResume(ctx, { like: rec.id }) },
    { label: archived ? 'Out of the archive' : 'Archive', icon: archived ? 'restore' : 'archive', test: 'resume-archive', run: () => ctx.act('Archive resume', () => archiveResume(ctx, rec.id, !archived)) },
    { label: 'Delete', icon: 'trash', danger: true, test: 'resume-delete', run: () => ctx.act('Delete resume', () => {
      if (ctx.state.get('page').startsWith('resume/')) ctx.go('resumes')
      removeResume(ctx, rec.id)
    }) },
  ]
}

export function mountResumes(ctx) {
  const { store } = ctx
  const started = () => store.list('entry').length > 0
  return listPage(ctx, {
    test: 'resumes', title: 'Resumes', search: 'Search resumes',
    action: { label: 'New resume', test: 'resumes-new', run: () => newResume(ctx) },
    lead: () => (store.list('resume').length ? 'Change a job once, and it changes on all of them.' : ''),
    filters: [{ id: 'which', label: 'Which', usual: 'now', options: [{ id: 'now', label: 'Current' }, { id: 'archived', label: 'Archive' }] }],
    columns: [{ id: 'title', label: 'Resume' }, { id: 'look', label: 'Template', down: true, wide: true }, { id: 'with', label: 'Applications', end: true, down: true, before: 'applications:' }],
    read({ which }) {
      const all = store.list('resume')
      const [old, now] = [true, false].map((state) => all.filter((rec) => (store.value(rec, 'archived') === true) === state))
      return {
        counts: { which: { now: now.length, archived: old.length } },
        groups: [{ id: 'all', rows: (which === 'archived' ? old : now).map((rec) => ({
          id: rec.id, title: store.value(rec, 'name'), line: forWhom(store, rec), path: 'resume/' + rec.id, state: isBare(contentOf(store, rec)) ? { word: 'Empty', tone: 'warn' } : null,
          cells: { look: LOOKS[store.value(rec, 'template')].label, with: String(applicationsWith(store, rec.id).length || '') }, by: { with: applicationsWith(store, rec.id).length },
          menu: () => resumeMenu(ctx, rec),
        })) }],
      }
    },
    empty({ which }) {
      if (which === 'archived') return { title: 'Nothing in the archive', text: 'Resumes you no longer need, but want to keep, go here.' }
      if (started()) return { title: 'Make your first resume', text: 'It begins with everything you wrote down. Then you untick what does not belong, choose how it looks, and save it as a PDF.', actions: [{ label: 'New resume', icon: 'plus', test: 'resumes-first', run: () => newResume(ctx) }] }
      const named = !!personOf(store).name
      const job = { label: 'Add your latest job', icon: 'plus', test: 'start-job', run: () => newEntry(ctx) }
      const me = { label: named ? 'About you' : 'Your name and how to reach you', icon: 'user', test: 'start-me', run: () => ctx.go('me') }
      return { title: 'Write it down once', text: 'Your jobs, with everything about them. Then make as many resumes from it as you like, each with only what matters for that job. All of it stays in this file.', actions: [...(named ? [job, me] : [me, job]), { label: 'Read in an old resume', icon: 'upload', test: 'start-import', run: () => openImport(ctx) }] }
    },
  })
}
