// How it goes: how many answered, by resume and by where the job was found; and all of it as a table for another program.
import { goesOf, logTable } from '../parts/around-read.js'
import { figureRow } from '../shell/charts.js'
import { h } from '../shell/dom.js'
import { createList, pageHead } from '../shell/listpage.js'
import { emptyBox } from '../shell/pieces.js'
import { newApplication } from './apply-make.js'
import { count, todayOf } from './common.js'

const FEW = 10 // fewer say little about what works
const part = (n, of) => (of ? Math.round((n / of) * 100) + '%' : '')
const daysWords = (days) => (days === null ? '' : count(Math.round(days), 'day', 'days'))

export function mountWorks(ctx) {
  const { store } = ctx
  const head = pageHead(ctx, { title: 'What works', test: 'works', others: [{ label: 'Save as a table', icon: 'download', test: 'works-table', always: true, when: () => store.list('application').length > 0, run: () => ctx.planfile.file.downloadText('Applications ' + todayOf(ctx) + '.csv', '\ufeff' + logTable(store), 'text/csv') }] })
  const figures = figureRow('works-figures')
  const table = (test, title, none, read) => {
    const list = createList(ctx, {
      test, columns: [{ id: 'title', label: title }, { id: 'sent', label: 'Sent', end: true, down: true, before: 'sent' }, { id: 'answered', label: 'Answered', end: true, down: true, bar: true, before: 'answered' }, { id: 'interview', label: 'Interviews', end: true, down: true, before: 'interviews' }, { id: 'offer', label: 'Offers', end: true, down: true, wide: true }, { id: 'days', label: 'Until an answer', end: true, wide: true }],
      read: () => ({ groups: [{ id: 'all', rows: read().map((one) => ({
        id: one.name || 'none', title: one.name || none,
        cells: { sent: String(one.sent), answered: { text: one.answered + (one.sent > 3 ? ', ' + part(one.answered, one.sent) : ''), part: one.answered / one.sent }, interview: String(one.interview), offer: String(one.offer), days: daysWords(one.days) },
        by: { sent: one.sent, answered: one.answered / one.sent, interview: one.interview, offer: one.offer, days: one.days },
      })) }] }),
      empty: () => ({ text: 'Nothing yet.' }),
    })
    return { el: h('section', { class: 'rs-part' }, h('header', { class: 'rs-part-head' }, h('h2', null, title)), list.el), paint: list.paint }
  }
  const tables = [table('works-resumes', 'Resume', 'Without a resume', () => goesOf(store).resumes), table('works-sources', 'Where you found it', 'Not written down', () => goesOf(store).sources)]
  const none = emptyBox({ title: 'Nothing was sent yet', text: 'When you have applied a few times, you see here which resume and which source bring answers.', actions: [{ label: 'New application', icon: 'plus', test: 'works-first', run: () => newApplication(ctx) }] })
  const some = h('div', { class: 'pf-stack' }, figures.el, tables.map((one) => one.el))
  return { el: h('div', { class: 'pf-page', test: 'works-page' }, h('div', { class: 'pf-page-in' }, head.el, some, none)), paint() {
    const { all } = goesOf(store)
    head.paint(!all.sent ? '' : all.sent < FEW ? 'With ' + count(all.sent, 'application', 'applications') + ', chance says more than any resume. Take it as a hint.' : 'Answered means any word back: a call, an interview, an offer, or a no.')
    some.hidden = !all.sent
    none.hidden = !!all.sent
    if (!all.sent) return
    figures.paint([
      { id: 'sent', label: 'Sent', value: String(all.sent), line: '' }, { id: 'answered', label: 'Answered', value: String(all.answered), line: part(all.answered, all.sent) },
      { id: 'interview', label: 'Interviews', value: String(all.interview), line: part(all.interview, all.sent) }, { id: 'offer', label: 'Offers', value: String(all.offer), line: part(all.offer, all.sent) },
      ...(all.days === null || all.answered < 3 ? [] : [{ id: 'days', label: 'Until an answer', value: daysWords(all.days), line: 'half of them sooner' }]),
    ])
    tables.forEach((one) => one.paint())
  } }
}
