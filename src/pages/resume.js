// The page of one resume: what stands on it, ticked one by one; how it looks; what it is for; and beside all of that the
// pages as they will be printed.
import { applicationFrom, saysForWhom } from '../parts/apply-actions.js'
import { applicationsWith } from '../parts/apply-read.js'
import { layOut, LOOKS } from '../parts/resume-layout.js'
import { moveSection, show, showAll } from '../parts/resume-actions.js'
import { contentOf, detailsOf, entriesOf, fileName, groupsOf, isBare, isOn, KIND, orderOf, personOf, pointsOf, reachOf, sectionName, textOf, whenOf } from '../parts/resume-read.js'
import { ACCENTS, KINDS, TEMPLATES } from '../parts/resume.js'
import { skillsAt, tickUsed } from '../parts/skill-use.js'
import { button, fill, h, icon } from '../shell/dom.js'
import { createList } from '../shell/listpage.js'
import { pickButton } from '../shell/picker.js'
import { recordCheck, recordField } from '../shell/pieces.js'
import { recordPage } from '../shell/recordpage.js'
import { createRows, keepPlace } from '../shell/rows.js'
import { drawSheet } from '../shell/sheet.js'
import { applicationRow, newApplication } from './apply-make.js'
import { choiceField, count, tick } from './common.js'
import { newEntry, newSkill, newSummary } from './make.js'
import { pagesOf, printer, savePdf, sheetView, textButton } from './resume-out.js'
import { forWhom, resumeMenu } from './resumes.js'

export function mountResume(ctx, at) {
  const { store } = ctx
  const id = () => at.id
  const rec = () => store.get(at.id)
  const out = printer(ctx, () => (rec() ? contentOf(store, rec()) : null))
  const set = (label, patch) => ctx.act(label, () => store.tx(label, (t) => t.update(at.id, patch)))
  const put = (one, on) => ctx.act('Change resume', () => show(store, at.id, store.get(one), on))
  const all = (read, on) => ctx.act('Change resume', () => showAll(store, at.id, read(), on))
  /** "All" and "None" at the head of a part. */
  function allNone(read, test) {
    const yes = h('button', { type: 'button', class: 'rs-link', test: test + '-all', onclick: () => all(read, true) }, 'All')
    const no = h('button', { type: 'button', class: 'rs-link', test: test + '-none', onclick: () => all(read, false) }, 'None')
    const el = h('span', { class: 'rs-all' }, yes, no)
    return { el, paint() {
      const recs = read()
      const on = recs.filter((one) => isOn(store, rec(), one)).length
      el.hidden = ctx.frozen() || recs.length < 2
      yes.disabled = on === recs.length
      no.disabled = on === 0
    } }
  }

  // ---- what is on it ----

  function mountContent() {
    const headline = recordField(ctx, { id, field: 'headline', label: 'Headline on this resume', placeholder: personOf(store).headline || 'Software engineer', test: 'resume-headline' })
    const summary = pickButton(ctx, {
      test: 'resume-summary', label: 'Summary', none: 'No summary', placeholder: 'Find a summary',
      options: () => store.list('summary').map((one) => ({ id: one.id, label: store.value(one, 'name') || 'Summary', line: store.value(one, 'text') || '' })),
      text() {
        const now = store.get(store.value(rec(), 'summary') || '-')
        return now ? store.value(now, 'name') || 'Summary' : 'None'
      },
      onPick: (value) => set('Change summary', { summary: value ? value.id : null }),
    })
    const write = button('Write a summary', { class: 'pf-btn', test: 'resume-write-summary', icon: 'plus', onclick: () => newSummary(ctx) })
    const rows = createRows(store)

    const reach = h('ul', { class: 'rs-ticks rs-ticks-wide', test: 'pick-contacts' })
    const contactRow = ({ id: one }) => {
      const box = tick(ctx, { test: 'pick-contact', id: one, read: () => ({ on: isOn(store, rec(), store.get(one)), label: reachOf(store.value(store.get(one), 'kind'), store.value(store.get(one), 'value')).text }), set: (on) => put(one, on) })
      return { el: h('li', { class: 'rs-tick-row' }, box.el), paint: () => box.paint() }
    }
    const noReach = h('p', { class: 'rs-dim' }, 'Nothing yet. ', h('button', { type: 'button', class: 'rs-link', test: 'pick-to-me', onclick: () => ctx.go('me') }, 'Add your email and phone'))
    const reachHead = allNone(() => store.list('contact'), 'pick-contacts')

    const under = (type, words) => ({ id: one }) => {
      const box = tick(ctx, { test: 'pick-' + type, id: one, read: () => ({ on: isOn(store, rec(), store.get(one)), label: words(store.get(one)) }), set: (on) => put(one, on) })
      return { el: h('li', { class: 'rs-tick-row' }, box.el), paint: () => box.paint() }
    }
    const plain = (text) => String(text || '').replace(/\*\*|__/g, '')
    const pointRow = under('point', (one) => plain(store.value(one, 'text')))
    const detailRow = under('detail', (one) => store.value(one, 'label') + (store.value(one, 'value') ? ': ' + plain(store.value(one, 'value')) : ''))

    /** An entry, and below it, while it is on the resume, each of its points and details. */
    const entryRow = ({ id: one }) => {
      const now = () => store.get(one)
      const points = () => pointsOf(store, one)
      const details = () => detailsOf(store, one)
      const box = tick(ctx, {
        test: 'pick-entry', id: one, strong: true, set: (on) => put(one, on),
        read() {
          const on = isOn(store, rec(), now())
          const n = points().length
          return { on, label: store.value(now(), 'title'), line: [store.value(now(), 'org'), whenOf(store, now()), !on && n ? count(n, 'bullet point', 'bullet points') : ''].filter(Boolean).join(' \u00b7 ') }
        },
      })
      const open = button('', { class: 'pf-icon-btn', test: 'pick-open', icon: 'pen', label: 'Change what it says', onclick: () => ctx.go('entry/' + one) })
      const some = allNone(points, 'pick-points')
      const pointList = h('ul', { class: 'rs-ticks', test: 'pick-points' })
      const detailList = h('ul', { class: 'rs-ticks rs-ticks-wide', test: 'pick-details' })
      const pointHead = h('div', { class: 'rs-under-head' }, h('span', null, 'Bullet points'), some.el)
      const detailHead = h('div', { class: 'rs-under-head' }, h('span', null, 'Details'))
      const inside = h('div', { class: 'rs-under' }, pointHead, pointList, detailHead, detailList)
      return { el: h('li', { class: 'rs-entry', test: 'pick-row', id: one }, h('div', { class: 'rs-tick-row' }, box.el, open), inside), paint() {
        box.paint()
        const [p, d] = [points(), details()]
        inside.hidden = !isOn(store, rec(), now()) || p.length + d.length === 0
        if (inside.hidden) return
        pointHead.hidden = p.length === 0
        detailHead.hidden = d.length === 0
        some.paint()
        rows.arrange(pointList, p.map((each) => rows.of(each, pointRow)))
        rows.arrange(detailList, d.map((each) => rows.of(each, detailRow)))
      } }
    }
    const kinds = KINDS.map((kind) => {
      const list = h('ul', { class: 'rs-entries' })
      const read = () => entriesOf(store, kind)
      const some = allNone(read, 'pick-' + kind)
      const el = h('section', { class: 'pf-card', test: 'pick-kind-' + kind }, h('header', { class: 'rs-part-head' }, h('h2', null, KIND[kind].section), some.el), list)
      return { el, paint() {
        const entries = read()
        el.hidden = entries.length === 0
        some.paint()
        rows.arrange(list, entries.map((one) => rows.of(one, entryRow)))
      } }
    })

    const skillBox = h('div', { class: 'pf-stack', test: 'pick-skills' })
    const skillHead = allNone(() => store.list('skill'), 'pick-skills')
    const skillRow = ({ id: one }) => {
      const box = tick(ctx, { test: 'pick-skill', id: one, read: () => ({ on: isOn(store, rec(), store.get(one)), label: store.value(store.get(one), 'name') }), set: (on) => put(one, on) })
      return { el: h('li', { class: 'rs-chip' }, box.el), paint: () => box.paint() }
    }
    const groups = new Map() // the name of a group → its part of the page
    const groupPart = (name) => {
      if (!groups.has(name)) {
        const read = () => (groupsOf(store).find((one) => one.name === name) || { skills: [] }).skills
        const some = allNone(read, 'pick-group')
        const list = h('ul', { class: 'rs-chips' })
        groups.set(name, { el: h('div', { test: 'pick-skill-group' }, h('div', { class: 'rs-under-head' }, h('span', null, name || 'Without a group'), some.el), list), paint() {
          some.paint()
          rows.arrange(list, read().map((one) => rows.of(one, skillRow)))
        } })
      }
      return groups.get(name)
    }
    const below = recordCheck(ctx, { id, field: 'jobSkills', label: 'Show below each job those you used there', test: 'resume-job-skills' })
    const only = button('Only those of the jobs on it', { class: 'pf-btn', test: 'pick-skills-used', icon: 'check', onclick: () => ctx.act('Choose skills', () => {
      tickUsed(store, at.id)
      ctx.sayUndo(count(store.value(rec(), 'skills').length, 'skill', 'skills') + ' on it', 'skills')
    }) })
    const linked = h('div', { class: 'rs-hint', test: 'pick-skills-linked' }, below.el, only)
    const skills = h('section', { class: 'pf-card' }, h('header', { class: 'rs-part-head' }, h('h2', null, 'Skills'), skillHead.el), skillBox, linked)
    const grows = recordCheck(ctx, { id, field: 'grows', label: 'Put on this resume whatever I add from now on', test: 'resume-grows' })
    const addMore = h('div', { class: 'pf-none-actions rs-start' }, button('New job', { class: 'pf-btn', test: 'pick-new-job', icon: 'plus', onclick: () => newEntry(ctx) }), button('New skills', { class: 'pf-btn', test: 'pick-new-skill', icon: 'plus', onclick: () => newSkill(ctx) }))
    const el = h('div', { class: 'pf-stack' },
      h('section', { class: 'pf-card pf-stack' }, headline.el, h('div', { class: 'rs-summary' }, summary.el, write), h('div', null, h('div', { class: 'rs-under-head' }, h('span', null, 'How they reach you'), reachHead.el), reach, noReach)),
      kinds.map((one) => one.el), skills, addMore, grows.el)
    const settle = keepPlace(ctx, el, 'li')
    return { el, paint() {
      headline.input.placeholder = personOf(store).headline || 'Software engineer'
      headline.paint()
      summary.paint()
      const any = store.list('summary').length > 0
      summary.el.hidden = !any
      write.hidden = any || ctx.frozen()
      const ways = store.list('contact')
      rows.arrange(reach, ways.map((one) => rows.of(one, contactRow)))
      noReach.hidden = ways.length > 0
      reachHead.paint()
      kinds.forEach((one) => one.paint())
      const named = groupsOf(store)
      skills.hidden = named.length === 0
      skillHead.paint()
      below.paint()
      linked.hidden = !entriesOf(store).some((one) => isOn(store, rec(), one) && skillsAt(store, one).length > 0)
      only.hidden = ctx.frozen()
      const parts = named.map((one) => groupPart(one.name))
      rows.arrange(skillBox, parts.map((one) => one.el))
      parts.forEach((one) => one.paint())
      addMore.hidden = ctx.frozen()
      grows.paint()
      rows.sweep()
      settle()
    } }
  }

  // ---- how it looks ----

  function mountLook() {
    const looks = TEMPLATES.map((template) => {
      const small = h('span', { class: 'rs-thumb', 'aria-hidden': 'true' })
      const el = h('button', { type: 'button', class: 'rs-look', test: 'look-' + template, onclick: () => set('Change template', { template }) }, small, h('span', { class: 'rs-look-name' }, LOOKS[template].label), h('span', { class: 'rs-look-line' }, LOOKS[template].line))
      let drawn = ''
      return { el, paint(content) {
        el.setAttribute('aria-pressed', String(content.template === template))
        el.disabled = ctx.frozen()
        const mine = { ...content, template }
        const key = JSON.stringify(mine)
        if (key === drawn) return
        drawn = key
        const sheet = content.template === template ? pagesOf(content) : layOut(mine)
        fill(small, drawSheet(sheet, sheet.pages[0].ops, LOOKS[template].label))
      } }
    })
    const inks = ACCENTS.map((accent) => h('button', { type: 'button', class: 'rs-ink', 'data-ink': accent, test: 'ink-' + accent, 'aria-label': accent.charAt(0).toUpperCase() + accent.slice(1), title: accent.charAt(0).toUpperCase() + accent.slice(1), onclick: () => set('Change colour', { accent }) }, icon('check')))
    const choices = [
      choiceField(ctx, { id, field: 'fit', label: 'Length', test: 'look-fit', options: [['any', 'As long as it is'], ['one', 'Fit one page'], ['two', 'Fit two pages']] }),
      choiceField(ctx, { id, field: 'size', label: 'Text size', test: 'look-size', options: [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']] }),
      choiceField(ctx, { id, field: 'paper', label: 'Paper', test: 'look-paper', options: [['letter', 'US Letter'], ['a4', 'A4']] }),
      choiceField(ctx, { id, field: 'dates', label: 'Dates', test: 'look-when', options: [['month', 'With the month'], ['year', 'Only the year']] }),
    ]
    const days = recordCheck(ctx, { id, field: 'days', label: 'Show the day too, where you gave one', test: 'look-days' })
    const places = recordCheck(ctx, { id, field: 'noPlaces', label: 'Leave out where the jobs were', test: 'look-no-places' })

    const list = h('ol', { class: 'rs-order', test: 'order' })
    const parts = new Map() // section → its row, which keeps the focus while it moves
    const part = (one) => {
      if (!parts.has(one)) {
        const move = (by, word) => button('', { class: 'pf-icon-btn', test: 'order-' + word, icon: word, label: sectionName(one) + ': ' + (word === 'up' ? 'earlier' : 'later'), onclick: () => ctx.act('Move section', () => moveSection(store, at.id, one, by)) })
        const [up, down] = [move(-1, 'up'), move(1, 'down')]
        parts.set(one, { el: h('li', { test: 'order-row', id: one }, h('span', null, sectionName(one)), up, down), up, down })
      }
      return parts.get(one)
    }
    const order = h('section', { class: 'pf-card' }, h('h2', null, 'Order of the sections'), list)
    return {
      el: h('div', { class: 'pf-stack' },
        h('section', { class: 'pf-card' }, h('h2', null, 'Template'), h('div', { class: 'rs-looks', role: 'group', 'aria-label': 'Template', test: 'looks' }, looks.map((one) => one.el))),
        h('section', { class: 'pf-card pf-stack' }, h('div', { class: 'pf-field' }, h('span', { class: 'pf-field-label' }, 'Colour'), h('div', { class: 'rs-inks', role: 'group', 'aria-label': 'Colour' }, inks)), choices.map((one) => one.el), days.el, places.el),
        order),
      paint() {
        const content = contentOf(store, rec())
        looks.forEach((one) => one.paint(content))
        for (const ink of inks) {
          ink.setAttribute('aria-pressed', String(ink.getAttribute('data-ink') === content.accent))
          ink.disabled = ctx.frozen()
        }
        choices.forEach((one) => one.paint())
        days.paint()
        days.el.hidden = store.value(rec(), 'dates') !== 'month' || !store.list('entry').some((one) => ['start', 'end'].some((field) => /^\d{4}-\d\d-\d\d$/.test(store.value(one, field) || '')))
        places.paint()
        const on = content.sections.map((one) => one.id)
        const shown = orderOf(store, rec()).filter((one) => on.includes(one))
        order.hidden = shown.length < 2
        const had = document.activeElement
        shown.forEach((one, i) => {
          const { el, up, down } = part(one)
          if (list.children[i] !== el) list.insertBefore(el, list.children[i] || null)
          up.disabled = i === 0 || ctx.frozen()
          down.disabled = i === shown.length - 1 || ctx.frozen()
        })
        while (list.children.length > shown.length) list.lastElementChild.remove()
        if (list.contains(had)) (had.disabled ? had.parentNode.querySelector('button:not(:disabled)') || had : had).focus()
      },
    }
  }

  // ---- whom it went to ----

  function mountApplications() {
    const list = createList(ctx, {
      test: 'resume-applications',
      read: () => ({ groups: [{ id: 'all', rows: applicationsWith(store, at.id).map((app) => applicationRow(ctx, app)) }] }),
      empty: () => ({ title: 'Nobody has it yet', text: 'An application holds the company, the posting, the cover letter and what became of it, and this resume with it.', actions: [{ label: 'New application', icon: 'plus', test: 'resume-apply-first', run: () => newApplication(ctx, { resume: at.id }) }] }),
    })
    const add = button('New application', { class: 'pf-btn', test: 'resume-apply', icon: 'plus', onclick: () => newApplication(ctx, { resume: at.id }) })
    const note = recordField(ctx, { id, field: 'note', label: 'Notes about this resume', long: true, placeholder: 'What it is good for, what to try next. Only for you.', test: 'resume-note' })
    return { el: h('div', { class: 'pf-stack' }, h('header', { class: 'rs-part-head' }, h('h2', null, 'Where you sent it'), add), list.el, h('div', { class: 'pf-card' }, note.el)), paint() {
      list.paint()
      add.hidden = ctx.frozen() || list.rows().length === 0
      note.paint()
    } }
  }

  // ---- the pages ----

  function mountPreview() {
    const view = sheetView('preview')
    const text = textButton(ctx, 'resume-text', () => {
      const content = contentOf(store, rec())
      return { plain: textOf(content), md: textOf(content, true), name: fileName(store) }
    })
    const save = button('Save as PDF', { class: 'pf-btn pf-primary', test: 'resume-pdf', icon: 'download', onclick: () => ctx.act('Save the PDF', () => savePdf(ctx, at.id)) })
    const print = button('Print', { class: 'pf-btn', test: 'resume-print', icon: 'print', onclick: () => out.print() })
    return { el: h('div', { class: 'pf-stack rs-preview' }, h('div', { class: 'rs-outs' }, save, print, text, view.larger), view.words, view.sheets), paint: () => view.paint(pagesOf(contentOf(store, rec()))) }
  }

  function next(one) {
    if (saysForWhom(store, one)) return { text: 'This resume says itself whom it is for: ' + ([store.value(one, 'role'), store.value(one, 'company')].filter(Boolean).join(', ') || 'a job') + '. Applications have a place of their own now, with the letter and what became of it.', tone: 'info', actions: [{ label: 'Make it an application', test: 'next-move', run: () => ctx.act('Make an application of it', () => {
      ctx.go('application/' + applicationFrom(store, at.id))
      ctx.sayUndo('Now an application of its own', 'application')
    }) }] }
    const content = contentOf(store, one)
    const person = personOf(store)
    if (!person.name) return { text: 'Your name is missing at the top.', tone: 'warn', actions: [{ label: 'Add your name', test: 'next-me', run: () => ctx.go('me') }] }
    if (isBare(content) || content.sections.length === 0) return entriesOf(store).length ? { text: 'Nothing stands on it yet. Tick what belongs on it.', tone: 'info' } : { text: 'There is nothing to put on it yet.', tone: 'info', actions: [{ label: 'Add your latest job', test: 'next-job', icon: 'plus', run: () => newEntry(ctx) }] }
    const sheet = pagesOf(content)
    if (sheet.over) return { text: 'This is too much for ' + (content.fit === 'one' ? 'one page' : 'two pages') + ', even with smaller text: it takes ' + sheet.pages.length + '. Untick what matters least, or try the Compact template.', tone: 'warn', actions: [{ label: 'As long as it is', test: 'next-any', quiet: true, run: () => set('Change length', { fit: 'any' }) }] }
    return null
  }

  const page = recordPage(ctx, at, {
    test: 'resume-page', what: 'resume', name: 'name',
    up: () => ({ label: 'Resumes', path: 'resumes' }),
    state: (one) => (store.value(one, 'archived') === true ? { word: 'In the archive', tone: 'plain' } : null),
    facts: (one) => [{ icon: 'mail', text: forWhom(store, one) }].filter((fact) => fact.text),
    next,
    tabs: [
      { id: 'content', label: 'What is on it', state: () => null, mount: mountContent },
      { id: 'look', label: 'Look', state: (one) => ({ word: LOOKS[store.value(one, 'template')].label, tone: 'plain' }), mount: mountLook },
      { id: 'applications', label: 'Applications', state: (one) => ({ word: String(applicationsWith(store, one.id).length), tone: 'plain' }), mount: mountApplications },
      { id: 'preview', label: 'Preview', aside: true, state: (one) => ({ word: count(pagesOf(contentOf(store, one)).pages.length, 'page', 'pages'), tone: 'plain' }), mount: mountPreview },
    ],
    first: () => 'content',
    menu: (one) => [{ label: 'Print', icon: 'print', test: 'resume-menu-print', run: () => out.print() }, ...resumeMenu(ctx, one)],
  })
  return { ...page, leave() {
    out.leave()
    page.leave()
  } }
}
