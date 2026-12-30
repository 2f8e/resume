// What stands around the applications (src/parts/around*.js): times, calendar files, offers, how it goes, words to people.
import { suite } from '../../lib/assert.mjs'
import { createClock } from '../../../src/core/clock.js'
import { emptyData } from '../../../src/core/format.js'
import { createStore } from '../../../src/core/store.js'
import { SCHEMA } from '../../../src/core/version.js'
import { addApplication, addStep, markApplied, setState } from '../../../src/parts/apply-actions.js'
import { needOf } from '../../../src/parts/apply-read.js'
import { readNumber } from '../../../src/pages/offers.js'
import { applicationsOf, calendarOf, datesAhead, goesOf, logTable, noteOf, offersOf, offerSums, peopleOf, readTime, referencesText, timeOf, timeWords, wentOf } from '../../../src/parts/around-read.js'

const t = suite('around')
const now = () => Date.UTC(2026, 11, 29)
let seed = 7
const fresh = () => createStore({ data: emptyData(SCHEMA), clock: createClock({ now, client: 'aaaa' }), now, rand: () => ((seed = (seed * 48271) % 2147483647) / 2147483647) })
const TODAY = '2026-12-29'
const set = (store, id, patch) => store.tx('Change', (tx) => tx.update(id, patch))

// ---- times ----
t.eq(['10:00', '9.30', '2pm', '2:30 PM', '12am', '12pm', '10-11:30', '10:00 \u2013 10:45', '2-3pm', '11-1pm', '11am to 1pm', '14:00-15', '9'].map((text) => readTime(text).value), ['10:00', '09:30', '14:00', '14:30', '00:00', '12:00', '10:00-11:30', '10:00-10:45', '14:00-15:00', '11:00-13:00', '11:00-13:00', '14:00-15:00', '09:00'], 'a time as people type it')
t.eq(['25:00', 'noon', '10:75', '13pm', '10-', '1-2-3', ''].filter((text) => !readTime(text).problem), [], 'what is none is asked for again')
t.eq([timeWords('09:05-13:00', true), timeWords('14:30'), timeWords('00:00', true), timeWords('soon'), timeOf('99:00')], ['9:05 am \u2013 1 pm', '14:30', '12 am', '', null], 'and as they read it')
t.eq(['10:00-10:45', '14:00', '23:30-00:30'].filter((value) => [true, false].some((half) => readTime(timeWords(value, half)).value !== value)), [], 'what is shown reads back as the same')

// ---- a calendar file ----
{
  const store = fresh()
  const app = addApplication(store, { company: 'Acme; Sons, Co', role: 'Baker', contact: 'Dana Smith', link: 'https://acme.example/1' })
  addStep(store, app, { kind: 'interview', day: '2027-01-08', time: '10:00-10:45', where: 'Main Street 5, 2nd floor', text: 'Bring the\nportfolio' }, TODAY)
  addStep(store, app, { kind: 'followup', day: '2027-01-20' }, TODAY)
  addStep(store, app, { kind: 'call', day: '2027-01-05', time: '23:30' }, TODAY)
  const ahead = datesAhead(store)
  t.eq(ahead.map((step) => store.value(step, 'day')), ['2027-01-05', '2027-01-08', '2027-01-20'], 'the next one first')
  const text = calendarOf(store, ahead, '2026-12-29T10:11:12.345Z')
  const lines = text.replace(/\r\n /g, '').split('\r\n')
  t.eq([lines[0], lines.at(-2), lines.filter((line) => line === 'BEGIN:VEVENT').length, text.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75), /[^\r]\n/.test(text)], ['BEGIN:VCALENDAR', 'END:VCALENDAR', 3, true, false], 'it is a calendar file')
  t.ok(['DTSTART:20270108T100000', 'DTEND:20270108T104500', 'SUMMARY:Interview: Acme\\; Sons\\, Co\\, Baker', 'LOCATION:Main Street 5\\, 2nd floor', 'DESCRIPTION:Bring the\\nportfolio\\nWith Dana Smith\\nhttps://acme.example/1', 'DTSTAMP:20261229T101112Z', 'TRIGGER:-PT60M'].every((line) => lines.includes(line)), 'an interview has its time, its place and what is to be known', text)
  t.ok(lines.includes('DTSTART;VALUE=DATE:20270120') && lines.includes('DTEND;VALUE=DATE:20270121'), 'what has no time takes the day')
  t.ok(lines.includes('DTSTART:20270105T233000') && lines.includes('DTEND:20270106T003000'), 'one before midnight ends on the next day')
  t.eq(lines.filter((line) => line.startsWith('UID:')).length, new Set(lines.filter((line) => line.startsWith('UID:'))).size, 'each has a name of its own, and the same in every file')
  setState(store, app, 'rejected', TODAY)
  t.eq(datesAhead(store), [], 'one that is closed has no dates any more')
}

// ---- offers ----
t.eq(['150,000', '150.000', '150k', '$42.50', '42,50', '1.234.567,50', '7', '1 200', '2.5k'].map((text) => readNumber(text).value), [150000, 150000, 150000, 42.5, 42.5, 1234567.5, 7, 1200, 2500], 'money as people write it, in several countries')
t.eq(['a lot', '', '1-2'].filter((text) => !readNumber(text).problem), [], 'and what is none')
{
  const store = fresh()
  const [a, b] = ['Acme', 'Bolt'].map((company) => addApplication(store, { company, state: 'offer' }))
  t.eq(offerSums(store, store.get(a)), { year: null, together: null, hour: null }, 'without a pay there is nothing to add up')
  set(store, a, { offerPay: 104000, bonus: 4000, daysOff: 20, hours: 40 })
  t.eq(offerSums(store, store.get(a)), { year: 104000, together: 108000, hour: 108000 / (2080 - 160) }, 'what it comes to, and for an hour that is worked')
  set(store, b, { offerPay: 50, payPer: 'hour', hours: 30 })
  t.eq([offerSums(store, store.get(b)).year, offerSums(store, store.get(b)).hour], [78000, 50], 'pay by the hour is pay a year, too')
  set(store, b, { payPer: 'soon' })
  t.eq(offerSums(store, store.get(b)).year, 50, 'a word it does not know counts as a year')
  t.eq(offersOf(store).length, 2, 'both can be compared')
  t.eq([needOf(store, store.get(a), TODAY), (set(store, a, { offerUntil: '2027-01-01' }), needOf(store, store.get(a), TODAY).what), (set(store, a, { offerUntil: '2027-01-20' }), needOf(store, store.get(a), TODAY))], [null, 'answer', null], 'they wait for an answer: it says so three days before')
  setState(store, a, 'withdrawn', TODAY)
  t.eq(offersOf(store).map((app) => app.id), [b], 'one that was declined is no offer any more')
}

// ---- how it goes ----
{
  const store = fresh()
  const resume = store.tx('Resume', (tx) => tx.create('resume', { name: 'Backend' }))
  const make = (company, source, more = {}) => addApplication(store, { company, source, resume, ...more })
  const [a, b, c, d] = [make('A', 'LinkedIn'), make('B', 'linkedin'), make('C', null), make('D', 'Sam')]
  for (const id of [a, b, c]) markApplied(store, id, { day: '2026-12-01' })
  addStep(store, a, { kind: 'interview', day: '2026-12-11' }, TODAY)
  addStep(store, b, { kind: 'note', day: '2026-12-05', text: 'Asked how it stands' }, TODAY)
  setState(store, c, 'rejected', '2026-12-05')
  t.eq([wentOf(store, store.get(a)), wentOf(store, store.get(b)).answered, wentOf(store, store.get(d))], [{ sent: '2026-12-01', interview: true, offer: false, answered: true, days: 10 }, false, null], 'a note of one\u2019s own is no answer, and what was not sent does not count')
  const goes = goesOf(store)
  t.eq([goes.all.sent, goes.all.answered, goes.all.interview, goes.all.days], [3, 2, 1, 7], 'all together')
  t.eq(goes.sources.map((one) => [one.name, one.sent, one.answered]), [['LinkedIn', 2, 1], ['', 1, 1]], 'by where they were found, whatever the letters')
  t.eq(goes.resumes.map((one) => [one.name, one.sent]), [['Backend', 3]], 'by resume')
  set(store, d, { company: '=1+1', role: 'He said "yes", twice', note: 'SECRET' })
  const table = logTable(store)
  t.ok(table.startsWith('Company,Role,State,') && table.includes('A,,interview,2026-12-01,yes,10,') && table.includes("'=1+1,\"He said \"\"yes\"\", twice\",saved") && !table.includes('SECRET'), 'as a table, in which nothing runs', table)
}

// ---- people and a word to them ----
{
  const store = fresh()
  store.tx('Me', (tx) => tx.update('ws', { fullName: 'Kim Example' }))
  const [dana, sam] = [store.tx('P', (tx) => tx.create('person', { name: 'Dana Smith', kind: 'recruiter', email: 'dana@acme.example' })), store.tx('P', (tx) => tx.create('person', { name: 'Sam Lee', kind: 'reference', role: 'Head baker', org: 'Old Mill', phone: '555-0100' }))]
  const app = addApplication(store, { company: 'Acme', role: 'Baker', people: [dana] })
  t.eq([peopleOf(store, store.get(app)).length, applicationsOf(store, dana).length], [1, 1], 'each knows the other')
  t.eq(noteOf(store, store.get(app), 'followup'), { to: 'dana@acme.example', subject: 'My application: Baker', text: 'Hi Dana,\n\nI applied for the Baker position at Acme and would like to ask how it stands. I am still very interested.\n\nIf you need anything else from me, please tell me.\n\nBest regards,\nKim Example' }, 'a word after a silence')
  t.ok(noteOf(store, store.get(app), 'thanks').text.startsWith('Hi Dana,\n\nThank you for your time today.'), 'and after a talk')
  t.eq(referencesText(store), 'References for Kim Example\n\nSam Lee\nHead baker, Old Mill\n555-0100\n', 'who speaks for somebody, to hand over')
  store.tx('Delete', (tx) => tx.remove(dana))
  t.eq([peopleOf(store, store.get(app)), noteOf(store, store.get(app), 'thanks').to], [[], ''], 'somebody who was deleted does no harm')
}
t.done()
