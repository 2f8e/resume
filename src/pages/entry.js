// One job, school, project or anything else of somebody's history: everything there is to say about it, whether or not a
// resume says it.
import { add, addPoints, show } from '../parts/resume-actions.js'
import { isBackwards } from '../parts/resume-dates.js'
import { detailsOf, isOn, KIND, pointsOf, titleOfEntry, whenOf, wordingsOf } from '../parts/resume-read.js'
import { linkMentioned, linkSkill, mentionedAt, namesOf, skillsAt, useSkills } from '../parts/skill-use.js'
import { once, sameSkill } from '../parts/skill-names.js'
import { button, h, icon } from '../shell/dom.js'
import { openFields, openForm } from '../shell/forms.js'
import { createPicker } from '../shell/picker.js'
import { emptyBox, initials, recordCheck, recordField } from '../shell/pieces.js'
import { recordPage } from '../shell/recordpage.js'
import { createRows, keepPlace } from '../shell/rows.js'
import { count, datesOf, rowMenu, tick, whenField } from './common.js'
import { helpPoint } from './ai-help.js'
import { KIND_OPTIONS, newResume } from './make.js'
import { openWordings } from './wordings.js'
import { copyEntry, homeOf, placeOf, removeEntry, resumesWith } from './work.js'

// What is worth writing down about a job; the last ones are nobody else's business
const LABELS = [['Team', 'How many, and who'], ['Tools', 'What you worked with'], ['Budget', ''], ['Reported to', ''], ['Hours', 'Full time, 20 hours a week']]
const OWN = [['Salary', ''], ['Reason for leaving', ''], ['Reference', 'Who speaks for you, and how to reach them']]

export function newDetail(ctx, entry) {
  const { store } = ctx
  const used = () => Array.from(new Set(store.list('detail').map((rec) => store.value(rec, 'label'))))
  const options = () => {
    const usual = [...LABELS, ...OWN].map(([label, line]) => ({ id: label, label, line }))
    return [...usual, ...used().filter((label) => !usual.some((one) => one.label.toLowerCase() === label.toLowerCase())).map((label) => ({ id: label, label }))]
  }
  openForm(ctx, {
    test: 'add-detail', title: 'New detail', submit: 'Add', intro: 'Anything worth keeping. A resume shows it only when you tick it there.',
    fields: [
      { id: 'label', label: 'What is it about?', kind: 'pick', options, create: (text) => '\u201c' + text + '\u201d', required: 'Say what it is about: Team, Tools, \u2026', placeholder: 'Team, Tools, Salary, \u2026' },
      { id: 'value', label: 'What about it', kind: 'long' },
      { id: 'own', label: 'Only for me: it can never stand on a resume', kind: 'check' },
    ],
    told: ({ label, own }) => (label && !own && OWN.some(([name]) => name === label.label) ? 'Something like this is mostly kept for oneself.' : ''),
    run: ({ label, value, own }) => void add(store, 'detail', { entry, label: label.create || label.label, value, own: own === true }),
  })
}
function openDetail(ctx, id) {
  const { store } = ctx
  openFields(ctx, id, {
    test: 'edit-detail', title: 'Detail',
    fields: [{ field: 'label', label: 'What it is about', keep: true, test: 'edit-detail-label' }, { field: 'value', label: 'What about it', long: true, test: 'edit-detail-value' }, recordCheck(ctx, { id: () => id, field: 'own', label: 'Only for me: it can never stand on a resume', test: 'edit-detail-own', what: 'who sees it' })],
    remove() {
      store.tx('Delete detail', (t) => t.remove(id))
      ctx.sayUndo('Detail deleted', 'detail')
    },
  })
}

export function mountEntry(ctx, at) {
  const { store } = ctx
  const id = () => at.id
  const kindNow = () => store.value(store.get(at.id), 'kind')
  const words = () => KIND[kindNow()]

  function mountWrite() {
    const fieldNow = (field) => store.value(store.get(at.id), field)
    const org = recordField(ctx, { id, field: 'org', label: words().org, test: 'entry-org' })
    const place = recordField(ctx, { id, field: 'place', label: 'Place', placeholder: 'Town, or Remote', test: 'entry-place' })
    const link = recordField(ctx, { id, field: 'link', label: 'Link', placeholder: 'example.com', test: 'entry-link' })
    const start = recordField(ctx, { id, field: 'start', label: 'From', what: 'when it began', test: 'entry-start', ...whenField(ctx, { near: () => fieldNow('end') }) })
    const end = recordField(ctx, { id, field: 'end', label: 'To', what: 'when it ended', test: 'entry-end', ...whenField(ctx, { now: true, near: () => fieldNow('start') }) })
    const still = tick(ctx, { test: 'entry-still', read: () => ({ on: fieldNow('end') === 'now', label: datesOf(kindNow()).still || 'It is still going on' }), set(on) {
      ctx.act('Change when it ended', () => store.tx('Change when it ended', (t) => t.update(at.id, { end: on ? 'now' : null })))
      if (!on) end.el.hidden = false
      if (!on) end.input.focus() // the next thing to say
    } })
    const fields = [org, place, start, end, still, link]
    /** It may have become something else since the page was made: a job, a certificate. */
    const relabel = (field, label) => {
      field.el.querySelector('.pf-field-label').textContent = label
      field.input.setAttribute('aria-label', label)
    }
    const about = recordField(ctx, { id, field: 'about', label: 'In a sentence or two', long: true, placeholder: 'What the company does, or what this was about. It stands above the bullet points.', test: 'entry-about' })
    const note = recordField(ctx, { id, field: 'note', label: 'Your own notes', long: true, placeholder: 'Names, numbers, stories for an interview. They never stand on a resume.', test: 'entry-note' })

    const rows = createRows(store)
    const list = h('ul', { class: 'rs-lines', test: 'points' })
    const pointRow = (rec) => {
      const text = recordField(ctx, { id: () => rec.id, field: 'text', label: 'Bullet point', quiet: true, long: true, oneLine: true, keep: true, test: 'point-text' })
      const menu = rowMenu(ctx, { test: 'point-menu', label: 'More about this bullet point', rec: () => rec, siblings: () => pointsOf(store, at.id), more: () => [{ label: 'Other wordings\u2026', icon: 'text', test: 'point-other', run: () => openWordings(ctx, rec.id) }, { label: 'Better wording\u2026', icon: 'bolt', test: 'point-better', run: () => helpPoint(ctx, rec.id) }], remove: () => ctx.act('Delete bullet point', () => {
        store.tx('Delete bullet point', (t) => t.remove(rec.id))
        ctx.sayUndo('Bullet point deleted', 'point')
      }) })
      const words = h('button', { type: 'button', class: 'rs-link', test: 'point-wordings', onclick: () => openWordings(ctx, rec.id) })
      const el = h('li', { class: 'rs-line pf-quiet-field', test: 'point', id: rec.id }, h('div', { class: 'rs-line-words' }, text.el, words), menu)
      return { el, paint() {
        text.paint()
        const n = wordingsOf(store, rec.id).length
        words.hidden = n === 0
        words.textContent = count(n, 'other wording', 'other wordings')
        menu.hidden = ctx.frozen()
      } }
    }
    // Enter adds it and stays for the next one; several pasted lines are several points
    const fresh = h('textarea', { class: 'pf-input', test: 'point-new', rows: '1', placeholder: 'One in each line', 'aria-label': 'New bullet point', onkeydown: (event) => {
      if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
      event.preventDefault()
      take()
    } })
    const take = () => ctx.act('Add bullet point', () => {
      if (!fresh.value.trim()) return
      addPoints(store, at.id, fresh.value)
      fresh.value = ''
      fresh.focus()
    })
    const adder = h('div', { class: 'rs-new' }, fresh, button('Add', { class: 'pf-btn', test: 'point-add', onclick: () => take() }))

    const facts = h('ul', { class: 'rs-facts', test: 'details' })
    const detailRow = (rec) => {
      const label = h('span', { class: 'rs-fact-label' })
      const value = h('span', { class: 'rs-fact-value' })
      const own = h('span', { class: 'pf-state', 'data-tone': 'plain', test: 'detail-own' }, 'Only for me')
      const open = h('button', { type: 'button', class: 'rs-fact', test: 'detail', id: rec.id, onclick: () => openDetail(ctx, rec.id) }, label, value, own)
      const menu = rowMenu(ctx, { test: 'detail-menu', label: 'More about this detail', rec: () => rec, siblings: () => store.children(at.id, 'detail'), more: () => [{ label: 'Change it', icon: 'pen', test: 'detail-change', run: () => openDetail(ctx, rec.id) }], remove: () => ctx.act('Delete detail', () => {
        store.tx('Delete detail', (t) => t.remove(rec.id))
        ctx.sayUndo('Detail deleted', 'detail')
      }) })
      return { el: h('li', { class: 'rs-fact-row' }, open, menu), paint(now) {
        label.textContent = store.value(now, 'label')
        value.textContent = store.value(now, 'value') || ''
        own.hidden = store.value(now, 'own') !== true
        menu.hidden = ctx.frozen()
      } }
    }
    const newOne = button('New detail', { class: 'pf-btn', test: 'detail-new', icon: 'plus', onclick: () => newDetail(ctx, at.id) })
    const none = h('p', { class: 'rs-dim', test: 'details-none' }, 'Team, tools, budget, salary, why you left: keep it here, one by one. Each resume shows the ones you tick, and what is only for you stays with you.')
    const pointsHead = h('h2')
    // the skills that were used there: linked ones to take away, one more to find or to make, and what is mentioned above
    const chips = h('ul', { class: 'rs-chips', test: 'entry-skills' })
    const chip = ({ id: one }) => {
      const words = h('span')
      const away = h('button', { type: 'button', class: 'rs-chip-btn', test: 'entry-skill', id: one, onclick: () => ctx.act('Unlink skill', () => linkSkill(store, at.id, one, false)) }, words, icon('x'))
      return { el: h('li', { class: 'rs-chip' }, away), paint(now) {
        words.textContent = store.value(now, 'name')
        away.setAttribute('aria-label', 'Unlink ' + store.value(now, 'name'))
        away.disabled = ctx.frozen()
      } }
    }
    const finder = createPicker(ctx, {
      test: 'entry-skill-find', label: 'Add a skill', placeholder: 'Add a skill, or several: Go, SQL',
      options: () => once(store.list('skill'), (one) => store.value(one, 'name')).filter((one) => !skillsAt(store, store.get(at.id)).some((had) => sameSkill(store.value(had, 'name'), store.value(one, 'name')))).map((one) => ({ id: one.id, label: store.value(one, 'name'), line: store.value(one, 'group') || '' })),
      create: (text) => 'Add \u201c' + text + '\u201d',
      onPick: (value) => value && ctx.act('Link skill', () => {
        if (value.id) linkSkill(store, at.id, value.id, true)
        else useSkills(store, at.id, value.create)
        finder.set(null)
        finder.focus()
      }),
    })
    const hintWords = h('span', { class: 'rs-dim' })
    const hint = h('div', { class: 'rs-hint', test: 'entry-skill-hint' }, hintWords, button('Link them', { class: 'pf-btn', test: 'entry-skill-link', icon: 'check', onclick: () => ctx.act('Link skills', () => {
      const entry = store.get(at.id)
      const n = linkMentioned(store, [{ entry, skills: mentionedAt(store, entry) }])
      ctx.sayUndo(count(n, 'skill', 'skills') + ' linked', 'skills')
    }) }))
    const skillCard = h('section', { class: 'pf-card pf-stack', test: 'entry-skill-card' }, h('h2', null, 'Skills you used here'), chips, finder.el, hint)
    const el = h('div', { class: 'pf-stack' },
      h('section', { class: 'pf-card pf-stack' }, h('div', { class: 'pf-pair' }, org.el, place.el, start.el, h('div', { class: 'rs-end' }, end.el, still.el), link.el), about.el),
      h('section', { class: 'pf-card' }, pointsHead, list, adder),
      skillCard,
      h('section', { class: 'pf-card' }, h('header', { class: 'rs-part-head' }, h('h2', null, 'Details'), newOne), none, facts),
      h('section', { class: 'pf-card' }, note.el))
    const settle = keepPlace(ctx, el, 'li')
    return { el, paint() {
      for (const one of [...fields, about, note]) one.paint()
      const dates = datesOf(kindNow())
      relabel(org, words().org)
      relabel(start, dates.start)
      relabel(end, dates.end || 'To')
      end.el.hidden = fieldNow('end') === 'now' || (!dates.end && !fieldNow('end'))
      still.el.hidden = !dates.still && fieldNow('end') !== 'now'
      pointsHead.textContent = words().points
      rows.arrange(list, pointsOf(store, at.id).map((rec) => rows.of(rec, pointRow)))
      const details = store.children(at.id, 'detail')
      rows.arrange(facts, details.map((rec) => rows.of(rec, detailRow)))
      const used = skillsAt(store, store.get(at.id))
      rows.arrange(chips, used.map((rec) => rows.of(rec, chip)))
      chips.hidden = used.length === 0
      finder.el.hidden = ctx.frozen()
      const said = namesOf(store, mentionedAt(store, store.get(at.id)))
      hint.hidden = said.length === 0 || ctx.frozen()
      const mention = 'You mention ' + said.slice(0, 6).join(', ') + (said.length > 6 ? ' and ' + (said.length - 6) + ' more' : '') + '.'
      if (hintWords.textContent !== mention) hintWords.textContent = mention
      list.hidden = list.children.length === 0
      facts.hidden = details.length === 0
      none.hidden = details.length > 0
      adder.hidden = ctx.frozen()
      newOne.hidden = ctx.frozen()
      rows.sweep()
      settle()
    } }
  }

  /** Beside it: the resumes it stands on. */
  function mountOn() {
    const rows = createRows(store)
    const list = h('ul', { class: 'rs-ticks', test: 'entry-resumes' })
    const row = ({ id: resume }) => {
      const box = tick(ctx, {
        test: 'on-resume', id: resume, strong: true,
        read() {
          const rec = store.get(resume)
          const entry = store.get(at.id)
          const on = isOn(store, rec, entry)
          const all = pointsOf(store, at.id)
          const shown = all.filter((one) => isOn(store, rec, one)).length
          const details = detailsOf(store, at.id).filter((one) => isOn(store, rec, one)).length
          return { on, label: store.value(rec, 'name'), line: on ? [all.length ? shown + ' of ' + count(all.length, 'bullet point', 'bullet points') : '', details ? count(details, 'detail', 'details') : ''].filter(Boolean).join(', ') : '' }
        },
        set: (on) => ctx.act('Change resume', () => show(store, resume, store.get(at.id), on)),
      })
      const open = button('', { class: 'pf-icon-btn', test: 'on-resume-open', icon: 'right', label: 'Open this resume', onclick: () => ctx.go('resume/' + resume) })
      return { el: h('li', { class: 'rs-tick-row' }, box.el, open), paint: () => box.paint() }
    }
    const none = emptyBox({ text: 'There is no resume yet.', actions: [{ label: 'New resume', icon: 'plus', test: 'on-new', run: () => newResume(ctx) }] })
    return {
      el: h('section', { class: 'pf-card' }, h('h2', null, 'On these resumes'), list, none),
      paint() {
        const all = store.list('resume').filter((rec) => store.value(rec, 'archived') !== true || isOn(store, rec, store.get(at.id)))
        rows.arrange(list, all.map((rec) => rows.of(rec, row)))
        list.hidden = all.length === 0
        none.hidden = all.length > 0
        rows.sweep()
      },
    }
  }

  return recordPage(ctx, at, {
    test: 'entry-page', what: words().one.toLowerCase(), name: 'title',
    up: (rec) => ({ label: placeOf(store.value(rec, 'kind')), path: homeOf(store.value(rec, 'kind')) }),
    state: () => null,
    mark: (rec) => ({ text: initials(store.value(rec, 'org') || store.value(rec, 'title')), colour: 0 }),
    facts: (rec) => [{ icon: 'folder', text: store.value(rec, 'org') }, { icon: 'calendar', text: whenOf(store, rec, 'day') }].filter((one) => one.text),
    next: (rec) => (isBackwards(store.value(rec, 'start'), store.value(rec, 'end')) ? { text: 'It ends before it begins. Look at the two dates.', tone: 'warn' } : null),
    tabs: [
      { id: 'write', label: 'All about it', state: () => null, mount: mountWrite },
      { id: 'on', label: 'On resumes', aside: true, state: (rec) => ({ word: String(resumesWith(store, rec.id).length), tone: 'plain' }), mount: mountOn },
    ],
    first: () => 'write',
    menu: (rec) => [
      { label: 'What it is\u2026', icon: 'tag', test: 'entry-kind', run: () => openForm(ctx, { test: 'change-kind', title: 'What is it?', submit: 'Change it', fields: [{ id: 'kind', label: titleOfEntry(store, rec), kind: 'choice', value: store.value(rec, 'kind'), options: KIND_OPTIONS.map(([one, label]) => ({ id: one, label })) }], run: ({ kind }) => void store.tx('Change what it is', (t) => t.update(rec.id, { kind })) }) },
      { label: 'Copy', icon: 'copy', test: 'entry-copy', run: () => ctx.act('Copy entry', () => copyEntry(ctx, rec.id)) },
      { label: 'Delete', icon: 'trash', danger: true, test: 'entry-delete', run: () => ctx.act('Delete entry', () => {
        const path = homeOf(kindNow())
        ctx.go(path)
        removeEntry(ctx, rec.id)
      }) },
    ],
  })
}
