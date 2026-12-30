// What a resume is made of, without a browser: dates, what stands on it, what never does, and its pages.
import { suite } from '../../lib/assert.mjs'
import { createClock } from '../../../src/core/clock.js'
import { emptyData } from '../../../src/core/format.js'
import { createStore } from '../../../src/core/store.js'
import { SCHEMA } from '../../../src/core/version.js'
import { readFileSync } from 'node:fs'
import { add, addPoints, addResume, addSkills, addWording, chooseWording, moveSection, pin, show, showAll } from '../../../src/parts/resume-actions.js'
import { isBackwards, newestFirst, readWhen, showWhen, stretchWords } from '../../../src/parts/resume-dates.js'
import { COLOURS, layOut, LOOKS } from '../../../src/parts/resume-layout.js'
import { contentOf, entriesOf, fileName, groupsOf, orderOf, reachOf, textOf, textOn, webOf, wordingsOf } from '../../../src/parts/resume-read.js'
import { ACCENTS, TEMPLATES } from '../../../src/parts/resume.js'
import { linkMentioned, linkSkill, makeOne, mentionedAt, monthsAt, namesOf, placesOf, showBelow, skillsAt, tickUsed, twinsOf, useSkills } from '../../../src/parts/skill-use.js'
import { pdfOf } from '../../../src/parts/pdf.js'
import { PERSON, SAMPLE } from '../sample.mjs'

const t = suite('resume')
const now = () => Date.UTC(2026, 11, 29)
let seed = 7
const fresh = () => createStore({ data: emptyData(SCHEMA), clock: createClock({ now, client: 'aaaa' }), now, rand: () => ((seed = (seed * 48271) % 2147483647) / 2147483647) })
/** The sample, as a store. */
function sample() {
  const store = fresh()
  store.tx('Sample', (tx) => {
    tx.update('ws', PERSON.fields)
    for (const one of SAMPLE) tx.create(one.type, one.fields, one.id ? { id: one.id } : undefined)
  })
  return store
}
const words = (sheet) => sheet.pages.map((page) => page.ops.filter((op) => op.text).map((op) => op.text).join(' ')).join(' ')
const set = (store, id, patch) => store.tx('Change', (tx) => tx.update(id, patch))

// ---- dates ----
for (const [text, value] of [['Mar 2021', '2021-03'], ['march 2021', '2021-03'], ['3/2021', '2021-03'], ['2021-03', '2021-03'], ['2021-3-14', '2021-03-14'], ['Mar 14, 2021', '2021-03-14'], ['14 March 2021', '2021-03-14'], ['March 3rd 2021', '2021-03-03'], ['3/14/2021', '2021-03-14'], ['14/3/2021', '2021-03-14'], ['4.3.2021', '2021-03-04'], ['29.2.2020', '2020-02-29'], ['2021', '2021'], ['Sept. 2019', '2019-09']]) t.eq(readWhen(text).value, value, 'reads "' + text + '"')
t.eq([readWhen('now', { now: true }).value, readWhen('Present', { now: true }).value, !!readWhen('now').problem], ['now', 'now', true], 'now is an end and no beginning')
t.eq(['13/2021', 'soon', '21', '1/21', '2021-13', 'Feb 30, 2021', '29.2.2021', '1850', 'Smarch 2021'].filter((text) => !readWhen(text).problem), [], 'what is no month is asked for again')
t.eq([showWhen('2021-03'), showWhen('2021-03', 'year'), stretchWords('2021-03', 'now'), stretchWords('2021-03', '2021-11', 'year'), stretchWords(null, '2019')], ['Mar 2021', '2021', 'Mar 2021 \u2013 Present', '2021', '2019'], 'dates as they are printed')
t.eq([isBackwards('2021-03', '2020'), isBackwards('2021-03', '2021'), isBackwards('2021', 'now'), isBackwards('2021-03', '2021-02')], [true, false, false, true], 'an end before the beginning')
t.eq([{ start: '2015', end: '2017' }, { start: null }, { start: '2021-03', end: 'now' }, { start: '2017-06', end: '2021-02' }].sort(newestFirst).map((one) => one.start), ['2021-03', '2017-06', '2015', null], 'the newest first, what has no date last')

t.eq([showWhen('2021-03-14'), showWhen('2021-03-14', 'day'), showWhen('2021-03-14', 'year'), showWhen('2021-03', 'day'), showWhen('2021-13-01')], ['Mar 2021', 'Mar 14, 2021', '2021', 'Mar 2021', '2021-13-01'], 'as exact as is asked for')
t.eq(['2021', '2021-03', '2021-03-14', '2021-12-01'].filter((value) => readWhen(showWhen(value, 'day')).value !== value), [], 'what is shown in a field reads back as the same')
t.eq([isBackwards('2021-03-14', '2021-03'), isBackwards('2021-03-14', '2021-03-13'), stretchWords('2021-03-02', '2021-03-30'), stretchWords('2021-03-02', '2021-03-30', 'day')], [false, true, 'Mar 2021', 'Mar 2, 2021 \u2013 Mar 30, 2021'], 'days beside months')
t.eq([{ start: '2020-01', end: '2021-03-14' }, { start: '2020-01', end: '2021-03-20' }, { start: '2020-01', end: '2021-04' }].sort(newestFirst).map((one) => one.end), ['2021-04', '2021-03-20', '2021-03-14'], 'and in order')

// ---- addresses ----
t.eq(webOf('https://www.example.com/'), { text: 'example.com', link: 'https://www.example.com/' }, 'an address without what nobody reads')
t.eq([webOf('javascript:alert(1)'), webOf('just words'), webOf('data:text/html,x')], [null, null, null], 'what is no address of the web is none')
t.eq([reachOf('linkedin', 'robin-s').text, reachOf('github', '@robin').link, reachOf('email', 'a@example.com').link, reachOf('phone', '+1 (555) 010-0142').link, reachOf('place', 'Portland').link], ['linkedin.com/in/robin-s', 'https://github.com/robin', 'mailto:a@example.com', 'tel:+15550100142', null], 'ways to reach somebody')

// ---- several wordings of a bullet point ----
{
  const store = sample()
  const said = (id) => contentOf(store, store.get(id)).sections.find((one) => one.id === 'job').entries[0].points[0]
  const usual = store.get('p_harbor1').text
  const one = addWording(store, 'p_harbor1', ' Rewrote the\nposition service ', 'r_back')
  t.eq([said('r_back'), store.get('p_harbor1').text === usual], ['Rewrote the position service', true], 'a wording stands on the resume it was made for')
  set(store, 'r_lead', { points: ['p_harbor1'] })
  t.eq(said('r_lead'), usual, 'and on no other')
  const two = addWording(store, 'p_harbor1', 'Made it fast')
  t.eq([said('r_back'), wordingsOf(store, 'p_harbor1').length], ['Rewrote the position service', 2], 'one that is only written down changes no resume')
  addWording(store, 'p_harbor2', 'Led six people', 'r_back')
  chooseWording(store, 'r_back', 'p_harbor1', two)
  t.eq([said('r_back'), store.value(store.get('r_back'), 'wordings').length, textOn(store, store.get('r_back'), store.get('p_harbor2'))], ['Made it fast', 2, 'Led six people'], 'another one takes its place, and those of other points stay')
  const like = addResume(store, { from: 'r_back', name: 'Like it' })
  t.eq(said(like), 'Made it fast', 'a resume made like another one says it alike')
  store.tx('Delete', (tx) => tx.remove(two))
  t.eq(said('r_back'), usual, 'when it is deleted, the usual one is back')
  chooseWording(store, 'r_back', 'p_harbor1', one)
  chooseWording(store, 'r_back', 'p_harbor1', null)
  t.eq([said('r_back'), store.value(store.get('r_back'), 'wordings').length], [usual, 1], 'or when it is chosen again')
  store.tx('Delete entry', (tx) => tx.remove('e_harbor'))
  t.eq(store.list('wording').length, 0, 'they go with their job')
  store.undo()
  t.eq(store.list('wording').length, 3, 'and come back with it')
}

// ---- what stands on a resume ----
{
  const store = sample()
  const content = () => contentOf(store, store.get('r_back'))
  t.eq(content().sections.map((one) => one.id), ['summary', 'job', 'project', 'education', 'skills'], 'only sections with something in them')
  t.eq(content().sections[1].entries[0].points.length, 3, 'three of four points')
  t.ok(!JSON.stringify(content()).includes('on-call handbook'), 'what is not ticked is not there')
  t.ok(!JSON.stringify(content()).match(/142,000|leap second|Bluelamp|Dana/), 'nor notes, details of one\u2019s own or whom it is for')
  // even when a list names one, by hand or because it became private later
  set(store, 'r_back', { details: ['d_h1', 'd_h2', 'd_h3'] })
  t.eq(content().sections[1].entries[0].details.map((one) => one.label), ['Team', 'Tools'], 'a detail that is only for the person never stands on it')
  set(store, 'd_h1', { own: true })
  t.eq(content().sections[1].entries[0].details.map((one) => one.label), ['Tools'], 'also when it becomes so later')
  t.ok(!/142,000|leap second|Dana/.test(textOf(content()) + textOf(content(), true) + words(layOut(content())) + pdfOf(layOut(content()), { title: '', author: '', at: '2026-12-29T00:00:00.000Z' })), 'and it is in no text, page or PDF')
  t.eq([fileName(store), fileName(store, 'Bluelamp Data'), fileName(store, 'Bluelamp Data', 'cover letter')], ['Robin Sample, resume', 'Robin Sample, resume, Bluelamp Data', 'Robin Sample, cover letter, Bluelamp Data'], 'the name of its file')
  set(store, 'r_back', { headline: 'Backend engineer', noPlaces: true, dates: 'year' })
  t.eq([content().headline, content().sections[1].entries[0].place, content().sections[1].entries[1].when], ['Backend engineer', '', '2017 \u2013 2021'], 'its own headline, no places, only years')
  set(store, 'e_mill', { end: '2021-02-26' })
  const mill = () => content().sections[1].entries[1].when
  const said = [mill()]
  set(store, 'r_back', { days: true })
  said.push(mill())
  set(store, 'r_back', { dates: 'month' })
  said.push(mill())
  set(store, 'r_back', { days: false })
  t.eq([...said, mill()], ['2017 \u2013 2021', '2017 \u2013 2021', 'Jun 2017 \u2013 Feb 26, 2021', 'Jun 2017 \u2013 Feb 2021'], 'a day stands on it only when that is ticked')
  t.eq(contentOf(store, store.get('r_lead')).headline, 'Software engineer', 'another resume keeps the usual headline')
  store.tx('Delete', (tx) => tx.remove('e_harbor'))
  t.eq(content().sections.find((one) => one.id === 'job').entries.length, 2, 'what is deleted is gone from it')
  store.tx('Delete', (tx) => tx.remove('s_back'))
  t.eq(content().sections[0].id, 'job', 'a deleted summary leaves no empty section')
}

// ---- ticking ----
{
  const store = sample()
  const lead = () => store.get('r_lead')
  show(store, 'r_lead', store.get('e_tide'), true)
  t.eq([lead().entries.includes('e_tide'), lead().points.includes('p_tide1'), lead().points.includes('p_tide2')], [true, true, true], 'a job that comes without a point brings its points')
  show(store, 'r_lead', store.get('p_tide1'), false)
  show(store, 'r_lead', store.get('e_tide'), false)
  show(store, 'r_lead', store.get('e_tide'), true)
  t.eq([lead().points.includes('p_tide1'), lead().points.includes('p_tide2')], [false, true], 'taken off and put back, it is as it was chosen')
  store.undo()
  t.ok(!lead().entries.includes('e_tide'), 'a tick is one step of undo')
  showAll(store, 'r_lead', store.list('skill'), false)
  t.eq(store.value(lead(), 'skills'), [], 'none of the skills')
  t.eq(store.get('r_back').skills.length, 7, 'another resume is as it was')
}

// ---- what is new ----
{
  const store = sample()
  const job = add(store, 'entry', { kind: 'job', title: 'Consultant' })
  const [point] = addPoints(store, job, 'Did it')
  const own = add(store, 'detail', { entry: job, label: 'Salary', value: '1', own: true })
  const at = (id, field, one) => store.get(id)[field].includes(one)
  t.eq([at('r_back', 'entries', job), at('r_back', 'points', point), at('r_back', 'details', own)], [true, true, false], 'a resume that grows takes what is new, but nothing private')
  t.eq([at('r_lead', 'entries', job), at('r_lead', 'points', point)], [false, false], 'the others stay as they were sent')
  t.eq(addPoints(store, job, '- One\n\u2022 Two\n\n3. Three\n2019 was a good year').map((id) => store.get(id).text), ['One', 'Two', 'Three', '2019 was a good year'], 'pasted lines are points, without their marks')
  t.eq(addSkills(store, 'Rust, go; Rust\nLua', 'Languages').map((id) => store.get(id).name), ['Rust', 'Lua'], 'skills at once, none twice')
  t.eq(groupsOf(store).map((one) => one.name + ' ' + one.skills.length), ['Languages 6', 'Tools 4', 'Spoken 1'], 'skills by their groups')
  const like = addResume(store, { from: 'r_lead', name: 'Like it' })
  t.eq([store.get(like).points, store.value(store.get(like), 'template')], [store.get('r_lead').points, 'classic'], 'a resume like another')
  const all = store.get(addResume(store, { name: 'All' }))
  t.eq([all.entries.length, all.points.length, store.value(all, 'details').length], [entriesOf(store).length, store.list('point').length, 0], 'a new one begins with everything but the details')
}

// ---- skills and where they were used ----
{
  const store = sample()
  const at = (id) => store.get(id)
  t.eq([namesOf(store, skillsAt(store, at('e_harbor'))), placesOf(store, 'b_go').map((one) => one.id)], [['Go', 'PostgreSQL', 'Kafka', 'Terraform'], ['e_harbor']], 'a job names its skills, and a skill its jobs')
  t.eq([monthsAt(store, [at('e_harbor')], '2026-12-29'), monthsAt(store, [at('e_harbor'), at('e_mill'), at('e_tide')], '2026-12-29'), monthsAt(store, [at('e_tern')], '2026-12-29')], [70, 144, 0], 'how long that was')
  set(store, 'e_tide', { start: '2018-01', end: '2019-01' })
  t.eq(monthsAt(store, [at('e_mill'), at('e_tide')], '2026-12-29'), 45, 'two jobs at once count once')
  // what is mentioned, and what only looks like it
  t.eq([mentionedAt(store, at('e_tern')).map((one) => one.id), mentionedAt(store, at('e_harbor'))], [['b_go'], []], 'a skill that is mentioned and not linked')
  const finds = (text, ...names) => {
    const own = fresh()
    const id = own.tx('x', (tx) => {
      names.forEach((name) => tx.create('skill', { name }))
      const entry = tx.create('entry', { kind: 'job', title: 'X' })
      tx.create('point', { entry, text })
      tx.create('detail', { entry, label: 'Salary', value: 'paid in Cobol', own: true })
      return entry
    })
    return mentionedAt(own, own.get(id)).map((one) => own.value(one, 'name'))
  }
  t.eq(finds('Using PHP, **MySQL** and REST API; ported to c++. We go far, with less rust.', 'LESS', 'Rust', 'php', 'MySQL', 'REST API', 'SQL', 'C++', 'C', 'Go', 'R', 'API', 'Cobol'), ['php', 'MySQL', 'REST API', 'C++', 'API'], 'names are words of their own, short ones as they are written, and nothing private is read')
  t.eq([finds('Node.js and Go.', 'Node', 'Node.js', 'Go'), finds('SQL', 'SQL'), finds('PHP5.6 and PHP8', 'PHP')], [['Node', 'Go'], ['SQL'], []], 'also at the end of a sentence')
  t.eq(linkMentioned(store), 1, 'all of it is linked at once')
  t.eq([skillsAt(store, at('e_tern')).length, linkMentioned(store)], [1, 0], 'and only once')
  store.undo()
  t.eq(skillsAt(store, at('e_tern')).length, 0, 'in one step of undo')
  t.eq([useSkills(store, 'e_tern', 'go, Rust; rust, '), namesOf(store, skillsAt(store, at('e_tern')))], [2, ['Go', 'Rust']], 'several at once: those that are there are linked, the others are made')
  t.ok(at('r_back').skills.includes(skillsAt(store, at('e_tern'))[1].id) && !at('r_lead').skills.includes(skillsAt(store, at('e_tern'))[1].id), 'a new one goes on the resumes that take what is new')
  // on a resume
  const harbor = () => contentOf(store, at('r_back')).sections.find((one) => one.id === 'job').entries[0].details
  t.eq(harbor().map((one) => one.label), ['Tools'], 'a resume says nothing of it')
  set(store, 'r_back', { jobSkills: true })
  t.eq(harbor()[1], { label: 'Skills', value: 'Go, PostgreSQL, Kafka, Terraform' }, 'until that is ticked')
  const section = () => (contentOf(store, at('r_back')).sections.find((one) => one.id === 'skills') || { groups: [] }).groups.flatMap((group) => group.items.map((one) => one.name))
  show(store, 'r_back', at('b_kafka'), false)
  t.eq([harbor()[1].value, section().includes('Kafka')], ['Go, PostgreSQL, Kafka, Terraform', false], 'the section and the jobs are chosen apart: what is not in the one can stand below the other')
  show(store, 'r_back', at('b_es'), true)
  t.eq([section().includes('Spanish'), JSON.stringify(contentOf(store, at('r_back')).sections.find((one) => one.id === 'job')).includes('Spanish')], [true, false], 'a skill that belongs to no job stands in the section')
  showBelow(store, 'r_back', 'e_harbor', 'b_tf', false)
  t.eq([harbor()[1].value, section().includes('Terraform')], ['Go, PostgreSQL, Kafka', true], 'a single one can be left out at a job')
  set(store, 'r_back', { noSkills: true })
  t.eq([section(), harbor()[1].value, at('r_back').skills.includes('b_go')], [[], 'Go, PostgreSQL, Kafka', true], 'the section can be left out as a whole, and its choice is kept')
  set(store, 'r_back', { noSkills: null, offSkills: 'x' })
  t.eq(harbor()[1].value, 'Go, PostgreSQL, Kafka, Terraform', 'what somebody wrote there by hand does no harm')
  tickUsed(store, 'r_back')
  t.eq(at('r_back').skills.map((id) => store.value(at(id), 'name')).sort(), ['Go', 'Kafka', 'PostgreSQL', 'Python', 'Rust', 'SQL', 'Terraform'], 'exactly those of the jobs on it')
  // a skill that is gone
  store.tx('Delete', (tx) => tx.remove('b_go'))
  linkSkill(store, 'e_harbor', 'b_docker', true)
  linkSkill(store, 'e_harbor', 'b_pg', false)
  t.eq([namesOf(store, skillsAt(store, at('e_harbor'))), harbor()[1].value], [['Kafka', 'Terraform', 'Docker'], 'Kafka, Terraform, Docker'], 'a skill that was deleted is in nobody\u2019s way')
}

// ---- a skill is one, whatever group it stands in ----
{
  const store = fresh()
  const make = (type, fields) => store.tx('x', (tx) => tx.create(type, fields))
  const back = ['PHP', 'GoLang', 'Rust', 'REST API', 'SOAP'].map((name) => make('skill', { name, group: 'Back-end' }))
  const prog = ['php', 'Rust', 'Go', 'LaTeX'].map((name) => make('skill', { name, group: 'Programming' }))
  store.tx('x', (tx) => tx.update(back[2], { level: 'daily' }))
  const job = make('entry', { kind: 'job', title: 'Engineer', start: '2020-01', end: 'now' })
  make('point', { entry: job, text: 'Used PHP, Go and Rust' })
  const resume = store.get(addResume(store, { name: 'All' }))
  const printed = () => contentOf(store, store.get(resume.id)).sections.find((one) => one.id === 'skills').groups.map((group) => group.name + ': ' + group.items.map((one) => one.name).join(', '))
  t.eq(printed(), ['Back-end: PHP, GoLang, Rust, REST API, SOAP', 'Programming: LaTeX'], 'a resume never prints one twice')
  t.eq([mentionedAt(store, store.get(job)).length, linkMentioned(store), namesOf(store, skillsAt(store, store.get(job))), mentionedAt(store, store.get(job)).length], [3, 3, ['PHP', 'GoLang', 'Rust'], 0], 'it is found and linked once')
  t.eq([placesOf(store, back[0]).length, placesOf(store, prog[0]).length], [1, 1], 'and used where one of them is')
  t.eq(addSkills(store, 'golang, PHP, Lua', 'New').map((id) => store.get(id).name), ['Lua'], 'nobody can write it down twice')
  t.eq(twinsOf(store).map(({ keep, others, name }) => [name, store.value(keep, 'group'), others.length]), [['PHP', 'Programming', 1], ['GoLang', 'Programming', 1], ['Rust', 'Programming', 1]], 'what was, is found, and stays where the group would be left bare')
  t.eq(makeOne(store), 3, 'one is made of each')
  t.eq([printed(), namesOf(store, skillsAt(store, store.get(job))).sort(), store.value(store.get(prog[1]), 'level'), twinsOf(store)], [['Back-end: REST API, SOAP', 'Programming: PHP, Rust, GoLang, LaTeX'], ['GoLang', 'PHP', 'Rust'], 'daily', []], 'with its jobs, its resumes and its level')
  store.undo()
  t.eq(store.list('skill').length, 10, 'in one step of undo')
}

// ---- what stands on top, and a company with several roles ----
{
  const store = sample()
  const jobs = () => contentOf(store, store.get('r_back')).sections.find((one) => one.id === 'job').entries
  t.eq(jobs().map((one) => one.title), ['Senior software engineer', 'Software engineer', 'Junior developer'], 'by date')
  pin(store, 'r_back', 'e_tide', true)
  t.eq([jobs()[0].title, contentOf(store, store.get('r_lead')).sections.find((one) => one.id === 'job').entries[0].title], ['Junior developer', 'Senior software engineer'], 'what is put on top stands there, on this resume')
  pin(store, 'r_back', 'e_tide', false)
  set(store, 'e_mill', { org: 'quayside tracking ', place: 'Remote', link: 'https://quayside.example.com' })
  t.eq(jobs()[1].org, 'quayside tracking', 'a company is named at each of its roles')
  set(store, 'r_back', { oneOrg: true })
  t.eq(jobs().map((one) => [one.org, one.place, !!one.web]), [['Quayside Tracking', 'Remote', true], ['', '', false], ['Puddle & Pine Software', 'Astoria, Oregon', false]], 'or once, when they follow each other')
  for (const template of TEMPLATES) t.ok(words(layOut({ ...contentOf(store, store.get('r_back')), template })).includes('Software engineer'), template + ': and that is drawn')
}

// ---- the order of the sections ----
{
  const store = sample()
  moveSection(store, 'r_back', 'skills', -1)
  t.eq(contentOf(store, store.get('r_back')).sections.map((one) => one.id), ['summary', 'job', 'project', 'skills', 'education'], 'a section goes before the one that is seen above it')
  set(store, 'r_back', { order: ['skills', 'nonsense', 'skills'] })
  t.eq([orderOf(store, store.get('r_back')).length, orderOf(store, store.get('r_back'))[0]], [10, 'skills'], 'an order somebody wrote by hand does no harm')
  for (const order of ['x', { a: 1 }, 5]) {
    set(store, 'r_back', { order })
    t.eq(orderOf(store, store.get('r_back'))[0], 'summary', 'nor does ' + JSON.stringify(order))
  }
}

// ---- pages ----
{
  const store = sample()
  const base = contentOf(store, store.get('r_back'))
  const long = { ...base, sections: base.sections.map((one) => (one.id === 'job' ? { ...one, entries: Array.from({ length: 5 }, () => one.entries).flat() } : one)) }
  for (const template of TEMPLATES) for (const paper of ['letter', 'a4']) {
    const sheet = layOut({ ...long, template, paper })
    const inside = sheet.pages.every((page) => page.ops.every((op) => op.rule || (op.x >= 0 && op.x + op.w <= sheet.width - 20 && op.y > 0 && op.y < sheet.height - 10)))
    t.ok(sheet.pages.length > 1 && inside, template + ' on ' + paper + ': everything stands on its pages')
    const text = words(sheet).replace(/\s+/g, ' ')
    t.eq(['Robin Sample', 'robin@example.com', 'Puddle', '110', 'Kafka', 'Northfir'].filter((one) => !text.includes(one)), [], template + ' on ' + paper + ': and all of it is there')
  }
  t.eq(TEMPLATES.filter((one) => !LOOKS[one]).concat(ACCENTS.filter((one) => !COLOURS[one])), [], 'every template has a name, every accent a colour')
  const css = readFileSync(new URL('../../../src/css/app.css', import.meta.url), 'utf8')
  t.eq(ACCENTS.filter((one) => !css.includes('[data-ink="' + one + '"] { background: ' + COLOURS[one])), [], 'the buttons have the colours of the paper')
  // a job more until it no longer fits one page as it is
  const job = base.sections.find((one) => one.id === 'job')
  const with_ = (n) => ({ ...base, template: 'classic', sections: base.sections.map((one) => (one.id === 'job' ? { ...one, entries: [...job.entries, ...Array.from({ length: n }, () => ({ ...job.entries[2], points: ['One line'] }))] } : one)) })
  let n = 0
  while (layOut(with_(n)).pages.length === 1) n++
  const fitted = layOut({ ...with_(n), fit: 'one' })
  t.eq([fitted.pages.length, fitted.smaller, fitted.over], [1, true, false], 'a little too much is made to fit one page')
  const sizes = fitted.pages[0].ops.filter((op) => op.text).map((op) => op.size)
  t.ok(Math.min(...sizes) >= 7.9, 'and stays large enough to read :: ' + Math.min(...sizes))
  const over = layOut({ ...long, fit: 'one' })
  t.eq([over.over, over.smaller], [true, false], 'far too much is said, not shrunk')
  t.eq([layOut({ ...base, name: 'Łukasz 山田' }).pages[0].foreign, layOut(base).pages[0].foreign], [true, false], 'letters a small PDF lacks are noticed')
  const bare = { ...base, name: '', headline: '', contacts: [], sections: [] }
  t.eq(TEMPLATES.map((template) => layOut({ ...bare, template }).pages.length), [1, 1, 1, 1, 1], 'an empty resume is an empty page and no error')
  t.eq(layOut({ ...base, contacts: [{ kind: 'website', text: 'x'.repeat(300), link: null }] }).pages.length, 1, 'nor is a word without an end')
}
t.done()
