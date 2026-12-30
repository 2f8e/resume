// Applications without a browser: how they stand, what is due, the letter, and what is kept of what was sent.
import { suite } from '../../lib/assert.mjs'
import { createClock } from '../../../src/core/clock.js'
import { emptyData } from '../../../src/core/format.js'
import { createStore } from '../../../src/core/store.js'
import { SCHEMA } from '../../../src/core/version.js'
import { addApplication, addStep, applicationFrom, beginLetter, finishStep, letterLike, markApplied, saysForWhom, setState, markTried } from '../../../src/parts/apply-actions.js'
import { applicationsWith, dayApplied, letterContent, letterText, needOf, papersNow, sentOf, stateOf, stepsOf, triedOf } from '../../../src/parts/apply-read.js'
import { draftOf } from '../../../src/services/letters.js'
import { addressIn, companyIn, letterOf, mailLinks, mailOf } from '../../../src/parts/apply-mail.js'
import { pdfOf } from '../../../src/parts/pdf.js'
import { addResume } from '../../../src/parts/resume-actions.js'
import { layOut } from '../../../src/parts/resume-layout.js'
import { textOf } from '../../../src/parts/resume-read.js'
import { TEMPLATES } from '../../../src/parts/resume.js'
import { PERSON, SAMPLE } from '../sample.mjs'

const t = suite('apply')
const now = () => Date.UTC(2026, 11, 29)
const TODAY = '2026-12-29'
let seed = 7
function sample() {
  const store = createStore({ data: emptyData(SCHEMA), clock: createClock({ now, client: 'aaaa' }), now, rand: () => ((seed = (seed * 48271) % 2147483647) / 2147483647) })
  store.tx('Sample', (tx) => {
    tx.update('ws', PERSON.fields)
    for (const one of SAMPLE) tx.create(one.type, one.fields, { id: one.id })
  })
  return store
}
const set = (store, id, patch) => store.tx('Change', (tx) => tx.update(id, patch))
const words = (sheet) => sheet.pages.map((page) => page.ops.filter((op) => op.text).map((op) => op.text).join(' ')).join(' ').replace(/\s+/g, ' ')
const app = (store, id) => store.get(id)

// ---- how it stands, and what is due ----
{
  const store = sample()
  t.eq(['a_blue', 'a_kite', 'a_fern', 'a_olive'].map((id) => stateOf(store, app(store, id))), ['interview', 'applied', 'saved', 'rejected'], 'the states')
  set(store, 'a_fern', { state: 'ghosted' })
  t.eq(stateOf(store, app(store, 'a_fern')), 'saved', 'a word it does not know does no harm')
  set(store, 'a_fern', { state: null })
  const need = (id, day) => needOf(store, app(store, id), day)
  t.eq([need('a_blue', TODAY), need('a_blue', '2027-01-08').what, need('a_blue', '2027-01-20').step.id], [null, 'due', 'h_3'], 'what is planned is due on its day, and stays so')
  t.eq([need('a_kite', '2026-12-14'), need('a_kite', '2026-12-15'), need('a_kite', TODAY)], [null, { what: 'quiet', days: 14 }, { what: 'quiet', days: 28 }], 'two weeks without a word are said')
  t.eq([need('a_fern', TODAY), need('a_olive', '2027-06-01')], [null, null], 'what is not sent, or decided, needs nothing')
  finishStep(store, 'h_3', true)
  t.eq([need('a_blue', '2027-01-08'), stepsOf(store, 'a_blue').done.map((one) => one.id)], [null, ['h_3', 'h_2', 'h_1']], 'what is done is part of its history, the latest first')
  addStep(store, 'a_kite', { kind: 'interview', day: '2027-01-04', text: 'By video' }, TODAY)
  t.eq([stateOf(store, app(store, 'a_kite')), stepsOf(store, 'a_kite').ahead.length], ['interview', 1], 'an interview says how far it has come')
  store.undo()
  t.eq([stateOf(store, app(store, 'a_kite')), stepsOf(store, 'a_kite').ahead.length], ['applied', 0], 'as one step of undo')
  addStep(store, 'a_kite', { kind: 'call', day: '2026-12-28' }, TODAY)
  t.eq([need('a_kite', TODAY), stepsOf(store, 'a_kite').ahead.length], [null, 0], 'a call of yesterday is a word, and nothing to come')
  setState(store, 'a_kite', 'offer', TODAY)
  setState(store, 'a_kite', 'offer', TODAY)
  const told = () => stepsOf(store, 'a_kite').done.map((one) => store.value(one, 'kind'))
  t.eq(told(), ['offer', 'call', 'applied'], 'a state is told in the history, once')
  setState(store, 'a_kite', 'applied', TODAY)
  t.eq([stateOf(store, app(store, 'a_kite')), told(), needOf(store, app(store, 'a_kite'), '2027-01-12')], ['applied', ['call', 'applied'], { what: 'quiet', days: 15 }], 'a slip of the finger leaves nothing behind')
  setState(store, 'a_olive', 'interview', TODAY)
  t.eq(stepsOf(store, 'a_olive').done.map((one) => store.value(one, 'kind')), ['rejected'], 'but what was said on another day stays')
}

// ---- what was sent stays ----
{
  const store = sample()
  t.eq(sentOf(store, app(store, 'a_blue')), null, 'nothing is kept that nobody sent')
  markApplied(store, 'a_blue', { day: '2026-12-20', followUp: 7 })
  const live = papersNow(store, app(store, 'a_blue'), '2026-12-20')
  const lost = []
  for (const template of TEMPLATES) for (const which of ['resume', 'letter']) {
    const pages = (content) => JSON.stringify(layOut({ ...content, template }))
    if (pages(live[which]) !== pages(sentOf(store, app(store, 'a_blue'))[which])) lost.push(template + ' ' + which)
  }
  t.eq(lost, [], 'the copy gives the same pages as the papers, in every template')
  const before = JSON.stringify(sentOf(store, app(store, 'a_blue')))
  t.eq([stateOf(store, app(store, 'a_blue')), sentOf(store, app(store, 'a_blue')).day, dayApplied(store, app(store, 'a_blue')), stepsOf(store, 'a_blue').ahead.map((one) => [store.value(one, 'kind'), store.value(one, 'day')])], ['interview', '2026-12-20', '2026-12-04', [['followup', '2026-12-27'], ['interview', '2027-01-08']]], 'a state that is further on stays, and a reminder is planned')
  set(store, 'p_harbor1', { text: 'Something else' })
  set(store, 'r_back', { template: 'classic', entries: [] })
  set(store, 'a_blue', { letter: 'Another letter' })
  store.tx('Delete', (tx) => tx.remove('r_back'))
  t.eq(JSON.stringify(sentOf(store, app(store, 'a_blue'))), before, 'whatever is changed or deleted since, they have what they were sent')
  const sent = sentOf(store, app(store, 'a_blue'))
  t.ok(words(layOut(sent.resume)).includes('110 milliseconds') && words(layOut(sent.letter)).includes('December 20, 2026') && sent.resume.template === 'modern', 'and it can be drawn as it was')
  t.eq([papersNow(store, app(store, 'a_blue'), TODAY).resume, applicationsWith(store, 'r_back').length], [null, 4 - 2], 'the resume itself is gone')
  // by hand, or by a tool that got it wrong
  for (const bad of ['x', 5, [], {}, { resume: 7 }, { resume: { sections: 'x', contacts: [null, 3], template: 'nope' } }, { letter: {} }, { day: 'soon', resume: { sections: [{ kind: 'entries', entries: [{ points: [null, 4], details: 'x', web: { link: 'javascript:alert(1)' } }] }, { kind: 'skills', groups: [null, { items: [{}] }] }, {}] } }]) {
    set(store, 'a_kite', { sent: bad })
    const got = sentOf(store, app(store, 'a_kite'))
    if (got && got.resume) pdfOf(layOut(got.resume), { title: '', author: '', at: '2026-12-29T00:00:00.000Z' })
    t.ok(!got || !JSON.stringify(got).includes('javascript'), 'a copy that is none does no harm: ' + JSON.stringify(bad).slice(0, 40))
  }
}

// ---- a copy as 2026.12.2 wrote it: whatever changes later, it has to be read ----
{
  const store = sample()
  const OLD = {
    day: '2026-12-20',
    resume: { name: 'Kim Example', headline: 'Baker', contacts: [{ kind: 'email', text: 'kim@example.com', link: 'mailto:kim@example.com' }, { kind: 'place', text: 'Salem', link: null }], sections: [
      { id: 'summary', title: 'Summary', kind: 'text', text: 'Bakes at night.' },
      { id: 'job', title: 'Experience', kind: 'entries', entries: [{ title: 'Baker', org: 'Corner Bread', place: 'Salem', when: 'Mar 2019 \u2013 Present', web: { text: 'bread.example', link: 'https://bread.example' }, about: 'A bakery.', points: ['Baked **400** loaves'], details: [{ label: 'Team', value: '3 people' }] }] },
      { id: 'skills', title: 'Skills', kind: 'skills', groups: [{ name: 'Oven', items: [{ name: 'Rye', level: 'daily' }] }] }], template: 'side', accent: 'teal', paper: 'a4', size: 'small', fit: 'two' },
    letter: { name: 'Kim Example', headline: 'Baker', contacts: [], sections: [], template: 'side', accent: 'teal', paper: 'a4', size: 'normal', fit: 'one', letter: { day: '20 December 2026', to: 'Dana', text: 'Dear Dana,\n\nI bake.', close: 'Yours,' } },
  }
  set(store, 'a_kite', { sent: OLD })
  t.eq(sentOf(store, app(store, 'a_kite')), OLD, 'nothing of it is lost')
  const resume = words(layOut(sentOf(store, app(store, 'a_kite')).resume))
  const letter = words(layOut(sentOf(store, app(store, 'a_kite')).letter))
  t.eq([['Kim Example', 'kim@example.com', 'Bakes at night.', 'Corner Bread', 'bread.example', '400', 'Team', 'Rye (daily)', 'Oven', 'Mar 2019'].filter((one) => !resume.includes(one)), ['20 December 2026', 'Dana', 'I bake.', 'Yours,'].filter((one) => !letter.includes(one))], [[], []], 'and all of it is drawn')
}

// ---- by email ----
{
  t.eq(['dana@acme.example', ' Dana Smith <dana@acme.example> ', '"Smith, Dana" <dana@acme.example>', 'mailto:dana@acme.example', 'dana', 'dana@acme', 'a@b.example, c@d.example', ''].map((one) => { const got = addressIn(one); return got && got.name + '|' + got.address }), ['|dana@acme.example', 'Dana Smith|dana@acme.example', 'Smith, Dana|dana@acme.example', '|dana@acme.example', null, null, null, null], 'an address, also as a mail program copies it')
  t.eq(['a@corner-bread.com', 'a@acme.co.uk', 'a@mail.acme.com', 'a@gmail.com', 'a@icloud.com', 'a@acme.io'].map(companyIn), ['Corner Bread', 'Acme', 'Acme', '', '', 'Acme'], 'and the company behind it, where it says one')
  const store = sample()
  const id = addApplication(store, { company: 'Acme', reach: 'dana@acme.example', contact: 'Dana Smith, recruiter', role: 'Engineer', resume: 'r_back' })
  const mail = () => mailOf(store, store.get(id), TODAY)
  t.eq(mail(), { to: 'dana@acme.example', subject: 'Engineer: Robin Sample', text: 'Hi Dana,\n\nMy resume is attached for the Engineer position.\n\nBest regards,\nRobin Sample\n(555) 010-0142' }, 'a short email to begin with')
  set(store, id, { letter: 'Dear Dana,\n\nI bake.' })
  t.eq(mail().text, 'Dear Dana,\n\nI bake.\n\nSincerely,\nRobin Sample', 'or the letter, where there is one')
  set(store, id, { mail: 'My own & "words"\n(100%)', subject: 'Hello?' })
  const links = mailLinks(mail())
  const open = (url) => Object.fromEntries(new URL(url).searchParams)
  t.eq([links.whole, links.app.startsWith('mailto:dana@acme.example?'), open(links.app), open(links.gmail).body, open(links.outlook).subject, /[\s"()<>]/.test(links.app + links.gmail + links.outlook)], [true, true, { subject: 'Hello?', body: 'My own & "words"\r\n(100%)' }, 'My own & "words"\n(100%)', 'Hello?', false], 'every link opens it as it was written')
  const long = mailLinks({ ...mail(), text: 'word '.repeat(900) })
  t.eq([long.whole, 'body' in open(long.app), long.app.length < 2048], [false, false, true], 'a text that is too long for a link is left out of it, and that is said')
  const file = { name: 'x.pdf', type: 'application/pdf', base64: 'JVBERg==' }
  set(store, id, { resume: store.list('resume')[0].id, contact: 'Dana Smith, recruiter' })
  const letter = letterOf(store, store.get(id), TODAY, [file])
  t.eq([letter.fromName, letter.replyTo, letter.toName, letter.to, letter.subject, letter.files, letter.cc], ['Robin Sample', 'robin@example.com', 'Dana Smith', 'dana@acme.example', 'Hello?', [file], []], 'the same email with the resume in it: answers go to the address that stands on the resume')
  const draft = draftOf(letter)
  t.ok(draft.startsWith('X-Unsent: 1\r\n') && draft.includes('To: "Dana Smith" <dana@acme.example>') && draft.includes('filename="x.pdf"') && draft.includes('\r\nJVBERg==\r\n'), 'as a file for a mail program')

  // the app sends it: what is tried is written down, and what became of it settles that
  const { resume: paper } = papersNow(store, store.get(id), TODAY)
  t.eq(triedOf(store, store.get(id)), null, 'nothing is being sent')
  markTried(store, id, { at: 5, day: TODAY, mail: mail(), resume: paper, letter: null })
  store.undo()
  const tried = triedOf(store, store.get(id))
  t.eq([tried.at, tried.mail.to, tried.resume.name], [5, 'dana@acme.example', 'Robin Sample'], 'a try is no step of undo, and says what left')
  store.tx('Later', (tx) => tx.update('ws', { name: 'Robin Other' }))
  markApplied(store, id, { day: tried.day, followUp: 7, mail: tried.mail, papers: tried, final: true })
  store.undo()
  t.eq([stateOf(store, store.get(id)), triedOf(store, store.get(id)), sentOf(store, store.get(id)).resume.name, store.children(id, 'step').length], ['applied', null, 'Robin Sample', 2], 'what was sent is kept as it was when it left, and Undo does not unsend it')
  markTried(store, id, { at: 6, mail: 5 })
  t.eq(triedOf(store, store.get(id)), null, 'a try somebody changed by hand does no harm')
  markTried(store, id, null)
  store.tx('Back', (tx) => tx.update('ws', { name: 'Robin Sample' }))
  markApplied(store, id, { day: TODAY, mail: mail() })
  set(store, id, { mail: 'Something else', reach: 'x@y.example' })
  t.eq(sentOf(store, store.get(id)).mail, { to: 'dana@acme.example', subject: 'Hello?', text: 'My own & "words"\n(100%)' }, 'the email is kept with what was sent')
  set(store, id, { sent: { day: TODAY, mail: { to: 'a@b.example', text: 5 } } })
  t.eq(sentOf(store, store.get(id)).mail, { to: 'a@b.example', subject: '', text: '' }, 'and a copy somebody changed by hand does no harm')
  t.ok(!/dana@|Something else/.test(JSON.stringify(papersNow(store, store.get(id), TODAY))), 'nothing of it is on a resume or a letter')
}

// ---- the letter ----
{
  const store = sample()
  const letter = () => letterContent(store, app(store, 'a_blue'), TODAY)
  const pages = Object.fromEntries(TEMPLATES.map((template) => {
    set(store, 'r_back', { template })
    return [template, layOut(letter())]
  }))
  for (const template of TEMPLATES) {
    const text = words(pages[template])
    t.eq([pages[template].pages.length, ['Robin Sample', 'December 29, 2026', 'Imani Fields', 'Bluelamp Data', 'without a minute of downtime', 'Sincerely,', 'robin@example.com'].filter((one) => !text.includes(one))], [1, []], template + ': a letter on one page, with all that belongs on it')
    t.ok(text.lastIndexOf('Robin Sample') > text.indexOf('Sincerely'), template + ': and the name below it')
  }
  const all = JSON.stringify(letter()) + letterText(letter()) + words(layOut(letter())) + pdfOf(layOut(letter()), { title: '', author: '', at: '2026-12-29T00:00:00.000Z' })
  t.ok(!/moved a database before|150,000|A friend|imani@|jobs\.example\.com|four thousand\*\*|head of the team|142,000|leap second/.test(all), 'nothing else of the application, or of the person, is in it')
  const resume = JSON.stringify(papersNow(store, app(store, 'a_blue'), TODAY).resume)
  t.ok(!/Bluelamp|Imani|Olive|Kite/.test(resume + textOf(papersNow(store, app(store, 'a_blue'), TODAY).resume)), 'and no resume names a company it goes to')
  t.ok(letterText(letter()).startsWith('Dear Imani Fields,\n\nYour posting') && letterText(letter()).endsWith('Sincerely,\nRobin Sample\n'), 'as text it has no head')
  set(store, 'r_back', { paper: 'a4' })
  t.ok(words(layOut(letter())).includes('29 December 2026'), 'on A4 the day stands first')
  set(store, 'a_blue', { resume: null, letter: 'word '.repeat(2500) })
  t.eq([layOut(letter()).over, letter().contacts.length], [true, 5], 'a letter that is too long says so, and one without a resume has every way to reach them')
  set(store, 'a_blue', { letter: 'Dear you,\n\nBluelamp Data needs a Backend engineer. I would be glad to be the Backend engineer of Bluelamp Data.' })
  t.eq([letterLike(store, 'a_kite', 'a_blue'), store.get('a_kite').letter], [true, 'Dear you,\n\nKite & Anchor Insurance of the Northern Coast needs a Engineering lead. I would be glad to be the Engineering lead of Kite & Anchor Insurance of the Northern Coast.'], 'a letter for somebody else names them')
  beginLetter(store, 'a_fern')
  t.eq(store.get('a_fern').letter, 'Dear Hiring Manager,\n\n', 'a new one begins with whom it is to')
}

// ---- together with resumes, and as it was before ----
{
  const store = sample()
  const id = addApplication(store, { company: 'North Pier', role: '', resume: null })
  const resume = addResume(store, { name: 'For North Pier', from: 'r_back', application: id })
  t.eq([store.get(id).resume, applicationsWith(store, resume).length], [resume, 1], 'a resume that is made for an application goes with it')
  store.undo()
  t.eq([store.get(id).resume || null, store.get(resume)], [null, null], 'in one step')
  t.eq(saysForWhom(store, store.get('r_back')), false, 'a new resume says nothing of whom it is for')
  set(store, 'r_back', { company: 'Old Mill', role: 'Miller', link: 'mill.example.com', sent: '2026-11-02' })
  t.eq(saysForWhom(store, store.get('r_back')), true, 'one of an earlier version may')
  const old = applicationFrom(store, 'r_back')
  t.eq([store.value(store.get(old), 'company'), store.value(store.get(old), 'role'), store.value(store.get(old), 'link'), stateOf(store, store.get(old)), dayApplied(store, store.get(old)), store.get(old).resume, sentOf(store, store.get(old))], ['Old Mill', 'Miller', 'mill.example.com', 'applied', '2026-11-02', 'r_back', null], 'which becomes an application, without a copy nobody kept')
  t.eq(saysForWhom(store, store.get('r_back')), false, 'and the resume says it no more')
  store.undo()
  t.eq([store.get(old), store.get('r_back').company], [null, 'Old Mill'], 'in one step, too')
}
t.done()
