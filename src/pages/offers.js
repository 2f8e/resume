// What an offer holds, and several of them side by side.
import { offersOf, offerSums } from '../parts/around-read.js'
import { titleOfApplication } from '../parts/apply-read.js'
import { button, fill, h } from '../shell/dom.js'
import { sheetFrame } from '../shell/filesheets.js'
import { recordField } from '../shell/pieces.js'
import { choiceField, dayField, dayWords, todayOf } from './common.js'

// written the same everywhere, so that what is shown is read back as the same number
const plain = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })
const money = (n) => plain(Math.round(n))
/** "150,000", "150.000", "150k", "$42.50", "42,50" → a number. Three figures behind a comma or a dot are thousands, one or two are a part. */
export function readNumber(text) {
  const said = text.replace(/[\s\u00a0\u202f'$\u20ac\u00a3]/g, '').replace(/[,.](?=\d{3}(?!\d))/g, '').replace(/,(\d{1,2})(?=k?$)/i, '.$1')
  const m = /^(\d+(?:\.\d+)?)(k?)$/i.exec(said)
  return m ? { value: Number(m[1]) * (m[2] ? 1000 : 1) } : { problem: 'Not a number. Try \u201c150,000\u201d or \u201c42.50\u201d.' }
}
const PER = { year: 'a year', month: 'a month', hour: 'an hour' }

/** The offer of an application, as fields on its page. → { el, paint() } */
export function offerCard(ctx, at) {
  const { store } = ctx
  const id = () => at.id
  const number = (field, label, placeholder) => recordField(ctx, { id, field, label, placeholder, mode: 'decimal', test: 'offer-' + field, read: readNumber, show: plain })
  const day = (field, label) => recordField(ctx, { id, field, label, test: 'offer-' + field, ...dayField(ctx, true) })
  const per = choiceField(ctx, { id, field: 'payPer', label: 'That is', test: 'offer-per', options: [['year', 'a year'], ['month', 'a month'], ['hour', 'an hour']] })
  const fields = [number('offerPay', 'Pay', '150,000'), per, number('bonus', 'Bonus in a year', ''), recordField(ctx, { id, field: 'equity', label: 'Shares or options', test: 'offer-equity' }), number('daysOff', 'Days off in a year', '20'), number('hours', 'Hours a week', '40'), day('offerStart', 'You begin'), day('offerUntil', 'They want an answer by')]
  const note = recordField(ctx, { id, field: 'offerNote', label: 'What else counts', long: true, placeholder: 'Health insurance, retirement, the way to work, the people', test: 'offer-note' })
  const sums = h('p', { class: 'rs-dim', test: 'offer-sums' })
  const compare = button('Compare your offers', { class: 'pf-btn', test: 'offer-compare', icon: 'chart', onclick: () => openCompare(ctx) })
  return { el: h('section', { class: 'pf-card pf-stack', test: 'offer' }, h('header', { class: 'rs-part-head' }, h('h2', null, 'The offer'), compare), h('div', { class: 'pf-pair' }, fields.map((one) => one.el)), note.el, sums), paint() {
    for (const one of [...fields, note]) one.paint()
    const app = store.get(at.id)
    if (!store.value(app, 'payPer')) per.el.querySelector('button').setAttribute('aria-pressed', 'true') // a year, until somebody says otherwise
    const got = offerSums(store, app)
    sums.textContent = got.year === null ? '' : 'Together ' + money(got.together) + ' a year, or ' + plain(Math.round(got.hour * 100) / 100) + ' for each hour you really work.'
    sums.hidden = got.year === null
    compare.hidden = offersOf(store).length < 2
  } }
}

export function openCompare(ctx) {
  const { store } = ctx
  const offers = offersOf(store)
  const value = (app, field) => store.value(app, field)
  const LINES = [
    ['Pay', (app) => (value(app, 'offerPay') ? plain(value(app, 'offerPay')) + ' ' + (PER[value(app, 'payPer')] || PER.year) : ''), (app) => offerSums(store, app).year],
    ['Pay and bonus, a year', (app) => (offerSums(store, app).together === null ? '' : money(offerSums(store, app).together)), (app) => offerSums(store, app).together],
    ['For an hour of work', (app) => (offerSums(store, app).hour === null ? '' : plain(Math.round(offerSums(store, app).hour * 100) / 100)), (app) => offerSums(store, app).hour],
    ['Days off', (app) => (value(app, 'daysOff') ? plain(value(app, 'daysOff')) : ''), (app) => value(app, 'daysOff')],
    ['Hours a week', (app) => (value(app, 'hours') ? plain(value(app, 'hours')) : ''), (app) => (value(app, 'hours') ? -value(app, 'hours') : null)],
    ['Shares or options', (app) => value(app, 'equity') || ''], ['Place', (app) => value(app, 'place') || ''], ['You begin', (app) => (value(app, 'offerStart') ? dayWords(value(app, 'offerStart'), todayOf(ctx)) : '')],
    ['Answer by', (app) => (value(app, 'offerUntil') ? dayWords(value(app, 'offerUntil'), todayOf(ctx)) : '')], ['What else counts', (app) => value(app, 'offerNote') || ''],
  ].filter(([, words]) => offers.some((app) => words(app)))
  /** The best of a line, when there is one best. */
  const best = (rank) => {
    const all = rank ? offers.map((app) => rank(app)).filter((n) => n !== null && n !== undefined) : []
    const top = Math.max(...all)
    return all.length > 1 && all.filter((n) => n === top).length === 1 ? top : null
  }
  return ctx.layers.sheet((body, close) => {
    fill(sheetFrame(body, close, 'Your offers'), h('p', { class: 'pf-fs-text pf-fs-dim' }, 'What is best in a line is marked. What counts most for you stands in no table.'),
      h('div', { class: 'rs-offers', test: 'offers' }, offers.map((app) => h('section', { class: 'pf-card', test: 'offer-one', id: app.id }, h('h3', null, titleOfApplication(store, app)), h('dl', { class: 'rs-offer-lines' }, LINES.map(([label, words, rank]) => {
        const top = best(rank)
        const said = words(app)
        return h('div', null, h('dt', null, label), h('dd', { 'data-best': String(top !== null && rank(app) === top) }, said || 'Not said', top !== null && rank(app) === top && h('span', { class: 'pf-state', 'data-tone': 'good' }, 'Best')))
      })), button('Open it', { class: 'pf-btn', test: 'offer-open', icon: 'right', onclick: () => {
        close()
        ctx.go('application/' + app.id)
      } })))), h('div', { class: 'pf-form-foot' }, button('Close', { class: 'pf-btn pf-quiet', test: 'offers-close', onclick: () => close() })))
  }, { test: 'compare', label: 'Your offers', size: 'wide', focus: '[data-test="offers-close"]' })
}
