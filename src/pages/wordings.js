// The wordings of one bullet point: write more of them, and choose the one for a resume.
import { applicationsWith, isClosed } from '../parts/apply-read.js'
import { addWording, chooseWording } from '../parts/resume-actions.js'
import { wordingOn, wordingsOf } from '../parts/resume-read.js'
import { button, fill, h } from '../shell/dom.js'
import { sheetFrame } from '../shell/filesheets.js'
import { recordField } from '../shell/pieces.js'
import { createRows } from '../shell/rows.js'
import { askButton } from './ai-ask.js'
import { helpPoint } from './ai-help.js'

/** The posting a resume is for, when there is exactly one that is still open: { posting, company }, or nothing. */
export function postingFor(ctx, resume) {
  const { store } = ctx
  const all = resume ? applicationsWith(store, resume).filter((app) => store.value(app, 'posting') && !isClosed(store, app)) : []
  return all.length === 1 ? { posting: store.value(all[0], 'posting'), company: store.value(all[0], 'company') } : {}
}

/** `resume`: the id of the one it is chosen for. Without it they are only written down. */
export function openWordings(ctx, point, { resume } = {}) {
  const { store } = ctx
  const rec = () => store.get(point)
  const on = () => (resume && store.get(resume)) || null
  let off = () => {}
  const sheet = ctx.layers.sheet((body, close) => {
    const main = sheetFrame(body, close, 'Wordings')
    const rows = createRows(store)
    const list = h('ul', { class: 'rs-wordings', test: 'wordings' })
    const row = ({ id, type }) => {
      const usual = type === 'point'
      const pick = button('Use this one', { class: 'pf-btn', test: 'wording-pick', id, icon: 'check', onclick: () => ctx.act('Choose wording', () => chooseWording(store, resume, point, usual ? null : id)) })
      const text = recordField(ctx, { id: () => id, field: 'text', label: usual ? 'The usual wording' : 'Another wording', what: 'wording', quiet: true, long: true, oneLine: true, keep: true, test: 'wording-text' })
      const where = h('p', { class: 'rs-dim', test: 'wording-where' })
      const away = usual ? null : button('', { class: 'pf-icon-btn', test: 'wording-delete', icon: 'trash', label: 'Delete this wording', onclick: () => ctx.act('Delete wording', () => {
        store.tx('Delete wording', (t) => t.remove(id))
        ctx.sayUndo('Wording deleted', 'wording')
      }) })
      const el = h('li', { class: 'rs-wording', test: 'wording', id }, h('div', { class: 'rs-wording-words' }, text.el, h('div', { class: 'rs-wording-use' }, on() && pick, where)), away)
      return { el, paint() {
        text.paint()
        const chosen = (one) => {
          const now = wordingOn(store, one, rec())
          return usual ? !now : !!now && now.id === id
        }
        const here = !!on() && chosen(on())
        const had = document.activeElement === pick
        pick.hidden = here || ctx.frozen()
        el.setAttribute('data-on', String(here))
        if (had && pick.hidden) text.input.focus()
        if (away) away.hidden = ctx.frozen()
        const others = store.list('resume').filter((one) => one.id !== resume && store.value(one, 'archived') !== true && store.value(one, 'points').includes(point) && chosen(one)).map((one) => store.value(one, 'name'))
        where.textContent = [here ? 'On this resume' : '', usual ? 'The usual one' : '', others.length ? (here ? 'Also on ' : 'On ') + others.slice(0, 3).join(', ') + (others.length > 3 ? ' and ' + (others.length - 3) + ' more' : '') : ''].filter(Boolean).join('. ')
        where.hidden = !where.textContent
      } }
    }
    const fresh = h('textarea', { class: 'pf-input', test: 'wording-new', rows: '2', placeholder: 'Say the same for another kind of job', 'aria-label': 'New wording', onkeydown: (event) => {
      if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
      event.preventDefault()
      take()
    } })
    const take = () => ctx.act('Add wording', () => {
      if (!fresh.value.trim()) return fresh.focus()
      addWording(store, point, fresh.value, resume)
      fresh.value = ''
      fresh.focus()
    })
    const adder = h('div', { class: 'rs-new' }, fresh, button('Add', { class: 'pf-btn', test: 'wording-add', onclick: () => take() }))
    const { company } = postingFor(ctx, resume)
    const ask = askButton(company ? 'Suggest one for ' + company + '\u2026' : 'Suggest one\u2026', 'wording-ai', () => helpPoint(ctx, point, { resume, ...postingFor(ctx, resume) }))
    fill(main, h('p', { class: 'pf-fs-text pf-fs-dim' }, on() ? 'Choose the one for \u201c' + store.value(on(), 'name') + '\u201d. The others stay for your other resumes.' : 'Say it in another way for another kind of job. On each resume you choose the one that stands there.'), list, adder,
      h('div', { class: 'pf-form-foot' }, ask, button('Close', { class: 'pf-btn pf-quiet', test: 'wordings-close', onclick: () => close() })))
    const paint = () => {
      if (!rec() || (resume && !on())) return close()
      rows.arrange(list, [rec(), ...wordingsOf(store, point)].map((one) => rows.of(one, row)))
      adder.hidden = ask.hidden = ctx.frozen()
      rows.sweep()
    }
    off = ctx.planfile.on('change', paint)
    paint()
  }, { test: 'wordings-sheet', label: 'Wordings', size: 'wide', focus: '[data-test="wording-new"]', onClose: () => off() })
  return sheet
}
