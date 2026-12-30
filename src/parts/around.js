// What stands around the applications (docs/app/SPEC.md): answers to use again, what is asked in an interview, the people, the
// times, and what an offer holds.
import { bool, date, int, number, ref, set, str, text } from '../core/kinds.js'

export const AROUND = Object.freeze({
  name: 'around',
  types: {
    // `kind`: 'form' for what forms ask, 'story' for something to tell in an interview. `entry`: where a story happened
    answer: { prefix: 'q', parent: null, ordered: true, fields: { kind: str, title: { ...str, required: true }, text, entry: ref('entry') } },
    // a question of one application. `ask`: the person wants to ask it. `text`: what to say to it, or what they said
    question: { prefix: 'u', parent: 'application', ordered: true, fields: { application: ref('application', true), title: { ...str, required: true }, text, ask: bool, story: ref('answer') } },
    // `kind`: 'recruiter', 'reference' or 'other'
    person: { prefix: 'f', parent: null, ordered: true, fields: { name: { ...str, required: true }, kind: str, role: str, org: str, email: str, phone: str, link: str, note: text } },
  },
  adds: {
    application: {
      people: set('person'),
      // the offer. `payPer`: 'year', 'month' or 'hour'. `bonus` is money in a year, `daysOff` in a year, `hours` in a week
      offerPay: number, payPer: str, bonus: number, equity: str, daysOff: number, hours: number, offerStart: date, offerUntil: date, offerNote: text,
    },
    // `time`: '10:00' or '10:00-10:45', as the clock shows it there. `notes`: what was said
    step: { time: str, where: str, notes: text, travel: int },
  },
  contains: { application: [['question', 'application']] },
  words: {
    answer: { one: 'answer', many: 'answers', title: 'title' },
    question: { one: 'question', many: 'questions', title: 'title' },
    person: { one: 'person', many: 'people' },
  },
  fieldWords: {
    title: 'title', story: 'story it is answered with', ask: '\u201cyou ask them\u201d mark', people: 'people', role: 'role', email: 'email', phone: 'phone',
    offerPay: 'pay in the offer', payPer: 'what the pay is for', bonus: 'bonus', equity: 'equity', daysOff: 'days off', hours: 'hours a week', offerStart: 'day to begin', offerUntil: 'day to answer by', offerNote: 'notes about the offer',
    time: 'time', where: 'where it is', notes: 'what was said', travel: 'minutes to get there',
  },
})
