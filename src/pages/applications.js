// The applications: whom somebody wrote to, how each stands, and what is to be done about it.
import { datesAhead, offersOf } from '../parts/around-read.js'
import { setState } from '../parts/apply-actions.js'
import { dayApplied, isClosed, needOf, resumeFor, stateOf, STATES, stepsOf, stepWord } from '../parts/apply-read.js'
import { listPage } from '../shell/listpage.js'
import { applicationRow, needMark, newApplication, newStep, openApplied, saveCalendar } from './apply-make.js'
import { dayWords, todayOf } from './common.js'
import { openCompare } from './offers.js'
import { openNote } from './people.js'

/** How many need somebody today. */
export const waiting = (ctx) => ctx.store.list('application').filter((app) => needOf(ctx.store, app, todayOf(ctx))).length

export function removeApplication(ctx, id) {
  ctx.store.tx('Delete application', (t) => t.remove(id))
  ctx.sayUndo('Application deleted, with its letter', 'application')
}
export function applicationMenu(ctx, app) {
  const { store } = ctx
  const state = stateOf(store, app)
  const to = (next, label, icon) => ({ label, icon, test: 'application-' + next, run: () => ctx.act('Change state', () => {
    setState(store, app.id, next, todayOf(ctx))
    ctx.sayUndo(STATES[next].word, 'application')
  }) })
  return [
    state === 'saved' && { label: 'I applied\u2026', icon: 'check', test: 'application-applied', run: () => openApplied(ctx, app.id) },
    !isClosed(store, app) && { label: 'New step\u2026', icon: 'calendar', test: 'application-step', run: () => newStep(ctx, app.id) },
    !isClosed(store, app) && state !== 'saved' && { label: 'Ask how it stands\u2026', icon: 'mail', test: 'application-ask', run: () => openNote(ctx, app.id, 'followup') },
    !isClosed(store, app) && stepsOf(store, app.id).done.some((step) => store.value(step, 'kind') === 'interview') && { label: 'Say thank you\u2026', icon: 'mail', test: 'application-thanks', run: () => openNote(ctx, app.id, 'thanks') },
    !isClosed(store, app) && state !== 'saved' && to('rejected', 'They said no', 'x'),
    !isClosed(store, app) && to('withdrawn', 'I no longer want it', 'archive'),
    { label: 'Delete', icon: 'trash', danger: true, test: 'application-delete', run: () => ctx.act('Delete application', () => {
      if (ctx.state.get('page').startsWith('application/')) ctx.go('applications/all')
      removeApplication(ctx, app.id)
    }) },
  ]
}

export function mountApplications(ctx) {
  const { store } = ctx
  return listPage(ctx, {
    test: 'applications', title: 'Applications', search: 'Search applications',
    action: { label: 'New application', test: 'applications-new', run: () => newApplication(ctx) },
    others: [{ label: 'From an address', icon: 'mail', test: 'applications-by-mail', when: () => store.list('application').length > 0, run: () => newApplication(ctx, { by: 'person' }) },
      { label: 'Calendar file', icon: 'calendar', test: 'applications-calendar', always: true, when: () => datesAhead(store).length > 0, run: () => saveCalendar(ctx, datesAhead(store)) },
      { label: 'Compare offers', icon: 'chart', test: 'applications-offers', always: true, when: () => offersOf(store).length > 1, run: () => openCompare(ctx) }],
    lead() {
      const n = waiting(ctx)
      return n ? (n === 1 ? 'One needs you today.' : n + ' need you today.') : ''
    },
    filters: [{ id: 'which', label: 'Which', usual: 'open', options: [{ id: 'open', label: 'Open' }, { id: 'closed', label: 'Closed' }, { id: 'all', label: 'All' }] }],
    columns: [{ id: 'title', label: 'Company' }, { id: 'applied', label: 'Applied', down: true, before: 'applied' }, { id: 'next', label: 'Next', down: true, wide: true }, { id: 'resume', label: 'Resume', down: true, wide: true }],
    read({ which }, sorted) {
      const today = todayOf(ctx)
      const all = store.list('application')
      const closed = all.filter((app) => isClosed(store, app))
      const shown = which === 'all' ? all : which === 'closed' ? closed : all.filter((app) => !closed.includes(app))
      const row = (app) => {
        const { facts, state, ...base } = applicationRow(ctx, app)
        const [next] = stepsOf(store, app.id).ahead
        const resume = resumeFor(store, app)
        const day = dayApplied(store, app)
        return { ...base, state: needMark(ctx, app) || (sorted ? state : null), cells: { applied: day ? dayWords(day, today) : '', next: next ? stepWord(store, next) + ', ' + dayWords(store.value(next, 'day'), today) : '', resume: resume ? store.value(resume, 'name') : '' }, by: { applied: day || '', next: next ? store.value(next, 'day') : '' }, menu: () => applicationMenu(ctx, app) }
      }
      return {
        counts: { which: { open: all.length - closed.length, closed: closed.length, all: all.length } },
        groups: Object.entries(STATES).map(([id, state]) => {
          const mine = shown.filter((app) => stateOf(store, app) === id)
          // who needs something stands first, then what went out last
          const order = (app) => (needOf(store, app, today) ? '1' : '0') + (dayApplied(store, app) || '')
          return { id, title: state.word, sum: String(mine.length), rows: mine.sort((a, b) => order(b).localeCompare(order(a))).map(row) }
        }),
      }
    },
    empty({ which }) {
      if (store.list('application').length) return { title: which === 'closed' ? 'Nothing is closed' : 'Nothing is open', text: which === 'closed' ? 'What was accepted, turned down or given up is kept here.' : 'Everything you applied for has been decided.' }
      return { title: 'Follow every application', text: 'The company and its posting, the cover letter, the resume you sent, and each step until they decide. You are reminded when it is time to ask.', actions: [{ label: 'New application', icon: 'plus', test: 'applications-first', run: () => newApplication(ctx) }, { label: 'From an address', icon: 'mail', test: 'applications-person', run: () => newApplication(ctx, { by: 'person' }) }] }
    },
  })
}
