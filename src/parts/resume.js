// A person's history, and the resumes made from it (docs/PARTS.md says what each of these means; docs/app/SPEC.md why it
// is like this).
//
// Everything is written down once: jobs, schools, projects and so on are all an `entry`, with its bullet points and its
// details below it. A `resume` holds no text of theirs. It says which of them stand on it, one by one, and how it looks.
import { bool, date, json, oneOf, ref, set, str, text } from '../core/kinds.js'

export const KINDS = Object.freeze(['job', 'education', 'project', 'certificate', 'award', 'publication', 'volunteer', 'other'])
export const TEMPLATES = Object.freeze(['classic', 'modern', 'compact', 'side', 'dates'])
export const ACCENTS = Object.freeze(['ink', 'navy', 'blue', 'teal', 'green', 'plum', 'red', 'brown'])

const name = { ...str, required: true }

export const RESUME = Object.freeze({
  name: 'resume',
  workspace: { fullName: str, headline: str },
  types: {
    contact: { prefix: 'k', parent: null, ordered: true, fields: { kind: oneOf(['email', 'phone', 'place', 'website', 'linkedin', 'github', 'other'], 'other'), value: name } },
    summary: { prefix: 's', parent: null, ordered: true, fields: { name: str, text } },
    // `skills`: those that were used there. `start` and `end` are '2021', '2021-03' or '2021-03-14'; `end` can be 'now'
    entry: { prefix: 'e', parent: null, ordered: true, fields: { kind: oneOf(KINDS, 'job'), title: name, org: str, place: str, start: str, end: str, link: str, about: text, note: text, skills: set('skill') } },
    point: { prefix: 'p', parent: 'entry', ordered: true, fields: { entry: ref('entry', true), text: { ...text, required: true } } },
    // `own`: only for the person. It can never stand on a resume
    detail: { prefix: 'd', parent: 'entry', ordered: true, fields: { entry: ref('entry', true), label: name, value: text, own: bool } },
    skill: { prefix: 'b', parent: null, ordered: true, fields: { name, group: str, level: str } },
    resume: {
      prefix: 'r', parent: null, ordered: true,
      fields: {
        // `role`, `company`, `link` and `sent` are from before there were applications (apply.js). They are read and no longer written
        name, role: str, company: str, link: str, sent: date, note: text, archived: bool,
        // `skills` are those of the section, whether they belong to a job or not; `noSkills` leaves the section out and keeps the choice.
        // `jobSkills`: below each entry stand the skills that were used there, whatever the section has. `offSkills` are the ones that do
        // not, as a list of "<entry> <skill>"
        // what stands on it. What is in none of these does not, also when it is written later, unless `grows`
        headline: str, summary: ref('summary'), contacts: set('contact'), entries: set('entry'), points: set('point'), details: set('detail'), skills: set('skill'), grows: bool, noSkills: bool, jobSkills: bool, offSkills: json,
        // how it looks. `order`: the sections, as a list of their ids. `days`: with `dates` by month, the day too where there is one.
        // It is a field of its own because an older app would refuse a new word in `dates`
        template: oneOf(TEMPLATES, 'classic'), accent: oneOf(ACCENTS, 'ink'), paper: oneOf(['letter', 'a4'], 'letter'), size: oneOf(['small', 'normal', 'large'], 'normal'), fit: oneOf(['any', 'one', 'two'], 'any'),
        dates: oneOf(['month', 'year'], 'month'), days: bool, noPlaces: bool, order: json,
        // `first`: entries that stand above the others of their kind. `oneOrg`: a company with several roles in a row is named once.
        // `fine`: what the check found and the person put aside (check.js)
        first: set('entry'), oneOrg: bool, fine: json,
      },
    },
  },
  contains: { entry: [['point', 'entry'], ['detail', 'entry']] },
  counted: ['entry'],
  words: {
    resume: { one: 'resume', many: 'resumes' },
    entry: { one: 'entry', many: 'entries', title: 'title' },
    point: { one: 'bullet point', many: 'bullet points', title: 'text' },
    detail: { one: 'detail', many: 'details', title: 'label' },
    skill: { one: 'skill', many: 'skills' },
    contact: { one: 'way to reach you', many: 'ways to reach you', title: 'value' },
    summary: { one: 'summary', many: 'summaries' },
  },
  fieldWords: {
    fullName: 'your name', headline: 'headline', kind: 'kind', value: 'text', text: 'text', title: 'title', org: 'company or school', place: 'place', start: 'start', end: 'end', link: 'link', about: 'description', note: 'note',
    entry: 'entry it belongs to', label: 'label', own: '\u201conly for me\u201d mark', group: 'group', level: 'level', role: 'role', company: 'company', sent: 'day it was sent', archived: 'archive mark',
    summary: 'summary', contacts: 'ways to reach you', entries: 'entries', points: 'bullet points', details: 'details', skills: 'skills', grows: '\u201cadd what is new\u201d setting', noSkills: '\u201cno section for skills\u201d setting', jobSkills: '\u201cskills below each job\u201d setting', offSkills: 'skills that are not shown below a job',
    template: 'template', accent: 'colour', paper: 'paper size', size: 'text size', fit: 'number of pages', dates: 'dates', days: '\u201cshow the day\u201d setting', noPlaces: 'places', order: 'order of the sections', first: 'what stands on top', oneOrg: '\u201cname a company once\u201d setting', fine: 'what was put aside',
  },
})
