// The page of one application: the job, its posting, the cover letter, what happened, and beside it the papers that go out.
import { beginLetter, finishStep, markApplied, setState } from '../parts/apply-actions.js'
import { dayApplied, hasLetter, letterText, needOf, papersNow, resumeFor, sentOf, stateOf, STATES, stepsOf, stepWord } from '../parts/apply-read.js'
import { hasOffer, timeWords } from '../parts/around-read.js'
import { addressOf } from '../parts/apply-mail.js'
import { fileName, personOf, textOf, webOf } from '../parts/resume-read.js'
import { matchOf } from '../parts/match.js'
import { show } from '../parts/resume-actions.js'
import { button, fill, h, icon } from '../shell/dom.js'
import { createList } from '../shell/listpage.js'
import { renderMarkdown } from '../shell/markdown.js'
import { pickButton } from '../shell/picker.js'
import { emptyBox, initials, recordField } from '../shell/pieces.js'
import { recordPage } from '../shell/recordpage.js'
import { askButton } from './ai-ask.js'
import { helpLetter, helpMatch } from './ai-help.js'
import { applicationMenu } from './applications.js'
import { chooseLetter, keepPosting, lettersBeside, newStep, openApplied, openStep, saveCalendar } from './apply-make.js'
import { mailDoubt, openMail } from './apply-send.js'
import { count, dayWords, halfDay, todayOf } from './common.js'
import { newResume, newSkill } from './make.js'
import { offerCard } from './offers.js'
import { openNote, peopleField } from './people.js'
import { mountPrepare } from './prepare.js'
import { pagesOf, printer, savePages, sheetView, textButton } from './resume-out.js'

// where an application has no resume: one with nothing on it
const NOBODY = Object.freeze({ id: '-', type: 'resume' })

export function mountApplication(ctx, at) {
  const { store } = ctx
  const id = () => at.id
  const rec = () => store.get(at.id)
  const said = (field) => store.value(rec(), field)
  const change = (state) => ctx.act('Change state', () => {
    setState(store, at.id, state, todayOf(ctx))
    ctx.sayUndo(STATES[state].word, 'application')
  })
  /** The state as somebody presses it. That it was sent is asked for, because a copy is kept then. */
  const press = (state) => (state === 'applied' && !sentOf(store, rec()) && stateOf(store, rec()) === 'saved' ? openApplied(ctx, at.id) : change(state))
  const tabNow = () => ctx.state.get('page').split('/')[2] || ''

  // ---- the job ----

  function mountJob() {
    const states = Object.entries(STATES).map(([state, { word }]) => ({ state, el: h('button', { type: 'button', class: 'pf-seg-btn', test: 'state-' + state, onclick: () => press(state) }, word) }))
    const resume = pickButton(ctx, {
      test: 'application-resume', label: 'Resume', none: 'No resume', placeholder: 'Find a resume',
      options: () => store.list('resume').filter((one) => store.value(one, 'archived') !== true).map((one) => ({ id: one.id, label: store.value(one, 'name') })),
      text: () => (resumeFor(store, rec()) ? store.value(resumeFor(store, rec()), 'name') : 'None yet'),
      onPick: (value) => ctx.act('Choose resume', () => store.tx('Choose resume', (t) => t.update(at.id, { resume: value ? value.id : null }))),
    })
    const open = button('Open it', { class: 'pf-btn', test: 'application-resume-open', icon: 'right', onclick: () => ctx.go('resume/' + said('resume')) })
    const make = button('One for this job', { class: 'pf-btn', test: 'application-resume-new', icon: 'plus', onclick: () => newResume(ctx, { like: said('resume'), application: at.id }) })
    const field = (name, label, more) => recordField(ctx, { id, field: name, label, test: 'application-' + name, ...more })
    const fields = [field('role', 'Role'), field('place', 'Place', { placeholder: 'Town, or Remote' }), field('pay', 'Pay'), field('source', 'Where you found it', { placeholder: 'LinkedIn, a friend, \u2026' }), field('contact', 'Who you talk to', { placeholder: 'Dana Smith, recruiter' }), field('reach', 'How to reach them', { placeholder: 'Email or phone' }), field('link', 'Address of the posting', { placeholder: 'example.com/jobs/12' })]
    const note = field('note', 'Notes', { long: true, placeholder: 'What to ask, what to mention. Only for you.' })
    const people = peopleField(ctx, at)
    const offer = offerCard(ctx, at)
    return { el: h('div', { class: 'pf-stack' }, offer.el,
      h('section', { class: 'pf-card pf-stack' }, h('div', { class: 'pf-field' }, h('span', { class: 'pf-field-label' }, 'How it stands'), h('div', { class: 'pf-seg', role: 'group', 'aria-label': 'How it stands', test: 'states' }, states.map((one) => one.el))), h('div', { class: 'rs-summary' }, resume.el, open, make)),
      h('section', { class: 'pf-card pf-stack' }, h('div', { class: 'pf-pair' }, fields.map((one) => one.el)), people.el, note.el)), paint() {
      offer.el.hidden = !hasOffer(store, rec())
      if (!offer.el.hidden) offer.paint()
      people.paint()
      for (const one of states) {
        one.el.setAttribute('aria-pressed', String(stateOf(store, rec()) === one.state))
        one.el.disabled = ctx.frozen()
      }
      resume.paint()
      resume.el.hidden = store.list('resume').length === 0
      open.hidden = !resumeFor(store, rec())
      make.hidden = ctx.frozen()
      for (const one of [...fields, note]) one.paint()
    } }
  }

  // ---- the posting ----

  function mountPosting() {
    const words = h('p', { class: 'rs-dim', test: 'posting-words' })
    const again = button('Take it again', { class: 'pf-btn', test: 'posting-again', icon: 'repeat', onclick: () => keepPosting(ctx, at.id) })
    const edit = button('Change the text', { class: 'pf-btn', test: 'posting-edit', icon: 'pen', 'aria-pressed': 'false', onclick: () => {
      editing = !editing
      ctx.schedule()
    } })
    const text = h('div', { class: 'pf-md rs-posting', test: 'posting' })
    const input = recordField(ctx, { id, field: 'posting', label: 'The posting', quiet: true, long: true, test: 'posting-text' })
    const none = emptyBox({ title: 'Keep the posting', text: 'It is taken down when the job is given away. Kept here, you can read before an interview what they asked for.', actions: [{ label: 'Paste it, or read a saved page', icon: 'plus', test: 'posting-first', run: () => keepPosting(ctx, at.id) }] })
    const card = h('section', { class: 'pf-card pf-stack' }, h('div', { class: 'rs-outs' }, again, edit), words, text, input.el)
    let editing = false
    let drawn = null
    return { el: h('div', { class: 'pf-stack' }, card, none), paint() {
      const posting = said('posting') || ''
      const some = posting !== '' || editing
      card.hidden = !some
      none.hidden = some
      for (const one of [again, edit]) one.hidden = ctx.frozen()
      edit.setAttribute('aria-pressed', String(editing))
      input.el.hidden = !editing
      text.hidden = editing
      input.paint()
      const web = webOf(said('link'))
      const key = JSON.stringify([posting, web, said('postingDay')])
      if (key === drawn) return
      drawn = key
      fill(words, renderMarkdown((said('postingDay') ? 'As it was ' + dayWords(said('postingDay'), todayOf(ctx)) + '.' : 'As you kept it.') + (web ? ' [' + web.text.replace(/[[\]\\]/g, '') + '](' + web.link.replace(/\(/g, '%28').replace(/\)/g, '%29') + ')' : '')))
      fill(text, renderMarkdown(posting, { headingBase: 2 }))
    } }
  }

  // ---- the posting beside the resume ----

  function mountMatch() {
    const now = () => matchOf(store, resumeFor(store, rec()) || NOBODY, said('posting'), [said('company'), said('role'), said('place')].filter(Boolean))
    const chips = (test, build) => {
      const box = h('ul', { class: 'rs-chips', test })
      let drawn = ''
      return { box, paint(items, key) {
        if (key === drawn) return
        drawn = key
        fill(box, items.map(build))
      } }
    }
    const name = (skill) => store.value(skill, 'name')
    const shown = chips('match-shown', (skill) => h('li', { class: 'rs-chip rs-chip-good' }, icon('check'), name(skill)))
    const off = chips('match-off', ({ skill, at: places }) => h('li', { class: 'rs-chip' }, h('button', { type: 'button', class: 'rs-chip-btn', test: 'match-put', id: skill.id, title: places.length ? 'Used at ' + places.map((one) => store.value(one, 'org') || store.value(one, 'title')).slice(0, 3).join(', ') : '', onclick: () => ctx.act('Show skill', () => {
      show(store, said('resume'), store.get(skill.id), true)
      ctx.sayUndo(name(skill) + ' is on the resume', 'skill')
    }) }, h('span', null, name(skill)), icon('plus'))))
    const other = chips('match-other', (word) => h('li', { class: 'rs-chip' }, h('button', { type: 'button', class: 'rs-chip-btn', test: 'match-have', onclick: () => newSkill(ctx, '', word) }, h('span', null, word), icon('plus'))))
    const part = (title, text, list) => h('section', { class: 'pf-stack rs-match-part' }, h('div', null, h('h2', null, title), h('p', { class: 'rs-dim' }, text)), list)
    const parts = [part('On your resume', 'Skills of yours that they name, and that this resume shows.', shown.box), part('Yours, but not on this resume', 'They name these, and you have them. Press one to put it on.', off.box), part('They name these as well', 'You have not written them down. Press one if you know it. Leave out what you could not talk about.', other.box)]
    const nothing = h('p', { class: 'rs-dim', test: 'match-nothing' }, 'The posting names no tool or skill that this can recognise. Many ask for experience and duties: a model can compare those.')
    const without = h('p', { class: 'rs-dim' }, 'There is no resume with this application yet, so everything counts as not shown.')
    const card = h('div', { class: 'pf-card pf-stack' }, without, parts, nothing, h('div', null, askButton('Compare what they ask for\u2026', 'match-ai', () => helpMatch(ctx, at.id))))
    const none = emptyBox({ title: 'Keep the posting first', text: 'Then you see which of your skills they name, which of those are on your resume, and what is missing.', actions: [{ label: 'Paste it, or read a saved page', icon: 'plus', test: 'match-posting', run: () => keepPosting(ctx, at.id) }] })
    return { el: h('div', null, card, none), paint() {
      card.hidden = !said('posting')
      none.hidden = !card.hidden
      if (card.hidden) return
      const found = now()
      shown.paint(found.shown, found.shown.map(name).join('|'))
      off.paint(found.off, found.off.map((one) => one.skill.id + one.at.length).join('|') + !!resumeFor(store, rec()))
      other.paint(found.other, found.other.join('|'))
      parts.forEach((el, i) => (el.hidden = [found.shown, found.off, found.other][i].length === 0))
      nothing.hidden = found.shown.length + found.off.length + found.other.length > 0
      without.hidden = !!resumeFor(store, rec())
      for (const one of off.box.querySelectorAll('button')) one.disabled = ctx.frozen() || !resumeFor(store, rec())
      for (const one of other.box.querySelectorAll('button')) one.disabled = ctx.frozen()
    } }
  }

  // ---- the letter ----

  function mountLetter() {
    const like = button('Begin like another letter\u2026', { class: 'pf-btn', test: 'letter-other', icon: 'copy', onclick: () => chooseLetter(ctx, at.id) })
    const draft = askButton('Draft it with AI\u2026', 'letter-ai', () => helpLetter(ctx, at.id))
    const none = emptyBox({ title: 'No cover letter yet', text: 'It takes the look of the resume that goes with it. Three or four short paragraphs are enough: why them, what you have done that they need, and what comes next.', actions: [{ label: 'Write one', icon: 'pen', test: 'letter-first', run: () => ctx.act('Begin letter', () => {
      beginLetter(store, at.id)
      text.paint()
      card.hidden = false
      text.input.focus()
      text.input.setSelectionRange(text.input.value.length, text.input.value.length)
    }) }] })
    const to = recordField(ctx, { id, field: 'letterTo', label: 'To', long: true, placeholder: 'Name, company and address, one in each line. It may stay empty.', test: 'letter-to' })
    const text = recordField(ctx, { id, field: 'letter', label: 'The letter', long: true, placeholder: 'Dear \u2026', test: 'letter-text' })
    const close = recordField(ctx, { id, field: 'letterClose', label: 'It ends with', placeholder: 'Sincerely,', test: 'letter-close' })
    const name = h('p', { class: 'rs-dim', test: 'letter-name' })
    const card = h('section', { class: 'pf-card pf-stack' }, to.el, text.el, close.el, name)
    return { el: h('div', { class: 'pf-stack' }, none, h('div', { class: 'pf-none-actions rs-start' }, draft, like), card), paint() {
      const some = !!said('letter') || !!said('letterTo') || document.activeElement === text.input
      none.hidden = some || ctx.frozen()
      card.hidden = !some
      draft.hidden = ctx.frozen()
      like.hidden = ctx.frozen() || hasLetter(store, rec()) || lettersBeside(store, at.id).length === 0
      for (const one of [to, text, close]) one.paint()
      const n = (said('letter') || '').split(/\s+/).filter(Boolean).length
      name.textContent = 'Your name stands below it' + (personOf(store).name ? ': ' + personOf(store).name : '') + '. ' + count(n, 'word', 'words') + (n > 400 ? '. Most people stop reading before that many' : '') + '.'
    } }
  }

  // ---- what happened ----

  function mountHistory() {
    const today = todayOf(ctx)
    const add = button('New step', { class: 'pf-btn', test: 'step-new', icon: 'plus', onclick: () => newStep(ctx, at.id) })
    const list = createList(ctx, {
      test: 'steps',
      read() {
        const { ahead, done } = stepsOf(store, at.id)
        const row = (step, open) => {
          const day = store.value(step, 'day')
          return { id: step.id, title: stepWord(store, step), line: store.value(step, 'text') || '', facts: [[day ? dayWords(day, today) : '', timeWords(store.value(step, 'time'), halfDay())].filter(Boolean).join(', ')], open: () => openStep(ctx, step.id), state: open && day && day <= today ? { word: day === today ? 'Today' : 'Late', tone: 'warn' } : null, ...(open ? { tick: { on: false, label: 'Done', run: () => ctx.act('Done', () => finishStep(store, step.id, true)) } } : {}) }
        }
        return { groups: [{ id: 'ahead', title: 'To come', rows: ahead.map((step) => row(step, true)) }, { id: 'done', title: 'So far', rows: done.map((step) => row(step, false)) }] }
      },
      empty: () => ({ title: 'Nothing happened yet', text: 'Calls, interviews, tasks and what you want to be reminded of.', actions: [{ label: 'New step', icon: 'plus', test: 'step-first', run: () => newStep(ctx, at.id) }] }),
    })
    const dates = () => stepsOf(store, at.id).ahead.filter((step) => store.value(step, 'day'))
    const calendar = button('Into your calendar', { class: 'pf-btn', test: 'steps-calendar', icon: 'calendar', onclick: () => saveCalendar(ctx, dates()) })
    return { el: h('div', { class: 'pf-stack' }, h('div', { class: 'pf-none-actions rs-start' }, add, calendar), list.el), paint() {
      list.paint()
      calendar.hidden = dates().length === 0
      add.hidden = ctx.frozen() || list.rows().length === 0
    } }
  }

  // ---- the papers ----

  let which = null // 'resume' or 'letter', once somebody chose one: else it goes along with the tab
  let asNow = false // they as they are now, although there is a copy of what was sent
  function papers() {
    const sent = sentOf(store, rec())
    const from = sent && !asNow ? sent : papersNow(store, rec(), todayOf(ctx))
    const usual = tabNow() === 'letter' && from.letter ? 'letter' : from.resume ? 'resume' : 'letter'
    const what = which && from[which] ? which : usual
    return { sent, from, what, content: from[what] }
  }
  const out = printer(ctx, () => (rec() ? papers().content : null))
  const LABEL = { resume: 'resume', letter: 'cover letter' }

  function mountPapers() {
    const view = sheetView('papers')
    const seg = (test, label, options) => {
      const all = options.map(([value, words, run]) => ({ value, el: h('button', { type: 'button', class: 'pf-seg-btn', test: test + '-' + value, onclick: () => {
        run()
        ctx.schedule()
      } }, words) }))
      return { el: h('div', { class: 'pf-seg', role: 'group', 'aria-label': label, test }, all.map((one) => one.el)), paint: (now) => all.forEach((one) => one.el.setAttribute('aria-pressed', String(one.value === now))) }
    }
    const kinds = seg('papers-kind', 'Which paper', [['resume', 'Resume', () => (which = 'resume')], ['letter', 'Cover letter', () => (which = 'letter')]])
    const when = seg('papers-when', 'Which copy', [['sent', 'As sent', () => (asNow = false)], ['now', 'As it is now', () => (asNow = true)]])
    const company = () => said('company')
    const save = button('Save as PDF', { class: 'pf-btn pf-primary', test: 'papers-pdf', icon: 'download', onclick: () => ctx.act('Save the PDF', () => {
      const { what, content } = papers()
      savePages(ctx, pagesOf(content), LABEL[what], fileName(store, company(), LABEL[what]))
    }) })
    const both = button('Both in one PDF', { class: 'pf-btn', test: 'papers-both', icon: 'download', onclick: () => ctx.act('Save the PDF', () => {
      const { from } = papers()
      const [letter, resume] = [pagesOf(from.letter), pagesOf(from.resume)]
      savePages(ctx, { ...resume, pages: [...letter.pages, ...resume.pages] }, 'application', fileName(store, company(), 'application'))
    }) })
    const print = button('Print', { class: 'pf-btn', test: 'papers-print', icon: 'print', onclick: () => out.print() })
    const text = textButton(ctx, 'papers-text', () => {
      const { what, content } = papers()
      return { content, what: LABEL[what], ...(what === 'letter' ? { plain: letterText(content) } : { plain: textOf(content), md: textOf(content, true) }), name: fileName(store, company(), LABEL[what]) }
    })
    const about = h('p', { class: 'rs-dim', test: 'papers-about' })
    const mailed = h('div', { class: 'pf-card rs-offer', test: 'papers-mail' })
    let drawnMail = ''
    const some = h('div', { class: 'pf-stack' }, mailed, h('div', { class: 'rs-outs' }, save, both, print, text, view.larger), h('div', { class: 'rs-outs' }, kinds.el, when.el), about, view.words, view.sheets)
    const none = emptyBox({ title: 'Nothing to send yet', text: 'Choose a resume under \u201cThe job\u201d, or write a cover letter. The pages stand here as they will be printed.' })
    return { el: h('div', { class: 'pf-stack rs-preview' }, some, none), paint() {
      const { sent, from, what, content } = papers()
      some.hidden = !content
      none.hidden = !!content
      if (!content) return
      both.hidden = !(from.resume && from.letter && from.resume.paper === from.letter.paper)
      const mail = sent && !asNow ? sent.mail : null
      mailed.hidden = !mail
      if (mail && drawnMail !== JSON.stringify(mail)) {
        drawnMail = JSON.stringify(mail)
        fill(mailed, h('strong', null, 'The email to ' + mail.to), h('p', null, mail.subject), h('p', { class: 'rs-mail-text' }, mail.text))
      }
      kinds.el.hidden = !(from.resume && from.letter)
      kinds.paint(what)
      when.el.hidden = !sent
      when.paint(asNow ? 'now' : 'sent')
      const sheet = pagesOf(content)
      about.textContent = sent && !asNow ? 'What you sent' + (sent.day ? ' ' + dayWords(sent.day, todayOf(ctx)) : '') + '. What you change now is not in it.' : what === 'letter' && sheet.over ? 'It is too long for one page. Say less, and they read more.' : ''
      about.hidden = !about.textContent
      view.paint(sheet)
    } }
  }

  function next(one) {
    const today = todayOf(ctx)
    const state = stateOf(store, one)
    const need = needOf(store, one, today)
    const doubt = mailDoubt(ctx, one)
    if (doubt) return { text: 'Nobody knows whether your email to ' + doubt.to + ' was sent.', tone: 'warn', actions: [{ label: 'Settle it\u2026', test: 'next-doubt', icon: 'mail', run: () => openMail(ctx, at.id) }] }
    if (need && need.what === 'due') {
      const { step } = need
      return { text: stepWord(store, step) + ', ' + dayWords(store.value(step, 'day'), today) + (store.value(step, 'text') ? ': ' + store.value(step, 'text').split('\n')[0] : '') + '.', tone: 'warn', actions: [store.value(step, 'kind') === 'followup' && { label: 'Write to them\u2026', test: 'next-write', icon: 'mail', run: () => openNote(ctx, at.id, 'followup') }, { label: 'Done', test: 'next-done', icon: 'check', run: () => ctx.act('Done', () => {
        finishStep(store, step.id, true)
        ctx.sayUndo('Done', 'step')
      }) }, { label: 'Another day\u2026', test: 'next-later', quiet: true, run: () => openStep(ctx, step.id) }].filter(Boolean) }
    }
    if (state === 'saved') {
      const letter = !hasLetter(store, one) && { label: 'Write a cover letter', test: 'next-letter', quiet: true, run: () => ctx.go('application/' + at.id + '/letter') }
      if (!resumeFor(store, one)) return { text: store.list('resume').length ? 'Choose the resume that goes to them, or make one for this job.' : 'There is no resume yet that could go to them.', tone: 'info', actions: [{ label: 'Make one for this job', test: 'next-resume', icon: 'plus', run: () => newResume(ctx, { application: at.id }) }, { label: 'I applied without one\u2026', test: 'next-applied', quiet: true, run: () => openApplied(ctx, at.id) }] }
      const to = addressOf(store, one)
      if (to) return { text: 'Not sent yet. It goes to ' + to.address + '.', tone: 'info', actions: [{ label: 'Write the email\u2026', test: 'next-mail', icon: 'mail', run: () => openMail(ctx, at.id) }, { label: 'I applied\u2026', test: 'next-applied', quiet: true, run: () => openApplied(ctx, at.id) }, letter].filter(Boolean) }
      return { text: 'Not sent yet. Save the PDF, send it to them, and say so here: a copy is kept.', tone: 'info', actions: [{ label: 'I applied\u2026', test: 'next-applied', icon: 'check', run: () => openApplied(ctx, at.id) }, letter].filter(Boolean) }
    }
    if (need && need.what === 'answer') return { text: 'They want an answer to their offer ' + (need.day < today ? 'since ' : 'by ') + dayWords(need.day, today) + '.', tone: 'warn', actions: [{ label: 'I accept', test: 'next-accept', icon: 'check', run: () => change('accepted') }, { label: 'I decline', test: 'next-decline', quiet: true, run: () => change('withdrawn') }] }
    if (state === 'offer') return { text: 'They made you an offer.', tone: 'good', actions: [{ label: 'I accept', test: 'next-accept', icon: 'check', run: () => change('accepted') }, { label: 'I decline', test: 'next-decline', quiet: true, run: () => change('withdrawn') }] }
    if (need) return { text: 'No word for ' + need.days + ' days.', tone: 'warn', actions: [{ label: 'Ask how it stands\u2026', test: 'next-ask', icon: 'mail', run: () => openNote(ctx, at.id, 'followup') }, { label: 'They said no', test: 'next-no', quiet: true, run: () => change('rejected') }] }
    const [step] = stepsOf(store, one.id).ahead
    return step ? { text: 'Next: ' + stepWord(store, step).toLowerCase() + ', ' + dayWords(store.value(step, 'day'), today) + '.', tone: 'plain', actions: [] } : null
  }

  /** How many of the skills they name are on the resume. Worked out anew only when something in the file changed. */
  let counted = { key: '', state: null }
  function matchState(one) {
    const key = [store.version, one.resume].join()
    if (counted.key === key && store.version !== undefined) return counted.state
    const { shown, off } = matchOf(store, resumeFor(store, one) || NOBODY, store.value(one, 'posting'))
    counted = { key, state: shown.length + off.length ? { word: shown.length + ' of ' + (shown.length + off.length), tone: off.length ? 'warn' : 'good' } : null }
    return counted.state
  }

  const page = recordPage(ctx, at, {
    test: 'application-page', what: 'application', name: 'company',
    up: () => ({ label: 'Applications', path: 'applications/all' }),
    mark: (one) => ({ text: initials(store.value(one, 'company')), colour: 2 }),
    state: (one) => STATES[stateOf(store, one)],
    facts(one) {
      const day = dayApplied(store, one)
      return [{ icon: 'folder', text: store.value(one, 'role') }, { icon: 'calendar', text: day ? 'Applied ' + dayWords(day, todayOf(ctx)) : '' }, { icon: 'file', text: resumeFor(store, one) ? store.value(resumeFor(store, one), 'name') : '' }].filter((fact) => fact.text)
    },
    next,
    tabs: [
      { id: 'job', label: 'The job', state: () => null, mount: mountJob },
      { id: 'posting', label: 'Posting', state: (one) => (store.value(one, 'posting') ? { word: 'Kept', tone: 'plain' } : null), mount: mountPosting },
      { id: 'match', label: 'Match', state: (one) => (store.value(one, 'posting') ? matchState(one) : null), mount: mountMatch },
      { id: 'letter', label: 'Cover letter', state: (one) => (hasLetter(store, one) ? { word: 'Written', tone: 'plain' } : null), mount: mountLetter },
      { id: 'prepare', label: 'Interview', state: (one) => { const n = store.children(one.id, 'question').length; return n ? { word: count(n, 'question', 'questions'), tone: 'plain' } : null }, mount: () => mountPrepare(ctx, at) },
      { id: 'history', label: 'History', state: (one) => ({ word: String(store.children(one.id, 'step').length), tone: 'plain' }), mount: mountHistory },
      { id: 'papers', label: 'What you send', aside: true, state: (one) => (sentOf(store, one) ? { word: 'Sent', tone: 'good' } : null), mount: mountPapers },
    ],
    first: () => 'job',
    menu(one) {
      const { resume, letter } = papersNow(store, one, todayOf(ctx))
      return [sentOf(store, one) && (resume || letter) && { label: 'I sent the new version', icon: 'repeat', test: 'application-resent', run: () => ctx.act('Applied', () => {
        markApplied(store, at.id, { day: todayOf(ctx) })
        ctx.sayUndo('The copy is the one of today', 'application')
      }) }, addressOf(store, one) && { label: 'Write an email\u2026', icon: 'mail', test: 'application-mail', run: () => openMail(ctx, at.id) }, ...applicationMenu(ctx, one)]
    },
  })
  return { ...page, leave() {
    out.leave()
    page.leave()
  } }
}
