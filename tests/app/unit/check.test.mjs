// What the check finds, and what it leaves alone; and a posting beside a resume. Without any model.
import { suite } from '../../lib/assert.mjs'
import { createClock } from '../../../src/core/clock.js'
import { emptyData } from '../../../src/core/format.js'
import { createStore } from '../../../src/core/store.js'
import { SCHEMA } from '../../../src/core/version.js'
import { checkOf, fixAll, pastOf, setAside, spelled } from '../../../src/parts/check.js'
import { matchOf } from '../../../src/parts/match.js'
import { addResume, addWording } from '../../../src/parts/resume-actions.js'
import { sameSkill } from '../../../src/parts/skill-names.js'
import { useSkills } from '../../../src/parts/skill-use.js'
import { SAMPLE } from '../sample.mjs'

const t = suite('check')
const now = () => Date.UTC(2026, 11, 29)
let seed = 7
const fresh = () => createStore({ data: emptyData(SCHEMA), clock: createClock({ now, client: 'aaaa' }), now, rand: () => ((seed = (seed * 48271) % 2147483647) / 2147483647) })
/** A resume of jobs: [org, start, end, [points]] → [what is found, as kinds or in full, store, resume] */
function of(jobs, opts = {}, contact = true) {
  const store = fresh()
  store.tx('x', (tx) => {
    if (contact) tx.create('contact', { kind: 'email', value: 'a@example.com' })
    for (const [org, start, end, points] of jobs) {
      const entry = tx.create('entry', { kind: 'job', title: 'Engineer', org, start, end })
      points.forEach((text) => tx.create('point', { entry, text }))
    }
  })
  const id = addResume(store, { name: 'All' })
  return { store, id, found: () => checkOf(store, store.get(id), { today: '2026-12-29', ...opts }) }
}
const kinds = (all) => all.found().map((one) => one.kind)

t.eq(['Developing', 'develop', 'Leading', 'Build', 'Managing', 'Planning', 'Carrying', 'Porting', 'Running', 'Overseeing', 'Fixing', 'Notify', 'Setting'].map(pastOf), ['Developed', 'developed', 'Led', 'Built', 'Managed', 'Planned', null, 'Ported', 'Ran', 'Oversaw', 'Fixed', 'Notified', 'Set'], 'verbs in the past')
t.eq(['Led', 'Developed', 'Cut', 'Engineering', 'Using', 'Database'].map(pastOf), [null, null, null, null, null, null], 'and what needs none')
t.eq(spelled('Coldfusion and Quickbooks, jquery on Github; see github.com/x, me@gitlab.example and Laravel.'), 'ColdFusion and QuickBooks, jQuery on GitHub; see github.com/x, me@gitlab.example and Laravel.', 'names as their makers write them, but no address')

t.eq(kinds(of([['A', '2020-01', '2022-01', ['Developed 3 things', 'Led the team']]])), [], 'a good one has nothing')
t.eq(kinds(of([['A', '2020-01', '2022-01', ['Developing 3 things', 'Lead the team']], ['B', '2022-02', 'now', ['Developing 4 more']]])), ['tense', 'tense'], 'the past, but only for what is over')
t.eq(kinds(of([['A', '2020-01', '2022-01', ['Using PHP, MySQL, Redis and AWS', 'Worked with 2 vendors', 'Responsible for 5 servers']]])), ['weak'], 'a weak beginning; a list of tools is fine where nothing else says what was used')
const PLAIN = ['Wrote the manual', 'Drew the plans', 'Taught the others']
t.eq([kinds(of([['A', '2020-01', '2022-01', PLAIN]])), kinds(of([['A', '2020-01', '2022-01', PLAIN], ['B', '2022-02', 'now', ['Writes it anew', 'Draws the rest', 'Teaches everybody']]])), kinds(of([['A', '2020-01', '2022-01', PLAIN], ['B', '2022-02', 'now', ['Writes it anew', 'Draws the rest', 'Teaches 3 people']]]))], [[], ['number'], []], 'numbers are spoken of once, when there is none on the whole resume, and no job is blamed for it')
t.eq(kinds(of([['A', '2020-01', '2022-01', ['Ported the 2 ColdFusion applications to Laravel', 'Took the public ColdFusion application to Laravel']]])), ['twice'], 'the same said twice')
t.eq([kinds(of([['A', '2017-01', '2019-01', ['Did 1']], ['B', '2020-01', 'now', ['Does 2']]])), kinds(of([['A', '2017-01', '2019-10', ['Did 1']], ['B', '2020-01', 'now', ['Does 2']]])), kinds(of([['A', '2010-01', 'now', ['Does 1']], ['B', '2015-01', '2016-01', ['Did 2']], ['C', '2019-01', '2020-01', ['Did 3']]]))], [['gap'], [], []], 'a gap, but not a short one, and none where another job went on')
t.eq(kinds(of([['A', '2020', '2022', ['Did 1']], ['B', '2024', 'now', ['Does 2']]])), [], 'years alone are too rough for that')
t.eq([kinds(of([['A', '2020-01', '2022-01', ['Did 1']]], { pages: 3 })), kinds(of([['A', '2020-01', '2022-01', ['Did 1']]], {}, false)), kinds(of([['A', null, null, ['Did 1']]]))], [['long'], ['contact'], ['undated']], 'too long, nobody to write to, no dates')
t.eq(kinds(of([['A', '2020-01', '2022-01', ['Built 1 boat', 'Built 2 cars', 'Built 3 sheds', 'Built 4 roads', 'Built 5 walls']]])), ['same'], 'every one begins alike')
{
  const all = of([['A', '2020-01', '2022-01', ['Developing the Coldfusion shop for 3 clients.', 'Managing 5 people.', 'Wrote it down']]])
  t.eq(kinds(all), ['tense', 'spelling', 'tense', 'stops'], 'several things about one bullet point')
  t.eq(fixAll(all.store, all.found()), 3, 'what is clear is put right at once')
  // what a resume says in its own wording is looked at, and put right, there
  {
    const point = all.store.list('point')[0]
    const resume = all.store.list('resume')[0]
    const usual = point.text
    const own = addWording(all.store, point.id, 'Wrote it with Javascript', resume.id)
    const one = all.found().filter((each) => each.kind === 'spelling')
    t.eq([one.length, one[0].from], [1, own], 'the wording on the resume is what is checked')
    fixAll(all.store, one)
    t.eq([all.store.get(own).text, all.store.get(point.id).text], ['Wrote it with JavaScript', usual], 'and the usual one stays as it was')
    all.store.undo()
    all.store.undo()
  }
  t.eq([all.store.list('point').map((one) => one.text), kinds(all)], [['Developed the ColdFusion shop for 3 clients.', 'Managed 5 people.', 'Wrote it down.'], []], 'each with all that was found about it')
  all.store.undo()
  t.eq(kinds(all).length, 4, 'in one step of undo')
  setAside(all.store, all.id, all.found()[0].key)
  t.eq(kinds(all), ['spelling', 'tense', 'stops'], 'and what is fine is not said again')
  all.store.tx('x', (tx) => tx.update(all.id, { fine: { by: 'hand' } }))
  t.eq(kinds(all).length, 4, 'whatever else stands there does no harm')
}

// ---- a list of tools, and the skills below a job ----
{
  const all = of([['A', '2020-01', '2022-01', ['Built 3 shops', 'Using PHP, MySQL, EC2, Redis and more']]])
  const [job] = all.store.list('entry')
  useSkills(all.store, job.id, 'PHP, MySQL, Redis')
  all.store.tx('x', (tx) => tx.update(all.id, { skills: all.store.list('skill').map((one) => one.id) }))
  t.eq(kinds(all), [], 'linked skills that the resume does not show change nothing')
  all.store.tx('x', (tx) => tx.update(all.id, { jobSkills: true }))
  t.eq(all.found().map((one) => [one.kind, one.off, one.say]), [['tools', true, 'The skills below this job say PHP, MySQL, Redis as well. Only here: EC2.']], 'once it shows them the list says it twice, and what would be lost is named')
  all.store.tx('x', (tx) => tx.update(all.id, { skills: [] }))
  t.eq(kinds(all), ['tools'], 'whatever the section of the skills has')
  all.store.tx('x', (tx) => tx.update(all.id, { offSkills: all.store.list('skill').map((one) => job.id + ' ' + one.id) }))
  t.eq(kinds(all), [], 'but what is left out at this job is not said twice')
}

// ---- a posting beside a resume ----
{
  const store = fresh()
  store.tx('Sample', (tx) => SAMPLE.forEach((one) => tx.create(one.type, one.fields, { id: one.id })))
  const names = (text, leave) => {
    const { shown, off, other } = matchOf(store, store.get('r_back'), text, leave)
    return [shown.map((one) => store.value(one, 'name')), off.map((one) => store.value(one.skill, 'name')), other]
  }
  t.eq(names('We use **Golang**, Postgres and TypeScript. You know [Kubernetes](https://k8s.example/Docker) and gRPC. We go far. Our Fund pays. AI, HRA.'), [['Go', 'PostgreSQL'], ['TypeScript'], ['gRPC', 'Kubernetes']], 'what is shown, what is not, and what they name besides')
  t.eq(names('Bluelamp DataLake with FooBar and PowerPoint, APIs', ['DataLake'])[2], ['FooBar', 'PowerPoint'], 'names with a capital inside are found, that of the company is not one')
  store.tx('Below', (tx) => tx.update('r_back', { skills: [], jobSkills: true }))
  t.eq(names('We use Kafka and TypeScript').slice(0, 2), [['Kafka'], ['TypeScript']], 'a skill that only stands below a job is shown as well')
  store.undo()
  t.eq(names(''), [[], [], []], 'nothing is nothing')
  store.tx('Twice', (tx) => tx.create('skill', { name: 'go', group: 'Hobby' }))
  t.eq(names('Go')[0].length + names('Go')[1].length, 1, 'a skill in two groups is one')
  t.eq([sameSkill('GoLang', 'Go'), sameSkill('K8s', 'Kubernetes'), sameSkill('Java', 'JavaScript')], [true, true, false], 'one thing under several names')
}
t.done()
