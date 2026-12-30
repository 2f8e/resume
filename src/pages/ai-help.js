// Where an AI model helps in this app: a bullet point, a cover letter, a posting. What goes out is in src/parts/ai-questions.js; the
// window is the skeleton's (ai-ask.js). Everything that comes back is offered, and nothing is taken over but by a press.
import { askAnswer, askLetter, askMatch, askNote, askPoint, askPrepare, askSort, givenIn } from '../parts/ai-questions.js'
import { sentences, strangers } from '../parts/ai.js'
import { resumeFor } from '../parts/apply-read.js'
import { noteOf } from '../parts/around-read.js'
import { addWording } from '../parts/resume-actions.js'
import { textOn, wordingOn } from '../parts/resume-read.js'
import { button, h } from '../shell/dom.js'
import { openAsk } from './ai-ask.js'

/** What stands below something a model wrote. */
const doubt = (text, given) => {
  const made = strangers(text, given)
  return made.length ? h('p', { class: 'rs-doubt', test: 'ai-doubt' }, 'Not in what you wrote: ' + made.slice(0, 8).join(', ') + '. Is it true?') : null
}
const asksOf = (asks) => (sentences(asks).length ? h('section', { class: 'rs-asks', test: 'ai-asks' }, h('h3', null, 'It would help to know, if you do'), h('ul', null, sentences(asks).slice(0, 4).map((one) => h('li', null, one)))) : null)
const CARE = 'A model can sound sure and be wrong. Read each word: you will be asked about it.'

/** Better wordings of a bullet point. `resume`: the id of the one it is for; what is taken then stands there and nowhere else. */
export function helpPoint(ctx, id, { resume = null, posting = '', company = '' } = {}) {
  const { store } = ctx
  const forOne = resume && store.get(resume)
  const text = forOne ? textOn(store, forOne, store.get(id)) : store.value(store.get(id), 'text')
  const keep = (label, words, close, done, icon, test) => button(label, { class: 'pf-btn', test, icon, onclick: () => ctx.act('Change bullet point', () => {
    if (!store.get(id)) return
    done()
    close()
    ctx.sayUndo(words, 'point')
  }) })
  let asked = null
  openAsk(ctx, {
    test: 'ai-point', title: 'A better wording',
    intro: '\u201c' + text.replace(/\*\*|__/g, '') + '\u201d',
    sends: 'this bullet point, the others of the job with its title and company, details that are not only for you, and the skills you used there' + (posting ? ', and the posting' + (company ? ' of ' + company : '') : ''),
    wish: 'What should it say or stress?',
    question: (wish) => (asked = askPoint(store, store.get(id), { wish, posting, text })),
    show(value, { close, again }) {
      const given = givenIn(asked)
      const offered = sentences(value.wordings)
      return [
        h('p', { class: 'pf-fs-text pf-fs-dim' }, CARE),
        offered.length ? offered.slice(0, 3).map((said) => h('div', { class: 'pf-card rs-offer', test: 'ai-wording' }, h('p', null, said), doubt(said, given), h('div', { class: 'rs-finding-do' }, forOne
          ? [keep('Use it on this resume', 'It stands on this resume. The usual wording is still there', close, () => addWording(store, id, said, resume), 'check', 'ai-keep'), keep('Change it everywhere', 'Changed', close, () => store.tx('Change bullet point', (t) => t.update((wordingOn(store, store.get(resume), store.get(id)) || { id }).id, { text: said })), null, 'ai-take')]
          : [keep('Take this one', 'Changed', close, () => store.tx('Change bullet point', (t) => t.update(id, { text: said })), 'check', 'ai-take'), keep('Keep it beside the usual one', 'Kept. Choose it on a resume', close, () => addWording(store, id, said), 'plus', 'ai-keep')]))) : h('p', { class: 'pf-fs-text' }, 'It has nothing better.'),
        asksOf(value.asks),
        h('div', { class: 'pf-form-foot' }, button('Ask again, with an answer', { class: 'pf-btn', test: 'ai-again', icon: 'repeat', onclick: () => again() })),
      ]
    },
  })
}

/** A draft for the cover letter of an application. */
export function helpLetter(ctx, id) {
  const { store } = ctx
  const app = store.get(id)
  const resume = resumeFor(store, app)
  let asked = null
  openAsk(ctx, {
    test: 'ai-letter', title: 'Draft the cover letter',
    intro: 'A draft from what you have done and what they ask for. Make it yours: a letter that anybody could have sent helps nobody.',
    sends: (resume ? 'what stands on the resume \u201c' + store.value(resume, 'name') + '\u201d without your name and contacts' : 'your history without your name and contacts, and without what is only for you') + ', the role, the company' + (store.value(app, 'posting') ? ', and the posting' : ''),
    wish: 'Why this job? What should it mention?',
    question: (wish) => (asked = askLetter(store, store.get(id), { wish })),
    show(value, { close, again }) {
      const paragraphs = sentences(value.paragraphs)
      const text = paragraphs.join('\n\n')
      const had = (store.value(store.get(id), 'letter') || '').trim()
      const greeting = /^Dear [^\n]*/.exec(had) || ['Dear ' + (store.value(store.get(id), 'contact') || 'Hiring Manager').split(',')[0].trim() + ',']
      return [
        h('p', { class: 'pf-fs-text pf-fs-dim' }, CARE),
        h('div', { class: 'pf-card rs-offer', test: 'ai-draft' }, paragraphs.map((one) => h('p', null, one)), doubt(text, givenIn(asked))),
        asksOf(value.asks),
        h('div', { class: 'pf-form-foot' }, button(had && had !== greeting[0] ? 'Put it in the place of the letter' : 'Take it as the letter', { class: 'pf-btn pf-primary', test: 'ai-take', icon: 'check', onclick: () => ctx.act('Draft letter', () => {
          if (!store.get(id)) return
          store.tx('Draft letter', (t) => t.update(id, { letter: greeting[0] + '\n\n' + text }))
          close()
          ctx.sayUndo('The draft is your letter now. Go over it once', 'letter')
        }) }), button('Ask again, with an answer', { class: 'pf-btn', test: 'ai-again', icon: 'repeat', onclick: () => again() })),
      ]
    },
  })
}

const SHOWN = { yes: ['You show it', 'good'], partly: ['Partly', 'warn'], no: ['Not there', 'plain'] }
/** What a posting asks for, beside the history. `onPoint(id)`: somebody wants a bullet point on the resume. */
export function helpMatch(ctx, id) {
  const { store } = ctx
  let asked = null
  openAsk(ctx, {
    test: 'ai-match', title: 'What do they ask for?',
    intro: 'A model reads the posting and says, point by point, where your history shows what they look for.',
    sends: 'the posting, and your whole history without your name, contacts, notes and what is only for you',
    question: () => (asked = askMatch(store, store.get(id))),
    show(value, { again }) {
      const resume = resumeFor(store, store.get(id))
      return [
        h('p', { class: 'pf-fs-text pf-fs-dim' }, 'It can be wrong, and it only knows what you wrote down.'),
        value.asks.slice(0, 14).map((one) => {
          const where = Array.from(new Set(one.where.map((n) => asked.points.get(String(n).replace(/[^\d]/g, ''))))).map((point) => point && store.get(point)).filter(Boolean).slice(0, 3)
          return h('div', { class: 'pf-card rs-offer', test: 'ai-ask' }, h('div', { class: 'rs-offer-head' }, h('strong', null, one.ask), h('span', { class: 'pf-state', 'data-tone': SHOWN[one.shown][1] }, SHOWN[one.shown][0])), h('p', null, one.say), where.map((point) => {
            const on = !!resume && store.value(resume, 'points').includes(point.id) && store.value(resume, 'entries').includes(store.value(point, 'entry'))
            return h('p', { class: 'rs-quote' }, '\u201c' + store.value(point, 'text').replace(/\*\*|__/g, '') + '\u201d', resume && (on ? h('span', { class: 'rs-dim' }, ' On your resume') : h('span', { class: 'rs-dim' }, ' Not on this resume')))
          }))
        }),
        value.asks.length === 0 && h('p', { class: 'pf-fs-text' }, 'It found nothing that is asked for. Is the posting whole?'),
        h('div', { class: 'pf-form-foot' }, button('Ask again', { class: 'pf-btn', test: 'ai-again', icon: 'repeat', onclick: () => again() })),
      ]
    },
  })
}

/** The text of an old resume, sorted by a model where the rules got it wrong. `take(value)`: what came back. */
export function helpSort(ctx, got, take) {
  let asked = null
  openAsk(ctx, {
    test: 'ai-sort', title: 'Sort it with a model',
    intro: 'The rules of this app read most resumes, but not all. A model can sort the text once more. It is to copy your words and not to change them.',
    sends: 'the text of this resume, without the lines with your name, address, email or phone, and without your references. Read it first if you want to be sure',
    question: () => (asked = askSort(got)),
    show: (value, { close }) => [
      h('p', { class: 'pf-fs-text' }, 'It found ' + value.entries.length + ' entries and ' + value.skills.reduce((sum, one) => sum + one.names.length, 0) + ' skills. You look through them next.'),
      doubt(value.entries.flatMap((one) => [one.title, one.org, one.about, ...one.points]).join('. '), givenIn(asked)),
      h('div', { class: 'pf-form-foot' }, button('Look through them', { class: 'pf-btn pf-primary', test: 'ai-take', icon: 'check', onclick: () => {
        close()
        take(value)
      } })),
    ],
  })
}

/** A draft for an answer or a story. */
export function helpAnswer(ctx, id) {
  const { store } = ctx
  const entry = store.get(store.value(store.get(id), 'entry') || '-')
  let asked = null
  openAsk(ctx, {
    test: 'ai-answer', title: 'Draft it',
    intro: '\u201c' + store.value(store.get(id), 'title') + '\u201d',
    sends: 'the question, what you wrote so far, and ' + (entry ? 'the job it happened at' : 'your history') + ', without your name, contacts, notes and what is only for you',
    wish: 'What should be in it?',
    question: (wish) => (asked = askAnswer(store, store.get(id), { wish })),
    show: (value, { close, again }) => [
      h('p', { class: 'pf-fs-text pf-fs-dim' }, CARE), h('div', { class: 'pf-card rs-offer', test: 'ai-draft' }, h('p', null, value.text), doubt(value.text, givenIn(asked))), asksOf(value.asks),
      h('div', { class: 'pf-form-foot' }, button(store.value(store.get(id), 'text') ? 'Put it in the place of yours' : 'Take it', { class: 'pf-btn pf-primary', test: 'ai-take', icon: 'check', onclick: () => ctx.act('Draft answer', () => {
        if (!store.get(id)) return
        store.tx('Draft answer', (t) => t.update(id, { text: value.text }))
        close()
        ctx.sayUndo('Taken over. Say it aloud once', 'answer')
      }) }), button('Ask again, with an answer', { class: 'pf-btn', test: 'ai-again', icon: 'repeat', onclick: () => again() })),
    ],
  })
}

/** Questions for an interview, each put down with a press. */
export function helpPrepare(ctx, id) {
  const { store } = ctx
  let asked = null
  openAsk(ctx, {
    test: 'ai-prepare', title: 'What may they ask?',
    intro: 'A model reads the posting and your history, and says what is likely to come up.',
    sends: 'the posting, and your whole history without your name, contacts, notes and what is only for you',
    question: () => (asked = askPrepare(store, store.get(id))),
    show(value, { close }) {
      const put = (fields) => button('Put it down', { class: 'pf-btn', test: 'ai-put', icon: 'plus', onclick: (event) => ctx.act('Add question', () => {
        if (!store.get(id)) return close()
        store.tx('Add question', (t) => t.create('question', { application: id, ...fields }))
        const el = event.target.closest('button')
        el.disabled = true
        el.querySelector('span').textContent = 'It is there'
      }) })
      const said = (one) => one.where.map((n) => asked.points.get(String(n).replace(/[^\d]/g, ''))).map((point) => point && store.get(point)).filter(Boolean).slice(0, 2).map((point) => store.value(point, 'text').replace(/\*\*|__/g, ''))
      return [
        h('p', { class: 'pf-fs-text pf-fs-dim' }, 'It guesses. The questions are likely, and not certain.'),
        value.questions.slice(0, 8).map((one) => h('div', { class: 'pf-card rs-offer', test: 'ai-question' }, h('strong', null, one.question), h('p', null, one.tip), said(one).map((text) => h('p', { class: 'rs-quote' }, '\u201c' + text + '\u201d')), put({ title: one.question, ...(said(one).length ? { text: said(one).join('\n') } : {}) }))),
        value.theirs.length > 0 && h('h3', { class: 'rs-import-head' }, 'What you could ask them'),
        value.theirs.slice(0, 5).map((text) => h('div', { class: 'pf-card rs-offer', test: 'ai-theirs' }, h('p', null, text), put({ title: text, ask: true }))),
        h('div', { class: 'pf-form-foot' }, button('Done', { class: 'pf-btn pf-primary', test: 'ai-done', onclick: () => close() })),
      ]
    },
  })
}

/** The words of an email after a talk or a silence. `take(text)`: the whole email, with the greeting and the name that no model was told. */
export function helpNote(ctx, id, kind, take) {
  const { store } = ctx
  openAsk(ctx, {
    test: 'ai-note', title: 'Write the email',
    sends: 'the role and the company, and what you add here. No name', wish: 'What should it mention?',
    question: (wish) => askNote(store, store.get(id), kind, { wish }),
    show(value, { close, again }) {
      const parts = noteOf(store, store.get(id), kind).text.split('\n\n')
      const words = [parts[0], ...sentences(value.paragraphs), parts[parts.length - 1]].join('\n\n')
      return [h('div', { class: 'pf-card rs-offer', test: 'ai-draft' }, words.split('\n\n').map((one) => h('p', null, one))), h('div', { class: 'pf-form-foot' }, button('Take it', { class: 'pf-btn pf-primary', test: 'ai-take', icon: 'check', onclick: () => {
        close()
        take(words)
      } }), button('Ask again', { class: 'pf-btn', test: 'ai-again', icon: 'repeat', onclick: () => again() }))]
    },
  })
}
