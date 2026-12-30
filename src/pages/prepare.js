// Before an interview: what they may ask and what to say, what to ask them, the stories, and what was said in each round.
import { ASKED, isStory, questionsOf, storyLine, timeWords } from '../parts/around-read.js'
import { stepsOf, stepWord } from '../parts/apply-read.js'
import { button, h } from '../shell/dom.js'
import { pickButton } from '../shell/picker.js'
import { emptyBox, recordField } from '../shell/pieces.js'
import { createRows } from '../shell/rows.js'
import { askButton } from './ai-ask.js'
import { helpPrepare } from './ai-help.js'
import { newAnswer, openAnswer } from './answers.js'
import { dayWords, halfDay, todayOf } from './common.js'
import { newStep, openStep } from './apply-make.js'

export function mountPrepare(ctx, at) {
  const { store } = ctx
  const app = () => store.get(at.id)
  const rows = createRows(store)

  // ---- the rounds ----
  const rounds = h('ul', { class: 'rs-wordings', test: 'rounds' })
  const round = ({ id }) => {
    const head = h('button', { type: 'button', class: 'rs-link', test: 'round-open', onclick: () => openStep(ctx, id) })
    const notes = recordField(ctx, { id: () => id, field: 'notes', label: 'What was said', long: true, placeholder: 'Who was there, what they asked, what they told you, what you promised', test: 'round-notes' })
    return { el: h('li', { class: 'pf-stack', test: 'round', id }, head, notes.el), paint(step) {
      head.textContent = [stepWord(store, step), store.value(step, 'day') ? dayWords(store.value(step, 'day'), todayOf(ctx)) : '', timeWords(store.value(step, 'time'), halfDay()), store.value(step, 'where')].filter(Boolean).join(' \u00b7 ')
      notes.paint()
    } }
  }
  const noRound = emptyBox({ title: 'No interview yet', text: 'When they invite you, write down the day and the time. What was said is kept with it.', actions: [{ label: 'New interview', icon: 'plus', test: 'prepare-step', run: () => newStep(ctx, at.id) }] })

  // ---- questions ----
  const add = (title, ask) => store.tx('Add question', (t) => t.create('question', { application: at.id, title, ...(ask ? { ask: true } : {}) }))
  function part(ask, title, text) {
    const list = h('ul', { class: 'rs-wordings', test: ask ? 'ask-them' : 'ask-you' })
    const row = ({ id }) => {
      const asked = recordField(ctx, { id: () => id, field: 'title', label: 'The question', quiet: true, long: true, oneLine: true, keep: true, test: 'question-title' })
      const say = recordField(ctx, { id: () => id, field: 'text', label: ask ? 'What they said' : 'What you say', quiet: true, long: true, placeholder: ask ? 'What they said' : 'What you say', test: 'question-text' })
      const story = ask ? null : pickButton(ctx, {
        test: 'question-story', label: 'Story', none: 'No story', placeholder: 'Find a story', options: () => store.list('answer').map((one) => ({ id: one.id, label: store.value(one, 'title') })),
        text() {
          const one = store.get(store.value(store.get(id), 'story') || '-')
          return one ? store.value(one, 'title') : 'None'
        },
        onPick: (value) => ctx.act('Choose story', () => store.tx('Choose story', (t) => t.update(id, { story: value ? value.id : null }))),
      })
      const away = button('', { class: 'pf-icon-btn', test: 'question-delete', icon: 'trash', label: 'Delete this question', onclick: () => ctx.act('Delete question', () => {
        store.tx('Delete question', (t) => t.remove(id))
        ctx.sayUndo('Question deleted', 'question')
      }) })
      return { el: h('li', { class: 'rs-wording', test: 'question', id }, h('div', { class: 'rs-wording-words pf-stack rs-question' }, asked.el, say.el, story && story.el), away), paint() {
        asked.paint()
        say.paint()
        if (story) {
          story.paint()
          story.el.hidden = store.list('answer').length === 0
        }
        away.hidden = ctx.frozen()
      } }
    }
    const fresh = h('input', { type: 'text', class: 'pf-input', test: ask ? 'ask-them-new' : 'ask-you-new', placeholder: ask ? 'Something you want to know' : 'Something they may ask', 'aria-label': 'New question', autocomplete: 'off', onkeydown: (event) => {
      if (event.key !== 'Enter' || event.isComposing) return
      event.preventDefault()
      take()
    } })
    const take = () => ctx.act('Add question', () => {
      if (fresh.value.trim()) add(fresh.value.trim(), ask)
      fresh.value = ''
      fresh.focus()
    })
    const usual = button('Put in the usual ones', { class: 'pf-btn pf-quiet', test: ask ? 'ask-them-usual' : 'ask-you-usual', icon: 'plus', onclick: () => ctx.act('Add questions', () => {
      store.tx('Add questions', (t) => (ask ? ASKED.theirs : ['Tell us about yourself', 'Why do you want to work here?', ...ASKED.story.slice(0, 3)]).forEach((one) => t.create('question', { application: at.id, title: one, ...(ask ? { ask: true } : {}) })))
      ctx.sayUndo('Added', 'questions')
    }) })
    const adder = h('div', { class: 'rs-new' }, fresh, button('Add', { class: 'pf-btn', test: ask ? 'ask-them-add' : 'ask-you-add', onclick: () => take() }))
    return { el: h('section', { class: 'pf-card pf-stack' }, h('div', null, h('h2', null, title), h('p', { class: 'rs-dim' }, text)), list, adder, usual), paint() {
      const all = questionsOf(store, at.id, ask)
      rows.arrange(list, all.map((one) => rows.of(one, row)))
      adder.hidden = ctx.frozen()
      usual.hidden = ctx.frozen() || all.length > 0
    } }
  }
  const them = part(false, 'What they may ask', 'Say each answer aloud once. That helps more than reading it.')
  const you = part(true, 'What you ask them', 'Two or three. Who asks nothing seems to want nothing.')
  const ask = h('div', null, askButton('Suggest questions for this job\u2026', 'prepare-ai', () => helpPrepare(ctx, at.id)))

  // ---- stories ----
  const stories = h('ul', { class: 'rs-chips', test: 'prepare-stories' })
  const chip = ({ id }) => {
    const el = h('button', { type: 'button', class: 'rs-chip-btn', test: 'prepare-story', id, onclick: () => openAnswer(ctx, id) })
    return { el: h('li', { class: 'rs-chip' }, el), paint(now) {
      el.textContent = store.value(now, 'title')
      el.title = storyLine(store, now)
    } }
  }
  const told = createRows(store)
  const more = button('New story', { class: 'pf-btn', test: 'prepare-new-story', icon: 'plus', onclick: () => newAnswer(ctx, { kind: 'story' }) })
  const box = h('section', { class: 'pf-card pf-stack' }, h('div', { class: 'rs-part-head' }, h('h2', null, 'Your stories'), more), h('p', { class: 'rs-dim' }, 'Things that happened and show what you can do. They are the same for every application.'), stories)

  return { el: h('div', { class: 'pf-stack' }, h('section', { class: 'pf-card pf-stack' }, h('h2', null, 'The rounds'), rounds, noRound), ask, them.el, you.el, box), paint() {
    const { ahead, done } = stepsOf(store, at.id)
    const talks = [...done.slice().reverse(), ...ahead].filter((step) => ['interview', 'call', 'task'].includes(store.value(step, 'kind')))
    rows.arrange(rounds, talks.map((step) => rows.of(step, round)))
    noRound.hidden = talks.length > 0 || ctx.frozen()
    ask.hidden = ctx.frozen() || !store.value(app(), 'posting')
    them.paint()
    you.paint()
    const all = store.list('answer').filter((one) => isStory(store, one))
    told.arrange(stories, all.map((one) => told.of(one, chip)))
    stories.hidden = all.length === 0
    more.hidden = ctx.frozen()
    rows.sweep()
    told.sweep()
  } }
}
