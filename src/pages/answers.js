// Answers to what forms ask, and stories for an interview: written once, found again, and copied.
import { ASKED, isStory, storyLine } from '../parts/around-read.js'
import { entriesOf, titleOfEntry } from '../parts/resume-read.js'
import { openFields, openForm } from '../shell/forms.js'
import { listPage } from '../shell/listpage.js'
import { pickButton } from '../shell/picker.js'
import { h } from '../shell/dom.js'
import { helpAnswer } from './ai-help.js'
import { copyText } from './resume-out.js'

const entryOptions = (store) => entriesOf(store).map((rec) => ({ id: rec.id, label: titleOfEntry(store, rec) }))

/** `kind`: 'form' or 'story'. `title`: the question, when it is known. `done(id)`: called with the new one. */
export function newAnswer(ctx, { kind = 'form', title = null, done } = {}) {
  const { store } = ctx
  const story = kind === 'story'
  openForm(ctx, {
    test: 'add-answer', title: story ? 'New story' : 'New answer', submit: 'Add', size: 'wide',
    intro: story ? 'What was the matter, what you did, and how it ended. Three or four sentences that you can tell.' : 'Write it once. The next form that asks gets it with one press.',
    fields: [
      { id: 'title', label: story ? 'What is it about?' : 'What do they ask?', kind: 'pick', value: title ? { id: title, label: title } : null, required: story ? 'Give it a name.' : 'Write the question.', placeholder: ASKED[kind][0], options: () => ASKED[kind].map((one) => ({ id: one, label: one })), create: (text) => '\u201c' + text + '\u201d' },
      { id: 'text', label: story ? 'The story' : 'Your answer', kind: 'long' },
      ...(story ? [{ id: 'entry', label: 'Where it happened', kind: 'pick', none: 'Nowhere in particular', options: () => entryOptions(store), placeholder: 'A job, a project' }] : []),
    ],
    run({ title: asked, text, entry }) {
      const fields = { kind, title: asked.create || asked.label || asked.id, text, entry: entry && entry.id ? entry.id : null }
      const id = store.tx(story ? 'Add story' : 'Add answer', (t) => t.create('answer', Object.fromEntries(Object.entries(fields).filter(([, value]) => value))))
      if (done) done(id)
    },
  })
}
export function openAnswer(ctx, id) {
  const { store } = ctx
  const story = isStory(store, store.get(id))
  const where = pickButton(ctx, {
    test: 'answer-entry', label: 'Where it happened', none: 'Nowhere in particular', placeholder: 'A job, a project', options: () => entryOptions(store),
    text: () => storyLine(store, store.get(id)) || 'Nowhere in particular',
    onPick: (value) => ctx.act('Change story', () => store.tx('Change story', (t) => t.update(id, { entry: value ? value.id : null }))),
  })
  openFields(ctx, id, {
    test: 'edit-answer', title: story ? 'Story' : 'Answer', size: 'wide',
    fields: [{ field: 'title', label: story ? 'What it is about' : 'What they ask', keep: true, test: 'answer-title' }, { field: 'text', label: story ? 'The story' : 'Your answer', long: true, test: 'answer-text' }, ...(story ? [{ el: h('div', { class: 'pf-field' }, where.el), paint: where.paint }] : [])],
    actions: [
      { label: 'Copy', icon: 'copy', test: 'answer-copy', always: true, run: () => copyText(ctx, store.value(store.get(id), 'text') || '', 'Answer') },
      { label: 'Draft it with AI\u2026', icon: 'bolt', test: 'answer-ai', run: () => helpAnswer(ctx, id) },
    ],
    remove() {
      store.tx(story ? 'Delete story' : 'Delete answer', (t) => t.remove(id))
      ctx.sayUndo('Deleted', 'answer')
    },
  })
}

export function mountAnswers(ctx) {
  const { store } = ctx
  const row = (rec) => ({
    id: rec.id, title: store.value(rec, 'title'), line: store.value(rec, 'text') || '', facts: [storyLine(store, rec)].filter(Boolean), open: () => openAnswer(ctx, rec.id), state: store.value(rec, 'text') ? null : { word: 'No answer yet', tone: 'warn' },
    menu: () => [store.value(rec, 'text') && { label: 'Copy', icon: 'copy', test: 'answer-menu-copy', run: () => copyText(ctx, store.value(rec, 'text'), 'Answer') }, { label: 'Change it', icon: 'pen', test: 'answer-change', run: () => openAnswer(ctx, rec.id) }],
  })
  return listPage(ctx, {
    test: 'answers', title: 'Answers', search: 'Search answers',
    lead: () => 'What forms ask, and stories to tell in an interview. Only for you.',
    action: { label: 'New answer', test: 'answers-new', run: () => newAnswer(ctx) },
    others: [{ label: 'New story', icon: 'plus', test: 'answers-story', run: () => newAnswer(ctx, { kind: 'story' }) }],
    read() {
      const all = store.list('answer')
      return { groups: [{ id: 'form', title: 'What forms ask', rows: all.filter((one) => !isStory(store, one)).map(row) }, { id: 'story', title: 'Stories to tell', rows: all.filter((one) => isStory(store, one)).map(row) }] }
    },
    empty: () => ({ title: 'Answer it once', text: 'Every form asks why you want to work there, what you expect to earn and when you can begin. Keep your answers here, and stories that show what you can do.', actions: [{ label: 'New answer', icon: 'plus', test: 'answers-first', run: () => newAnswer(ctx) }, { label: 'New story', icon: 'plus', test: 'stories-first', run: () => newAnswer(ctx, { kind: 'story' }) }] }),
  })
}
