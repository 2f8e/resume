// What Resume adds to the command-line tool (docs/PARTS.md).
import { addApplication } from '../parts/apply-actions.js'
import { dayApplied, hasLetter, letterContent, papersNow, resumeFor, sentOf, stateOf, STATES, titleOfApplication } from '../parts/apply-read.js'
import { addressIn, companyIn } from '../parts/apply-mail.js'
import { change, context, fail, oneLine, openWorkspace, usageError } from '../cli/files.js'
import { titleOf } from '../core/format.js'
import { add, addPoints } from '../parts/resume-actions.js'
import { isBackwards, readWhen } from '../parts/resume-dates.js'
import { layOut } from '../parts/resume-layout.js'
import { pdfOf } from '../parts/pdf.js'
import { contentOf, detailsOf, entriesOf, fileName, groupsOf, isOn, KIND, personOf, pointsOf, reachOf, skillWords, textOf, titleOfEntry, webOf, wordingsOf, whenOf } from '../parts/resume-read.js'
import { readPosting } from '../parts/posting.js'
import { namesOf, skillsAt, useSkills } from '../parts/skill-use.js'
import { KINDS } from '../parts/resume.js'

const same = (a, b) => oneLine(a || '').toLowerCase() === oneLine(b || '').toLowerCase()

/** The resume that is called `name`; without one the only one there is. */
function resumeCalled(store, name) {
  const all = store.list('resume')
  const found = name === undefined ? all.filter((rec) => store.value(rec, 'archived') !== true) : all.filter((rec) => rec.id === name || same(store.value(rec, 'name'), name))
  if (found.length === 1) return found[0]
  if (name === undefined) throw fail('E_NOT_FOUND', found.length ? 'there are several resumes: say which with --resume' : 'there is no resume yet')
  throw fail('E_NOT_FOUND', (found.length ? 'several resumes are called ' : 'no resume is called ') + JSON.stringify(oneLine(name)))
}
/** The entry with that id, or that title or company; the newest one when a company has several. */
function entryCalled(store, name) {
  const all = entriesOf(store)
  const found = all.find((rec) => rec.id === name) || all.find((rec) => same(titleOfEntry(store, rec), name)) || all.find((rec) => same(store.value(rec, 'org'), name)) || all.find((rec) => same(store.value(rec, 'title'), name))
  if (found) return found
  throw fail('E_NOT_FOUND', 'nothing is called ' + JSON.stringify(oneLine(name)) + ': give the company, the title, or both as "Engineer, Example Shop"')
}
/** The application with that id, or to that company; the last one made when there are several. */
function applicationCalled(store, name) {
  const all = store.list('application').slice().reverse()
  const found = all.find((rec) => rec.id === name) || all.find((rec) => same(titleOfApplication(store, rec), name)) || all.find((rec) => same(store.value(rec, 'company'), name))
  if (found) return found
  throw fail('E_NOT_FOUND', 'there is no application to ' + JSON.stringify(oneLine(name)))
}
const when = (text, option, now) => {
  if (text === undefined) return undefined
  const got = readWhen(text, { now })
  if (got.problem) throw usageError('--' + option + ' ' + JSON.stringify(oneLine(text)) + ' is no date, such as 2021-03 or 2021' + (now ? ', or now' : ''))
  return got.value
}

function cmdResumes({ file }, io) {
  const ctx = context(io)
  const { store } = openWorkspace(file, ctx)
  const lines = store.list('resume').map((rec) => {
    const to = store.list('application').filter((app) => store.value(app, 'resume') === rec.id).map((app) => store.value(app, 'company'))
    return [rec.id, oneLine(store.value(rec, 'name')), oneLine(to.join(', ')), store.value(rec, 'archived') === true ? 'archived' : ''].join('\t').trimEnd()
  })
  if (lines.length) ctx.out(lines.join('\n'))
  return { code: 0 }
}
function cmdShow({ file, resume }, io) {
  const ctx = context(io)
  const { store } = openWorkspace(file, ctx)
  ctx.out((resume === undefined ? outline(store) : textOf(contentOf(store, resumeCalled(store, resume)), true)).trimEnd())
  return { code: 0 }
}
function cmdJob({ file, title, at, from, to, place, kind = 'job' }, io) {
  const words = oneLine(title)
  if (words === '') throw usageError('job: it needs a title')
  if (!KINDS.includes(kind)) throw usageError('--kind is one of ' + KINDS.join(', '))
  const [start, end] = [when(from, 'from', false), when(to, 'to', true)]
  if (isBackwards(start, end)) throw usageError('job: it ends before it begins')
  const fields = Object.fromEntries(Object.entries({ org: at && oneLine(at), start, end, place: place && oneLine(place) }).filter(([, value]) => value))
  return change({ file }, io, (store) => {
    const id = add(store, 'entry', { kind, title: words, ...fields })
    return { lines: ['added "' + oneLine(titleOfEntry(store, store.get(id))) + '" (' + KIND[kind].section + ')'], ids: [id] }
  })
}
function cmdPoint({ file, entry, text }, io) {
  if (!text.trim()) throw usageError('point: it needs some words')
  return change({ file }, io, (store) => {
    const into = entryCalled(store, entry)
    const ids = addPoints(store, into.id, text)
    return { lines: ['added ' + (ids.length === 1 ? 'a bullet point' : ids.length + ' bullet points') + ' to "' + oneLine(titleOfEntry(store, into)) + '"'], ids }
  })
}
function cmdUsed({ file, entry, skills }, io) {
  if (!skills.trim()) throw usageError('used: name the skills, such as "Go, SQL"')
  return change({ file }, io, (store) => {
    const into = entryCalled(store, entry)
    const n = useSkills(store, into.id, skills)
    return { lines: ['linked ' + n + (n === 1 ? ' skill' : ' skills') + ' to "' + oneLine(titleOfEntry(store, into)) + '"'], ids: [] }
  })
}
function cmdDetail({ file, entry, label, value, own = false }, io) {
  const words = oneLine(label)
  if (words === '') throw usageError('detail: say what it is about, such as Team')
  return change({ file }, io, (store) => {
    const into = entryCalled(store, entry)
    const id = add(store, 'detail', { entry: into.id, label: words, value, ...(own ? { own: true } : {}) })
    return { lines: ['added "' + words + '" to "' + oneLine(titleOfEntry(store, into)) + '"' + (own ? ', only for yourself' : '')], ids: [id] }
  })
}
function cmdApplications({ file }, io) {
  const ctx = context(io)
  const { store } = openWorkspace(file, ctx)
  const lines = store.list('application').map((rec) => {
    const resume = resumeFor(store, rec)
    return [rec.id, oneLine(titleOfApplication(store, rec)), STATES[stateOf(store, rec)].word + (dayApplied(store, rec) ? ' ' + dayApplied(store, rec) : ''), resume ? oneLine(store.value(resume, 'name')) : ''].join('\t').trimEnd()
  })
  if (lines.length) ctx.out(lines.join('\n'))
  return { code: 0 }
}
function cmdApplication({ file, company, role, link, resume, posting, email }, io) {
  const to = email === undefined ? null : addressIn(email)
  if (email !== undefined && !to) throw usageError('--email ' + JSON.stringify(oneLine(email)) + ' is no email address')
  const got = posting === undefined ? {} : readPosting(posting === '-' ? context(io).stdin() : context(io).read(posting))
  if (posting !== undefined && !got.text) throw usageError('application: there are no words of a posting in ' + posting)
  const name = oneLine(company || got.company || (to ? companyIn(to.address) || to.name || to.address : ''))
  if (name === '') throw usageError('application: say which company it is' + (posting === undefined ? ', or the address it goes to with --email' : ', the posting does not'))
  return change({ file }, io, (store) => {
    const fields = { company: name, role: oneLine(role || got.role || ''), link: oneLine(link || got.link || ''), place: got.place, pay: got.pay, posting: got.text, postingDay: got.text ? new Date(context(io).now()).toISOString().slice(0, 10) : null, resume: resume === undefined ? null : resumeCalled(store, resume).id, ...(to ? { reach: to.address, contact: to.name } : {}) }
    const id = addApplication(store, fields)
    return { lines: ['added the application to "' + oneLine(titleOfApplication(store, store.get(id))) + '"' + (got.text ? ', with its posting' : '')], ids: [id] }
  })
}
/** What is to be written: a resume; or for an application the one that was sent, else the one that goes with it; or its letter. */
function paperOf(store, { resume, to, letter }, today) {
  if (to === undefined) {
    if (letter) throw usageError('--letter belongs to an application: say which with --for')
    return { content: contentOf(store, resumeCalled(store, resume)), name: fileName(store) }
  }
  const app = applicationCalled(store, to)
  const company = store.value(app, 'company')
  const what = letter ? 'letter' : 'resume'
  if (resume !== undefined && !letter) return { content: contentOf(store, resumeCalled(store, resume)), name: fileName(store, company) }
  const content = (sentOf(store, app) || {})[what] || (letter ? hasLetter(store, app) && letterContent(store, app, today) : papersNow(store, app, today).resume)
  if (!content) throw fail('E_NOT_FOUND', 'there is no ' + (letter ? 'cover letter' : 'resume') + ' for ' + JSON.stringify(oneLine(company)))
  return { content, name: fileName(store, company, letter ? 'cover letter' : 'resume') }
}
function cmdPdf({ file, resume, to: whom, letter = false, out, force = false }, io) {
  const ctx = context(io)
  const { store } = openWorkspace(file, ctx)
  const { content, name: called } = paperOf(store, { resume, to: whom, letter }, new Date(ctx.now()).toISOString().slice(0, 10))
  const sheet = layOut(content)
  if (sheet.pages.some((page) => page.foreign)) throw fail('E_UNSUPPORTED', 'this has letters that the fonts of a small PDF lack. Open it in a browser and use "Save as PDF": the page goes in as a picture there')
  const to = out === undefined ? oneLine(called).replace(/[\\/:*?"<>|]+/g, ' ') + '.pdf' : out
  if (!force && ctx.exists(to)) throw fail('E_EXISTS', to + ' is there already: --force replaces it')
  const { name } = personOf(store)
  ctx.write(to, pdfOf(sheet, { title: [name, letter ? 'cover letter' : 'resume'].filter(Boolean).join(', '), author: name, at: new Date(ctx.now()).toISOString() }))
  ctx.out('wrote ' + to + ': ' + sheet.pages.length + (sheet.pages.length === 1 ? ' page' : ' pages') + (sheet.over ? ', more than were asked for' : ''))
  return { code: 0 }
}

/** name → { usage, args, values, flags, multi, alias, run(parsed, io) }: src/cli/main.js says what each means. */
export const COMMANDS = {
  resumes: { usage: 'resumes <file>', args: 1, run: (a, io) => cmdResumes({ file: a._[0] }, io) },
  show: { usage: 'show <file> [--resume <name>]', args: 1, values: ['resume'], run: (a, io) => cmdShow({ file: a._[0], resume: a.resume }, io) },
  applications: { usage: 'applications <file>', args: 1, run: (a, io) => cmdApplications({ file: a._[0] }, io) },
  application: { usage: 'application <file> [company] [--role <role>] [--link <address>] [--resume <name>] [--posting <page>] [--email <address>]', args: [1, 2], values: ['role', 'link', 'resume', 'posting', 'email'], run: (a, io) => cmdApplication({ file: a._[0], company: a._[1], role: a.role, link: a.link, resume: a.resume, posting: a.posting, email: a.email }, io) },
  pdf: { usage: 'pdf <file> [--resume <name>] [--for <company>] [--letter] [--out <pdf>] [--force]', args: 1, values: ['resume', 'for', 'out'], flags: ['letter', 'force'], alias: { '-o': 'out' }, run: (a, io) => cmdPdf({ file: a._[0], resume: a.resume, to: a.for, letter: a.letter, out: a.out, force: a.force }, io) },
  job: { usage: 'job <file> <title> [--at <company>] [--from <month>] [--to <month>] [--place <place>] [--kind <kind>]', args: 2, values: ['at', 'from', 'to', 'place', 'kind'], run: (a, io) => cmdJob({ file: a._[0], title: a._[1], at: a.at, from: a.from, to: a.to, place: a.place, kind: a.kind }, io) },
  point: { usage: 'point <file> <job> <text>', args: 3, run: (a, io) => cmdPoint({ file: a._[0], entry: a._[1], text: a._[2] }, io) },
  used: { usage: 'used <file> <job> <skills>', args: 3, run: (a, io) => cmdUsed({ file: a._[0], entry: a._[1], skills: a._[2] }, io) },
  detail: { usage: 'detail <file> <job> <label> <text> [--own]', args: 4, flags: ['own'], run: (a, io) => cmdDetail({ file: a._[0], entry: a._[1], label: a._[2], value: a._[3], own: a.own }, io) },
}

/** Their part of the text of `help`. */
export const HELP = `Resumes
  resumes <file>
        the resumes, each with its id, its name and the companies it is for
  show <file> [--resume <name>]
        everything that could stand on a resume, or what stands on one. Neither names a company
        somebody applied to
  pdf <file> [--resume <name>] [--for <company>] [--letter] [--out <pdf>] [--force]
        write a resume as a PDF. --for takes what was sent to that company, or what is to be;
        --letter its cover letter
  applications <file>
        the applications, each with its id, how it stands and its resume
  application <file> [company] [--role <role>] [--link <address>] [--resume <name>] [--posting <page>]
              [--email <address>]
        a new application. --posting keeps the job posting: a page that was saved, a text, or - for
        what comes in, as from curl. What the page says of the company and the role is taken over.
        --email is for when an address is all there is
  job <file> <title> [--at <company>] [--from <month>] [--to <month>] [--place <place>] [--kind <kind>]
        a new job. A month is 2021-03, 2021 or 2021-03-14, and --to can
        be now. The kind is
        job, education, project, certificate, award, publication, volunteer or other
  point <file> <job> <text>
        a bullet point for a job, named by its company, its title or its id
  used <file> <job> <skills>
        the skills used at a job, "Go, SQL". Those that are not there yet are added
  detail <file> <job> <label> <text> [--own]
        a detail, such as Team; --own keeps it to yourself: it is on no resume

`

/** The operations `apply` takes, as examples with this app's own types, for `help`. */
export const EXAMPLE = '{"op":"create","type":"point","fields":{"entry":"<entry id>","text":"..."},"id":"<optional id>"}'

/** What `export --md` and `show` print: all of it but what is only for the person. Notes, "only for me" details and applications are not in it. */
export function outline(store) {
  const { name, headline } = personOf(store)
  const lines = ['# ' + oneLine(name || titleOf(store.data()))]
  if (headline) lines.push('', oneLine(headline))
  const ways = store.list('contact').map((rec) => oneLine(reachOf(store.value(rec, 'kind'), store.value(rec, 'value')).text))
  if (ways.length) lines.push('', ways.join(' | '))
  for (const rec of store.list('summary')) lines.push('', '## Summary' + (store.value(rec, 'name') ? ': ' + oneLine(store.value(rec, 'name')) : ''), '', oneLine(store.value(rec, 'text') || ''))
  for (const kind of KINDS) {
    const entries = entriesOf(store, kind)
    if (entries.length) lines.push('', '## ' + KIND[kind].section)
    for (const rec of entries) {
      const web = webOf(store.value(rec, 'link'))
      lines.push('', '### ' + oneLine(titleOfEntry(store, rec)))
      const facts = [whenOf(store, rec), store.value(rec, 'place'), web && web.text].filter(Boolean).map(oneLine)
      if (facts.length) lines.push(facts.join(' | '))
      if (store.value(rec, 'about')) lines.push(oneLine(store.value(rec, 'about')))
      for (const one of pointsOf(store, rec.id)) lines.push('- ' + oneLine(store.value(one, 'text')), ...wordingsOf(store, one.id).map((other) => '  - or: ' + oneLine(store.value(other, 'text'))))
      for (const one of detailsOf(store, rec.id)) lines.push('- ' + oneLine(store.value(one, 'label')) + ': ' + oneLine(store.value(one, 'value') || ''))
      if (skillsAt(store, rec).length) lines.push('- Skills: ' + namesOf(store, skillsAt(store, rec)).map(oneLine).join(', '))
    }
  }
  const groups = groupsOf(store)
  if (groups.length) lines.push('', '## Skills', '', ...groups.map((group) => '- ' + (group.name ? oneLine(group.name) + ': ' : '') + oneLine(skillWords(group.skills.map((rec) => ({ name: store.value(rec, 'name'), level: store.value(rec, 'level') }))))))
  const resumes = store.list('resume')
  if (resumes.length) lines.push('', '## Resumes', '', ...resumes.map((rec) => '- ' + oneLine(store.value(rec, 'name')) + ': ' + entriesOf(store).filter((one) => isOn(store, rec, one)).length + ' of ' + entriesOf(store).length + ' entries'))
  return lines.join('\n')
}
