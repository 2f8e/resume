// The people around the applications: who writes to somebody, who speaks for them; and a word to them after a talk or a silence.
import { applicationsOf, kindOfPerson, noteOf, PEOPLE, peopleOf, personLine, referencesText } from '../parts/around-read.js'
import { mailLinks } from '../parts/apply-mail.js'
import { stepsOf, titleOfApplication } from '../parts/apply-read.js'
import { webOf } from '../parts/resume-read.js'
import { button, fill, h, icon } from '../shell/dom.js'
import { sheetFrame } from '../shell/filesheets.js'
import { openFields, openForm } from '../shell/forms.js'
import { listPage } from '../shell/listpage.js'
import { renderMarkdown } from '../shell/markdown.js'
import { createPicker } from '../shell/picker.js'
import { initials } from '../shell/pieces.js'
import { createRows } from '../shell/rows.js'
import { askButton } from './ai-ask.js'
import { helpNote } from './ai-help.js'
import { choiceField, todayOf } from './common.js'
import { copyText } from './resume-out.js'

const FIELDS = [['role', 'What they do', 'Recruiter, head of the team'], ['org', 'Company', ''], ['email', 'Email', ''], ['phone', 'Phone', ''], ['link', 'Link', 'linkedin.com/in/\u2026']]

/** `application`: the one they belong to. */
export function newPerson(ctx, { application = null, name = null } = {}) {
  const { store } = ctx
  openForm(ctx, {
    test: 'add-person', title: 'New person', submit: 'Add',
    fields: [
      { id: 'name', label: 'Name', value: name, required: 'Who is it?' },
      { id: 'kind', label: 'Who is it to you?', kind: 'choice', value: application ? 'recruiter' : 'reference', options: Object.entries(PEOPLE).map(([id, label]) => ({ id, label })) },
      ...FIELDS.map(([id, label, placeholder]) => ({ id, label, placeholder, more: id === 'link', ...(id === 'org' && application ? { value: store.value(store.get(application), 'company') } : {}) })),
      { id: 'note', label: 'Notes', kind: 'long', more: true, placeholder: 'How you know them, what you talked about. Only for you.' },
    ],
    run(fields) {
      store.tx('Add person', (t) => {
        const id = t.create('person', Object.fromEntries(Object.entries(fields).filter(([, value]) => value)))
        if (application) t.update(application, { people: [...peopleOf(store, store.get(application)).map((one) => one.id), id] })
      })
    },
  })
}
export function openPerson(ctx, id) {
  const { store } = ctx
  const where = h('div', { class: 'pf-md rs-links', test: 'person-reach' })
  let drawn = ''
  openFields(ctx, id, {
    test: 'edit-person', title: 'Person',
    fields: [
      { field: 'name', label: 'Name', keep: true, test: 'person-name' },
      choiceField(ctx, { id: () => id, field: 'kind', label: 'Who it is to you', options: Object.entries(PEOPLE), test: 'person-kind' }),
      ...FIELDS.map(([field, label, placeholder]) => ({ field, label, placeholder, test: 'person-' + field })),
      { field: 'note', label: 'Notes', long: true, placeholder: 'How you know them, what you talked about. Only for you.', test: 'person-note' },
      { el: where, paint() {
        const value = (field) => store.value(store.get(id), field) || ''
        const web = webOf(value('link'))
        const mail = /^[^\s@<>()[\]]+@[^\s@<>()[\]]+$/.test(value('email')) ? '[Write to them](mailto:' + value('email') + ')' : ''
        const phone = value('phone').replace(/[^\d+]/g, '').length > 6 ? '[Call them](tel:' + value('phone').replace(/[^\d+]/g, '') + ')' : ''
        const said = [mail, phone, web ? '[' + web.text.replace(/[[\]\\]/g, '') + '](' + web.link.replace(/\(/g, '%28').replace(/\)/g, '%29') + ')' : ''].filter(Boolean).join(' \u00b7 ')
        if (said === drawn) return
        drawn = said
        fill(where, said && renderMarkdown(said))
      } },
    ],
    remove() {
      store.tx('Delete person', (t) => t.remove(id))
      ctx.sayUndo('Person deleted', 'person')
    },
  })
}

export function mountPeople(ctx) {
  const { store } = ctx
  return listPage(ctx, {
    test: 'people', title: 'People', search: 'Search people',
    lead: () => 'Recruiters, and those who speak for you. They never stand on a resume.',
    action: { label: 'New person', test: 'people-new', run: () => newPerson(ctx) },
    others: [{ label: 'Copy the references', icon: 'copy', test: 'people-references', always: true, when: () => referencesText(store) !== '', run: () => copyText(ctx, referencesText(store), 'References') }],
    read: () => ({ groups: Object.entries(PEOPLE).map(([kind, title]) => ({ id: kind, title, rows: store.list('person').filter((one) => kindOfPerson(store, one) === kind).map((one) => ({
      id: one.id, title: store.value(one, 'name'), line: [personLine(store, one), store.value(one, 'email'), store.value(one, 'phone')].filter(Boolean).join(' \u00b7 '), mark: { text: initials(store.value(one, 'name')), colour: 3 },
      facts: applicationsOf(store, one.id).slice(0, 2).map((app) => store.value(app, 'company')), open: () => openPerson(ctx, one.id),
    })) })) }),
    empty: () => ({ title: 'Who helps you find work?', text: 'Recruiters who write to you, and people who will say something good about you when somebody calls. With their email and phone, ready when a form asks for them.', actions: [{ label: 'New person', icon: 'plus', test: 'people-first', run: () => newPerson(ctx) }] }),
  })
}

/** The people of an application, on its page. → { el, paint() } */
export function peopleField(ctx, at) {
  const { store } = ctx
  const rows = createRows(store)
  const list = h('ul', { class: 'rs-chips', test: 'application-people' })
  const now = () => peopleOf(store, store.get(at.id)).map((one) => one.id)
  const chip = ({ id }) => {
    const words = h('span')
    const open = h('button', { type: 'button', class: 'rs-chip-btn', test: 'application-person', id, onclick: () => openPerson(ctx, id) }, words)
    const away = h('button', { type: 'button', class: 'rs-chip-btn', test: 'application-person-away', id, onclick: () => ctx.act('Take person off', () => store.tx('Take person off', (t) => t.update(at.id, { people: now().filter((one) => one !== id) }))) }, icon('x'))
    return { el: h('li', { class: 'rs-chip' }, open, away), paint(one) {
      words.textContent = store.value(one, 'name') + (personLine(store, one) ? ', ' + personLine(store, one) : '')
      away.setAttribute('aria-label', 'Take ' + store.value(one, 'name') + ' off this application')
      away.hidden = ctx.frozen()
    } }
  }
  const finder = createPicker(ctx, {
    test: 'application-person-find', label: 'Add a person', placeholder: 'Add a person',
    options: () => store.list('person').filter((one) => !now().includes(one.id)).map((one) => ({ id: one.id, label: store.value(one, 'name'), line: personLine(store, one) })),
    create: (text) => 'New: \u201c' + text + '\u201d',
    onPick: (value) => value && ctx.act('Add person', () => {
      finder.set(null)
      if (value.id) store.tx('Add person', (t) => t.update(at.id, { people: [...now(), value.id] }))
      else newPerson(ctx, { application: at.id, name: value.create })
    }),
  })
  return { el: h('div', { class: 'pf-field' }, h('span', { class: 'pf-field-label' }, 'People'), list, finder.el), paint() {
    const all = peopleOf(store, store.get(at.id))
    rows.arrange(list, all.map((one) => rows.of(one, chip)))
    list.hidden = all.length === 0
    finder.el.hidden = ctx.frozen()
    rows.sweep()
  } }
}

const NOTE = { followup: ['Ask how it stands', 'Asked how it stands'], thanks: ['Say thank you', 'Said thank you'] }
/** An email after a talk, or after a silence. It is written here and sent from their own mailbox. `kind`: 'followup' or 'thanks'. */
export function openNote(ctx, id, kind) {
  const { store } = ctx
  const mail = noteOf(store, store.get(id), kind)
  const line = (label, test, value) => {
    const input = h('input', { type: 'text', class: 'pf-input', test, autocomplete: 'off', oninput: () => paint() })
    input.value = value
    return { input, el: h('label', { class: 'pf-field' }, h('span', { class: 'pf-field-label' }, label), input) }
  }
  const [to, subject] = [line('To', 'note-to', mail.to), line('Subject', 'note-subject', mail.subject)]
  const text = h('textarea', { class: 'pf-input', test: 'note-text', rows: '11', oninput: () => paint() })
  text.value = mail.text
  const links = h('div', { class: 'pf-md rs-links', test: 'note-links' })
  let drawn = ''
  function paint() {
    const good = /^[^\s@<>]+@[^\s@<>]+$/.test(to.input.value.trim())
    const one = mailLinks({ to: good ? to.input.value.trim() : '', subject: subject.input.value, text: text.value })
    if (one.app + good === drawn) return
    drawn = one.app + good
    fill(links, renderMarkdown((good ? '' : 'Without an address you fill that in there. ') + '[In your mail program](' + one.app + ') \u00b7 [In Gmail](' + one.gmail + ') \u00b7 [In Outlook.com](' + one.outlook + ')' + (one.whole ? '' : '. The text is too long for a link: copy it, and paste it there.')))
  }
  ctx.layers.sheet((body, close) => {
    fill(sheetFrame(body, close, NOTE[kind][0]), h('p', { class: 'pf-fs-text pf-fs-dim' }, titleOfApplication(store, store.get(id))), h('div', { class: 'pf-stack' }, to.el, subject.el, h('label', { class: 'pf-field' }, h('span', { class: 'pf-field-label' }, 'The email'), text), links),
      h('div', { class: 'pf-form-foot rs-import-foot' }, button('I sent it', { class: 'pf-btn pf-primary', test: 'note-sent', icon: 'check', onclick: () => ctx.act('Keep it', () => {
        if (store.get(id)) sent()
        close()
      }) }), button('Copy the email', { class: 'pf-btn', test: 'note-copy', icon: 'copy', onclick: () => copyText(ctx, text.value + '\n', 'Email') }), askButton('Write it with a model\u2026', 'note-ai', () => helpNote(ctx, id, kind, (words) => {
        text.value = words
        paint()
      })), button('Close', { class: 'pf-btn pf-quiet', test: 'note-close', onclick: () => close() })))
    paint()
  }, { test: 'note', label: NOTE[kind][0], size: 'wide', focus: 'textarea' })
  /** It is kept what was written, and the reminder for it is done. */
  function sent() {
    const day = todayOf(ctx)
    const due = kind === 'followup' ? stepsOf(store, id).ahead.find((step) => store.value(step, 'kind') === 'followup' && (store.value(step, 'day') || '') <= day) : null
    store.tx('Keep the email', (t) => {
      if (due) t.update(due.id, { open: null })
      t.create('step', { application: id, kind: 'note', day, text: NOTE[kind][1], notes: text.value.trim() })
    })
    ctx.sayUndo('Kept in the history', 'step')
  }
}
