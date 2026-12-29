// The windows for applications: a new one, the posting, what was sent, and the steps of its history.
import { addApplication, addStep, letterLike, markApplied } from '../parts/apply-actions.js'
import { dayApplied, hasLetter, isClosed, needOf, papersNow, PLANNED, resumeFor, stateOf, STATES, STEPS, stepsOf, stepWord, titleOfApplication } from '../parts/apply-read.js'
import { addressIn, companyIn, mailLinks, mailOf } from '../parts/apply-mail.js'
import { readPosting } from '../parts/posting.js'
import { fileName } from '../parts/resume-read.js'
import { button, fill, h } from '../shell/dom.js'
import { filePick, readFileText } from '../shell/filesheets.js'
import { openFields, openForm } from '../shell/forms.js'
import { renderMarkdown } from '../shell/markdown.js'
import { initials, recordField } from '../shell/pieces.js'
import { choiceField, count, dayField, dayWords, todayOf } from './common.js'
import { copyText, pagesOf, savePages } from './resume-out.js'

/** What an application needs today, as a mark. It is short, because it stands beside the name on a phone; its page says more. */
export function needMark(ctx, app) {
  const { store } = ctx
  const need = needOf(store, app, todayOf(ctx))
  if (!need) return null
  return { word: need.what === 'due' ? stepWord(store, need.step) : 'No word yet', tone: 'warn' }
}
/** An application as a row, on whichever page it stands. */
export function applicationRow(ctx, app) {
  const { store } = ctx
  const day = dayApplied(store, app)
  return { id: app.id, title: store.value(app, 'company'), line: store.value(app, 'role') || '', mark: { text: initials(store.value(app, 'company')), colour: 2 }, path: 'application/' + app.id, facts: [day ? dayWords(day, todayOf(ctx)) : ''].filter(Boolean), state: needMark(ctx, app) || STATES[stateOf(store, app)], done: isClosed(store, app) }
}

/** What an application is called while nobody knows the company: what the address says, else who it is. */
const nameFor = ({ reach, where, contact }) => where || (reach ? companyIn(reach.address) || (contact || reach.name || reach.address).split(',')[0].trim() : '')
const ADDRESS = /^https?:\/\/\S+$/i
/**
 * Where a posting is pasted, or read from the page somebody saved. `found(what)` is told what the page says besides:
 * { role, company, place, pay, link }. → { el, value(), focus() }
 */
function postingBox(ctx, test, found) {
  const say = h('p', { class: 'pf-field-say', test: test + '-say', 'aria-live': 'polite', hidden: true })
  const tell = (words) => {
    say.textContent = words
    say.hidden = !words
  }
  const area = h('textarea', { class: 'pf-input rs-posting-in', test, rows: '6', placeholder: 'On the page of the job: select the posting, copy it, and paste it here', 'aria-label': 'The posting', onpaste: (event) => {
    const data = event.clipboardData
    const [html, plain] = [data.getData('text/html'), data.getData('text/plain')]
    if (ADDRESS.test(plain.trim())) {
      event.preventDefault()
      found({ link: plain.trim() })
      return tell('The address is kept. A page in a file cannot fetch another page, so copy the words of the posting too.')
    }
    if (!html) return
    event.preventDefault()
    take(readPosting(html), plain)
  } })
  function take(got, instead) {
    const text = got.text || instead || ''
    if (!text.trim()) return tell('There are no words of a posting in it.')
    area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end')
    found(got)
    const also = [got.role && 'role', got.company && 'company', got.place && 'place', got.pay && 'pay', got.link && 'address'].filter(Boolean)
    tell(count(text.split(/\s+/).length, 'word', 'words') + ' kept' + (also.length ? ', and from the page: ' + also.join(', ') : '') + '.')
  }
  const pick = filePick('Choose the page you saved', { test: test + '-file', accept: '.html,.htm,.mhtml,.mht,.txt,.md', icon: 'file', quiet: true, onFile: (file) => ctx.act('Read the page', async () => {
    const got = readPosting(await readFileText(file))
    area.select() // a page takes the place of what was there
    take(got)
  }) })
  return { el: h('div', { class: 'pf-field' }, h('span', { class: 'pf-field-label' }, 'The posting'), area, say, h('div', { class: 'rs-posting-or' }, pick, h('span', { class: 'rs-dim' }, 'Saved with Ctrl+S. Many pages fill in the rest, too.'))), value: () => area.value.trim() || null, focus: () => area.focus() }
}

/** `resume`: the one that goes with it. `by`: 'person' when somebody gave an address, and there is no posting. */
export function newApplication(ctx, { resume, by = 'posting' } = {}) {
  const { store } = ctx
  const label = (rec) => ({ id: rec.id, label: store.value(rec, 'name') })
  const resumes = () => store.list('resume').filter((rec) => store.value(rec, 'archived') !== true)
  const given = resume ? store.get(resume) : resumes().length === 1 ? resumes()[0] : null
  // what the page says goes into the fields that are still empty, as if it had been typed
  const box = postingBox(ctx, 'add-application-posting', (got) => {
    for (const field of ['company', 'role', 'link', 'place', 'pay']) {
      const input = box.el.closest('form').querySelector('[data-test="add-application-' + field + '"]')
      if (!got[field] || input.value.trim()) continue
      input.value = got[field]
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
  })
  const open = (now) => now.by !== 'person'
  const asked = (now) => now.by === 'person'
  openForm(ctx, {
    test: 'add-application', title: 'New application', submit: 'Add', size: 'wide',
    fields: [
      { id: 'by', label: 'What do you have?', kind: 'choice', value: by, options: [{ id: 'posting', label: 'A posting' }, { id: 'person', label: 'An address somebody gave me' }] },
      { id: 'posting', kind: 'own', el: box.el, when: open },
      { id: 'reach', label: 'Their email', kind: 'smart', required: 'Where does it go?', placeholder: 'dana@example.com', when: asked, read: (text) => (addressIn(text) ? { value: addressIn(text) } : { problem: 'That is not an email address yet.' }), show: (one) => (one.name ? one.name + ' <' + one.address + '>' : one.address) },
      { id: 'contact', label: 'Their name', placeholder: 'Dana Smith, recruiter', when: asked },
      { id: 'company', label: 'Company', required: 'Which company is it?', when: open },
      { id: 'where', label: 'Company, if you know it', when: asked },
      { id: 'role', label: 'Role' },
      { id: 'link', label: 'Address of the posting', placeholder: 'example.com/jobs/12', when: open },
      ...(resumes().length ? [{ id: 'resume', label: 'Resume', kind: 'pick', value: given ? label(given) : null, none: 'Decide later', options: () => resumes().map(label), placeholder: 'Decide later' }] : []),
      { id: 'place', label: 'Place', more: true, placeholder: 'Town, or Remote' },
      { id: 'pay', label: 'Pay', more: true },
      { id: 'source', label: 'Where you found it', more: true, placeholder: 'LinkedIn, a friend, \u2026' },
    ],
    told(now) {
      const company = asked(now) ? nameFor(now) : now.company
      const guessed = asked(now) && now.reach && !now.where ? 'It is called \u201c' + company + '\u201d until you know better. ' : ''
      const same = company ? store.list('application').filter((app) => store.value(app, 'company').toLowerCase() === company.toLowerCase()) : []
      return guessed + (same.length ? 'You have ' + count(same.length, 'application', 'applications') + ' there already: ' + same.map((app) => [store.value(app, 'role'), STATES[stateOf(store, app)].word.toLowerCase()].filter(Boolean).join(', ')).join('; ') : '')
    },
    run({ resume: chosen, by: way, reach, where, ...fields }) {
      const given = chosen ? chosen.id : null
      if (way === 'person') return 'application/' + addApplication(store, { company: nameFor({ reach, where, contact: fields.contact }), role: fields.role, place: fields.place, pay: fields.pay, source: fields.source, contact: fields.contact || reach.name, reach: reach.address, resume: given })
      const posting = box.value()
      return 'application/' + addApplication(store, { ...fields, contact: null, posting, postingDay: posting ? todayOf(ctx) : null, resume: given })
    },
  })
}

/** The posting of an application that is there. */
export function keepPosting(ctx, id) {
  const { store } = ctx
  const had = store.value(store.get(id), 'posting')
  let more = {}
  const box = postingBox(ctx, 'keep-posting-text', (got) => (more = got))
  openForm(ctx, {
    test: 'keep-posting', title: 'Keep the posting', submit: 'Keep it', size: 'wide',
    intro: had ? 'It takes the place of the one you have.' : 'Postings are taken down when the job is given away. Kept here, you can read before an interview what they asked for.',
    fields: [{ id: 'posting', kind: 'own', el: box.el }],
    run() {
      const posting = box.value()
      if (!posting) throw new Error('there is no posting in it yet.')
      const app = store.get(id)
      const rest = Object.fromEntries(['role', 'link', 'place', 'pay'].filter((field) => more[field] && !store.value(app, field)).map((field) => [field, more[field]]))
      store.tx('Keep the posting', (t) => t.update(id, { ...rest, posting, postingDay: todayOf(ctx) }))
    },
  })
}

/** `mail`: the email it went out with, to be kept as well. */
export function openApplied(ctx, id, mail = null) {
  const { store } = ctx
  const papers = papersNow(store, store.get(id), todayOf(ctx))
  const what = [mail && 'the email', papers.resume && 'the resume', papers.letter && 'the cover letter'].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' and $1')
  openForm(ctx, {
    test: 'applied', title: 'You applied', submit: 'Applied',
    intro: what ? 'A copy of ' + what + ' is kept as it is now, so you can see later what they have.' : 'There is no resume with this application, so no copy of one is kept.',
    fields: [
      { id: 'day', label: 'When', kind: 'smart', value: todayOf(ctx), required: 'Say on which day.', ...dayField(ctx) },
      { id: 'followUp', label: 'Remind you to ask how it stands', kind: 'choice', value: '7', options: [{ id: '7', label: 'After a week' }, { id: '14', label: 'After two weeks' }, { id: '0', label: 'No' }] },
    ],
    run: ({ day, followUp }) => void markApplied(store, id, { day, followUp: Number(followUp), mail }),
  })
}

/**
 * The email to the address somebody has: written here, sent from their own mailbox. The page opens the mail program with it, and says
 * what it cannot do, which is to attach the PDF.
 */
export function openMail(ctx, id) {
  const { store } = ctx
  const now = () => mailOf(store, store.get(id), todayOf(ctx))
  // what nobody wrote yet stands there as it would go out, and becomes the person's with the first letter they change
  const field = (name, part, label, more) => recordField(ctx, { id: () => id, field: name, label, test: 'mail-' + name, value: () => now()[part], save: (text) => store.tx('Change email', (t) => t.update(id, { [name]: text }), { coalesce: name + ':' + id }), ...more })
  const fields = [recordField(ctx, { id: () => id, field: 'reach', label: 'To', test: 'mail-reach', keep: true }), field('subject', 'subject', 'Subject'), field('mail', 'text', 'The email', { long: true })]
  const links = h('div', { class: 'pf-md rs-links', test: 'mail-links' })
  const hint = h('p', { class: 'rs-dim', test: 'mail-hint' })
  const paperless = h('p', { class: 'rs-dim', test: 'mail-paperless' }, 'There is no resume with this application yet. Choose one under \u201cThe job\u201d first.')
  const pdf = button('Save the PDF', { class: 'pf-btn', test: 'mail-pdf', icon: 'download', onclick: () => ctx.act('Save the PDF', () => {
    const { resume } = papersNow(store, store.get(id), todayOf(ctx))
    savePages(ctx, pagesOf(resume), 'resume', fileName(store))
  }) })
  const copy = button('Copy the email', { class: 'pf-btn', test: 'mail-copy', icon: 'copy', onclick: () => copyText(ctx, now().text + '\n', 'Email') })
  const step = (n, title, ...kids) => h('section', { class: 'rs-mail-step' }, h('h3', null, n + '. ' + title), kids)
  let drawn = ''
  const steps = { el: h('div', { class: 'pf-stack' }, step(1, 'Save your resume', pdf, paperless), step(2, 'Open the email, and attach the PDF', links, copy, hint)), paint() {
    const mail = now()
    const one = mailLinks(mail)
    pdf.hidden = !papersNow(store, store.get(id), todayOf(ctx)).resume
    paperless.hidden = !pdf.hidden
    const key = JSON.stringify(one)
    if (key === drawn) return
    drawn = key
    const good = !!addressIn(mail.to)
    fill(links, good ? renderMarkdown('[In your mail program](' + one.app + ') \u00b7 [In Gmail](' + one.gmail + ') \u00b7 [In Outlook.com](' + one.outlook + ')') : 'Write their address above first.')
    hint.textContent = (one.whole ? '' : 'The text is too long for a link: copy it, and paste it there. ') + 'A page cannot attach a file for you. The PDF is among your downloads.'
  } }
  openFields(ctx, id, {
    test: 'mail', title: 'Send it by email', size: 'wide', fields: [...fields, steps],
    actions: [{ label: 'I sent it\u2026', icon: 'check', test: 'mail-sent', run: () => openApplied(ctx, id, now()) }],
  })
}

export function newStep(ctx, id, kind = 'interview') {
  const { store } = ctx
  const today = todayOf(ctx)
  openForm(ctx, {
    test: 'add-step', title: 'What happened, or is to come?', submit: 'Add', intro: titleOfApplication(store, store.get(id)),
    fields: [
      { id: 'kind', label: 'What', kind: 'choice', value: kind, options: PLANNED.map((one) => ({ id: one, label: STEPS[one] })) },
      { id: 'day', label: 'When', kind: 'smart', value: today, required: 'Say on which day.', ...dayField(ctx, true) },
      { id: 'text', label: 'About it', kind: 'long', placeholder: '10:00 with Dana, by video' },
    ],
    told: ({ day }) => (day && day > today ? 'You are reminded on that day.' : ''),
    run: (values) => void addStep(store, id, values, today),
  })
}
export function openStep(ctx, id) {
  const { store } = ctx
  const kind = store.value(store.get(id), 'kind')
  openFields(ctx, id, {
    test: 'edit-step', title: stepWord(store, store.get(id)),
    fields: [
      ...(PLANNED.includes(kind) ? [choiceField(ctx, { id: () => id, field: 'kind', label: 'What', options: PLANNED.map((one) => [one, STEPS[one]]), test: 'edit-step-kind' })] : []),
      { field: 'day', label: 'When', keep: true, test: 'edit-step-day', ...dayField(ctx, true) },
      { field: 'text', label: 'About it', long: true, test: 'edit-step-text' },
    ],
    remove() {
      store.tx('Delete step', (t) => t.remove(id))
      ctx.sayUndo('Deleted', 'step')
    },
  })
}

/** The other applications that have a letter. */
export const lettersBeside = (store, id) => store.list('application').filter((app) => app.id !== id && hasLetter(store, app))
/** Begin the letter of an application like that of another one. */
export function chooseLetter(ctx, id) {
  const { store } = ctx
  const others = lettersBeside(store, id)
  openForm(ctx, {
    test: 'letter-like', title: 'Begin like another letter', submit: 'Take it over', intro: 'Where it names the other company or role, this one stands instead.',
    fields: [{ id: 'from', label: 'The letter to', kind: 'pick', required: 'Choose a letter.', options: () => others.map((app) => ({ id: app.id, label: titleOfApplication(store, app) })) }],
    run({ from }) {
      const changed = letterLike(store, id, from.id)
      ctx.sayUndo(changed ? 'Taken over, with this company in it. Read it once more' : 'Taken over', 'letter')
    },
  })
}
