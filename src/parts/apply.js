// The applications a person makes with their resumes (docs/app/SPEC.md, "Applications").
import { bool, date, json, ref, str, text } from '../core/kinds.js'

export const APPLY = Object.freeze({
  name: 'apply',
  types: {
    // `state` and the `kind` of a step are words of apply-read.js. They are text and no fixed list: an older app keeps a word it
    // does not know, and would refuse the record if it were one of a list.
    // `posting`: what the job was said to be, as it stood on its page on `postingDay` (posting.js), with the marks of Markdown
    // `subject`, `mail`: the email it goes out with, when it is sent to an address
    // `sent`: what went out, as it was on that day: { day, resume, letter, mail }, each what a page is drawn from (resume-read.js)
    // `tried`: the same with { at }, from the moment the app begins to send the email until somebody knows what became of it
    application: {
      prefix: 'a', parent: null, ordered: true,
      fields: {
        company: { ...str, required: true }, role: str, link: str, place: str, pay: str, source: str, contact: str, reach: str, posting: text, postingDay: date, note: text,
        state: str, resume: ref('resume'), letterTo: text, letter: text, letterClose: str, subject: str, mail: text, tried: json, sent: json,
      },
    },
    // something that happened, or with `open` something that is still to come
    step: { prefix: 'h', parent: 'application', ordered: true, fields: { application: ref('application', true), day: date, kind: str, text, open: bool } },
  },
  contains: { application: [['step', 'application']] },
  words: {
    application: { one: 'application', many: 'applications', title: 'company' },
    step: { one: 'step', many: 'steps', title: 'text' },
  },
  fieldWords: {
    company: 'company', role: 'role', pay: 'pay', source: 'where it was found', contact: 'contact person', reach: 'how to reach them', posting: 'job posting', postingDay: 'day the posting was kept', state: 'state', resume: 'resume',
    letterTo: 'address of the letter', letter: 'cover letter', letterClose: 'end of the letter', subject: 'subject of the email', mail: 'email', tried: 'email that is being sent', sent: 'what was sent', application: 'application it belongs to', day: 'day', open: '\u201cstill to come\u201d mark',
  },
})
