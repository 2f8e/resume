// Who the person is: what stands at the top of a resume.
import { personOf, reachOf } from '../parts/resume-read.js'
import { createList, pageHead } from '../shell/listpage.js'
import { h } from '../shell/dom.js'
import { recordField } from '../shell/pieces.js'
import { newContact, newSummary, openContact, openSummary, REACH } from './make.js'

export function mountMe(ctx) {
  const { store } = ctx
  const head = pageHead(ctx, { title: 'About you', test: 'me' })
  const fields = [
    recordField(ctx, { id: () => 'ws', field: 'fullName', label: 'Your name', placeholder: 'As it should stand at the top', test: 'me-name' }),
    recordField(ctx, { id: () => 'ws', field: 'headline', label: 'Headline', placeholder: 'Software engineer', test: 'me-headline' }),
  ]
  const move = (rec, all, by) => ctx.act('Move', () => store.tx('Move', (t) => t.move(rec.id, by < 0 ? { before: all[all.indexOf(rec) - 1].id } : { after: all[all.indexOf(rec) + 1].id })))
  const menu = (rec, all, open) => () => [
    { label: 'Change it', icon: 'pen', test: 'me-change', run: open },
    all.indexOf(rec) > 0 && { label: 'Move up', icon: 'up', test: 'me-up', run: () => move(rec, all, -1) },
    all.indexOf(rec) < all.length - 1 && { label: 'Move down', icon: 'down', test: 'me-down', run: () => move(rec, all, 1) },
  ]
  const reach = createList(ctx, {
    test: 'contacts',
    read() {
      const all = store.list('contact')
      return { groups: [{ id: 'all', rows: all.map((rec) => {
        const kind = store.value(rec, 'kind')
        const open = () => openContact(ctx, rec.id)
        return { id: rec.id, title: reachOf(kind, store.value(rec, 'value')).text, facts: [REACH.find(([id]) => id === kind)[1]], open, menu: menu(rec, all, open) }
      }) }] }
    },
    empty: () => ({ title: 'How can they reach you?', text: 'Email, phone, the town you live in, your website, LinkedIn. Each resume shows the ones you tick.', actions: [{ label: 'Add one', icon: 'plus', test: 'contacts-first', run: () => newContact(ctx) }] }),
  })
  const sums = createList(ctx, {
    test: 'summaries',
    read() {
      const all = store.list('summary')
      return { groups: [{ id: 'all', rows: all.map((rec) => {
        const open = () => openSummary(ctx, rec.id)
        return { id: rec.id, title: store.value(rec, 'name') || 'Summary', line: store.value(rec, 'text') || '', open, menu: menu(rec, all, open) }
      }) }] }
    },
    empty: () => ({ title: 'No summary yet', text: 'Two or three sentences at the top. Write several, and every resume uses the one that fits.', actions: [{ label: 'Write one', icon: 'plus', test: 'summaries-first', run: () => newSummary(ctx) }] }),
  })
  const adder = (label, test, run) => h('button', { type: 'button', class: 'pf-btn', test, onclick: () => run(ctx) }, label)
  const addReach = adder('Add a way to reach you', 'contacts-add', newContact)
  const addSum = adder('Write another', 'summaries-add', newSummary)
  const part = (title, list, add) => h('section', { class: 'rs-part' }, h('header', { class: 'rs-part-head' }, h('h2', null, title), add), list.el)
  return {
    el: h('div', { class: 'pf-page', test: 'me-page' }, h('div', { class: 'pf-page-in' }, head.el, h('div', { class: 'pf-card pf-pair' }, fields.map((one) => one.el)), part('How they reach you', reach, addReach), part('Summaries', sums, addSum))),
    paint() {
      head.paint(personOf(store).name ? 'What stands at the top. Each resume shows what you tick there.' : 'Begin with your name.')
      fields.forEach((one) => one.paint())
      reach.paint()
      sums.paint()
      addReach.hidden = ctx.frozen() || reach.rows().length === 0
      addSum.hidden = ctx.frozen() || sums.rows().length === 0
    },
  }
}
