// The page of one resume: what stands on it, ticked one by one; how it looks; what it is for; and beside all of that the
// pages as they will be printed.
import { layOut, LOOKS } from '../parts/resume-layout.js'
import { moveSection, show, showAll } from '../parts/resume-actions.js'
import { contentOf, detailsOf, entriesOf, groupsOf, isBare, isOn, KIND, orderOf, personOf, pointsOf, reachOf, sectionName, whenOf } from '../parts/resume-read.js'
import { ACCENTS, KINDS, TEMPLATES } from '../parts/resume.js'
import { button, fill, h, icon } from '../shell/dom.js'
import { openMenu } from '../shell/listpage.js'
import { pickButton } from '../shell/picker.js'
import { recordCheck, recordField } from '../shell/pieces.js'
import { recordPage } from '../shell/recordpage.js'
import { createRows, keepPlace } from '../shell/rows.js'
import { drawSheet } from '../shell/sheet.js'
import { beenWords, choiceField, count, dayField, tick, todayOf } from './common.js'
import { newEntry, newSkill, newSummary } from './make.js'
import { copyText, drawSheets, pagesOf, printer, savePdf, saveText } from './resume-out.js'
import { forWhom, resumeMenu } from './resumes.js'

export function mountResume(ctx, at) {
  const { store } = ctx
  const id = () => at.id
  const rec = () => store.get(at.id)
  const out = printer(ctx, at.id)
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
    const skills = h('section', { class: 'pf-card' }, h('header', { class: 'rs-part-head' }, h('h2', null, 'Skills'), skillHead.el), skillBox)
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

  // ---- what it is for ----

  function mountFor() {
    const today = todayOf(ctx)
    const fields = [
      recordField(ctx, { id, field: 'role', label: 'Role', test: 'for-role' }),
      recordField(ctx, { id, field: 'company', label: 'Company', test: 'for-company' }),
      recordField(ctx, { id, field: 'link', label: 'Where the job is described', placeholder: 'example.com/jobs/12', test: 'for-link' }),
      recordField(ctx, { id, field: 'sent', label: 'Sent on', test: 'for-sent', said: (day) => beenWords(day, today), ...dayField(ctx) }),
    ]
    const note = recordField(ctx, { id, field: 'note', label: 'Notes', long: true, placeholder: 'Who you wrote to, what they asked for', test: 'for-note' })
    return {
      el: h('div', { class: 'pf-card pf-stack' }, h('p', { class: 'rs-dim' }, 'Only for you: none of this stands on the resume. The company is in the name of the PDF.'), h('div', { class: 'pf-pair' }, fields.map((one) => one.el)), note.el),
      paint: () => [...fields, note].forEach((one) => one.paint()),
    }
  }

  // ---- the pages ----

  function mountPreview() {
    const sheets = h('div', { class: 'rs-sheets', test: 'preview' })
    const larger = button('Larger', { class: 'pf-btn rs-larger', test: 'preview-size', icon: 'search', 'aria-pressed': 'false', onclick: () => {
      const large = !sheets.classList.contains('rs-large')
      sheets.classList.toggle('rs-large', large)
      larger.setAttribute('aria-pressed', String(large))
    } })
    const text = button('As text', { class: 'pf-btn', test: 'resume-text', icon: 'text', 'aria-haspopup': 'menu', onclick: () => openMenu(ctx, text, [
      { label: 'Copy the text', icon: 'copy', test: 'text-copy', run: () => copyText(ctx, at.id) },
      { label: 'Save as a text file', icon: 'download', test: 'text-plain', run: () => saveText(ctx, at.id, false) },
      { label: 'Save as Markdown', icon: 'download', test: 'text-md', run: () => saveText(ctx, at.id, true) },
    ]) })
    const save = button('Save as PDF', { class: 'pf-btn pf-primary', test: 'resume-pdf', icon: 'download', onclick: () => ctx.act('Save the PDF', () => savePdf(ctx, at.id)) })
    const print = button('Print', { class: 'pf-btn', test: 'resume-print', icon: 'print', onclick: () => out.print() })
    const words = h('p', { class: 'rs-dim', test: 'preview-words' })
    let drawn = null
    return {
      el: h('div', { class: 'pf-stack rs-preview' }, h('div', { class: 'rs-outs' }, save, print, text, larger), words, sheets),
      paint() {
        const sheet = pagesOf(contentOf(store, rec()))
        if (sheet === drawn) return
        drawn = sheet
        const foreign = sheet.pages.some((page) => page.foreign)
        words.textContent = count(sheet.pages.length, 'page', 'pages') + (sheet.smaller ? ', the text a little smaller to make it fit' : '') + (foreign ? '. It has letters that a small PDF cannot hold as type, so that page goes in as a picture. The words can still be searched and copied' : '') + '.'
        fill(sheets, drawSheets(sheet))
      },
    }
  }

  function next(one) {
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
    state: (one) => (store.value(one, 'archived') === true ? { word: 'In the archive', tone: 'plain' } : store.value(one, 'sent') ? { word: 'Sent ' + beenWords(store.value(one, 'sent'), todayOf(ctx)), tone: 'good' } : null),
    facts: (one) => [{ icon: 'folder', text: forWhom(store, one) }].filter((fact) => fact.text),
    next,
    tabs: [
      { id: 'content', label: 'What is on it', state: () => null, mount: mountContent },
      { id: 'look', label: 'Look', state: (one) => ({ word: LOOKS[store.value(one, 'template')].label, tone: 'plain' }), mount: mountLook },
      { id: 'for', label: 'What it is for', state: () => null, mount: mountFor },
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
