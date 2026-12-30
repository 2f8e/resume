// The screen of Resume (docs/PARTS.md, docs/app/SPEC.md): its places, what "New" makes and what "Search" finds.
import { AI_SERVICES } from '../parts/ai.js'
import { stateOf, STATES } from '../parts/apply-read.js'
import { KIND, reachOf, whenOf } from '../parts/resume-read.js'
import { mailServices } from '../services/mail.js'
import { mountDiagnostics } from '../shell/diagnostics.js'
import { initials } from '../shell/pieces.js'
import { FIRST_TABS, HISTORY_TAB, LAST_TABS, workspaceTab } from '../shell/settingspages.js'
import { mountEntry } from './entry.js'
import { mountAnswers, newAnswer, openAnswer } from './answers.js'
import { mountApplication } from './application.js'
import { mountApplications, waiting } from './applications.js'
import { newApplication } from './apply-make.js'
import { openImport } from './import.js'
import { mountMailOnce } from './mail-once.js'
import { mountMe } from './me.js'
import { newContact, newEntry, newResume, newSkill, newSummary, openContact, openSkill, openSummary } from './make.js'
import { mountPeople, newPerson, openPerson } from './people.js'
import { mountResume } from './resume.js'
import { forWhom, mountResumes } from './resumes.js'
import { mountSkills } from './skills.js'
import { openWordings } from './wordings.js'
import { mountWorks } from './works.js'
import { mountWork } from './work.js'

const of = (ctx, rec, field) => (rec ? ctx.store.value(rec, field) || '' : '') // what a record belongs to can be gone
const parentOf = (ctx, rec) => ctx.store.get(ctx.store.value(rec, 'entry') || '-')
// a bullet point can be gone while its wording is not: another copy of the file deleted one, and this one knew the other
const wordedIn = (ctx, rec) => {
  const point = ctx.store.get(ctx.store.value(rec, 'point') || '-')
  return point ? parentOf(ctx, point) : null
}
const inEntry = { line: (ctx, rec) => of(ctx, parentOf(ctx, rec), 'title'), path: (ctx, rec) => 'entry/' + ctx.store.value(rec, 'entry') }

export const SCREEN = {
  pages: [
    { id: 'resumes', label: 'Resumes', icon: 'file', words: 'cv curriculum vitae pdf print templates', mount: mountResumes },
    { id: 'applications', label: 'Applications', icon: 'mail', words: 'companies jobs cover letters postings interviews follow-ups tracking', views: [
      { id: 'all', label: 'All of them', icon: 'mail', words: 'companies', mount: mountApplications, count: waiting },
      { id: 'answers', label: 'Answers', icon: 'comment', words: 'forms questions stories star', mount: mountAnswers },
      { id: 'people', label: 'People', icon: 'users', words: 'recruiters references contacts network', mount: mountPeople },
      { id: 'works', label: 'What works', icon: 'chart', words: 'statistics replies sources log csv', mount: mountWorks },
    ] },
    { id: 'history', label: 'Experience', icon: 'folder', words: 'history career', views: [
      { id: 'job', label: 'Jobs', icon: 'folder', words: 'work positions employment', mount: mountWork('job') },
      { id: 'education', label: 'Education', icon: 'star', words: 'school university degree', mount: mountWork('education') },
      { id: 'project', label: 'Projects', icon: 'board', words: 'portfolio', mount: mountWork('project') },
      { id: 'skills', label: 'Skills', icon: 'bolt', words: 'languages tools', mount: mountSkills },
      { id: 'certificate', label: 'Certificates', icon: 'check', words: 'licences courses', mount: mountWork('certificate') },
      { id: 'award', label: 'Awards', icon: 'flag', words: 'prizes honours scholarships', mount: mountWork('award') },
      { id: 'publication', label: 'Publications', icon: 'text', words: 'articles papers books talks', mount: mountWork('publication') },
      { id: 'volunteer', label: 'Volunteering', icon: 'users', words: 'charity community', mount: mountWork('volunteer') },
      { id: 'other', label: 'Other', icon: 'tag', words: 'memberships interests hobbies', mount: mountWork('other') },
    ] },
    { id: 'me', label: 'About you', icon: 'user', words: 'name contact email phone address summary headline', mount: mountMe },
  ],
  moved: { 'history/more': 'history/certificate', skills: 'history/skills' }, // as it was until 2026.12.1
  records: { application: { page: 'applications', mount: mountApplication }, resume: { page: 'resumes', mount: mountResume }, entry: { page: 'history', mount: mountEntry } },
  make: [
    { id: 'application', label: 'Application', icon: 'mail', run: (ctx, about) => newApplication(ctx, about && about.type === 'resume' ? { resume: about.id } : {}) },
    { id: 'job', label: 'Job', icon: 'folder', run: (ctx) => newEntry(ctx) },
    { id: 'resume', label: 'Resume', icon: 'file', run: (ctx) => newResume(ctx) },
    { id: 'skill', label: 'Skills', icon: 'bolt', run: (ctx) => newSkill(ctx) },
    { id: 'project', label: 'Project', icon: 'board', run: (ctx) => newEntry(ctx, 'project') },
    { id: 'education', label: 'Education', icon: 'star', run: (ctx) => newEntry(ctx, 'education') },
    { id: 'summary', label: 'Summary', icon: 'text', run: (ctx) => newSummary(ctx) },
    { id: 'answer', label: 'Answer', icon: 'comment', run: (ctx) => newAnswer(ctx) },
    { id: 'person', label: 'Person', icon: 'users', run: (ctx) => newPerson(ctx) },
    { id: 'import', label: 'From an old resume', icon: 'upload', run: (ctx) => openImport(ctx) },
    { id: 'contact', label: 'A way to reach you', icon: 'mail', run: (ctx) => newContact(ctx) },
  ],
  find: {
    resume: { icon: 'file', fields: ['name', 'note'], line: (ctx, rec) => forWhom(ctx.store, rec) },
    application: { icon: 'mail', fields: ['company', 'role', 'contact', 'reach', 'note', 'posting', 'letter', 'mail'], mark: (ctx, rec) => ({ text: initials(of(ctx, rec, 'company')), colour: 2 }), line: (ctx, rec) => [of(ctx, rec, 'role'), STATES[stateOf(ctx.store, rec)].word].filter(Boolean).join(' \u00b7 ') },
    step: { icon: 'calendar', fields: ['text', 'notes', 'where'], line: (ctx, rec) => of(ctx, ctx.store.get(ctx.store.value(rec, 'application')), 'company'), path: (ctx, rec) => 'application/' + ctx.store.value(rec, 'application') + '/history' },
    entry: { icon: 'folder', fields: ['title', 'org', 'place', 'about', 'note'], mark: (ctx, rec) => ({ text: initials(of(ctx, rec, 'org') || of(ctx, rec, 'title')), colour: 0 }), line: (ctx, rec) => [KIND[ctx.store.value(rec, 'kind')].one, of(ctx, rec, 'org'), whenOf(ctx.store, rec)].filter(Boolean).join(' \u00b7 ') },
    point: { icon: 'text', fields: ['text'], ...inEntry },
    wording: { icon: 'text', fields: ['text'], line: (ctx, rec) => of(ctx, wordedIn(ctx, rec), 'title'), path: (ctx, rec) => (wordedIn(ctx, rec) ? 'entry/' + wordedIn(ctx, rec).id : 'history/job'), open: (ctx, rec) => (wordedIn(ctx, rec) ? openWordings(ctx, ctx.store.value(rec, 'point')) : ctx.go('history/job')) },
    detail: { icon: 'tag', fields: ['label', 'value'], ...inEntry },
    skill: { icon: 'bolt', fields: ['name', 'group'], line: (ctx, rec) => of(ctx, rec, 'group'), path: () => 'history/skills', open: (ctx, rec) => openSkill(ctx, rec.id) },
    answer: { icon: 'comment', fields: ['title', 'text'], path: () => 'applications/answers', open: (ctx, rec) => openAnswer(ctx, rec.id) },
    question: { icon: 'comment', fields: ['title', 'text'], line: (ctx, rec) => of(ctx, ctx.store.get(ctx.store.value(rec, 'application')), 'company'), path: (ctx, rec) => 'application/' + ctx.store.value(rec, 'application') + '/prepare' },
    person: { icon: 'users', fields: ['name', 'org', 'role', 'email', 'note'], line: (ctx, rec) => of(ctx, rec, 'org'), path: () => 'applications/people', open: (ctx, rec) => openPerson(ctx, rec.id) },
    contact: { icon: 'mail', fields: ['value'], line: (ctx, rec) => reachOf(ctx.store.value(rec, 'kind'), of(ctx, rec, 'value')).text, path: () => 'me', open: (ctx, rec) => openContact(ctx, rec.id) },
    summary: { icon: 'text', fields: ['name', 'text'], path: () => 'me', open: (ctx, rec) => openSummary(ctx, rec.id) },
  },
  services: [...mailServices('So that the app sends your resume itself, with the PDF attached. Without it you open the email in your own mail program, with the PDF in it, and send it there.'), ...AI_SERVICES],
  features: [mountMailOnce],
  tabs: [...FIRST_TABS, workspaceTab(), HISTORY_TAB, ...LAST_TABS],
  diagnostics: mountDiagnostics,
}
