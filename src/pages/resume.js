// The page of one resume: what stands on it, ticked one by one; how it looks; what it is for; and beside all of that the
// pages as they will be printed.
import { applicationFrom, saysForWhom } from '../parts/apply-actions.js'
import { applicationsWith } from '../parts/apply-read.js'
import { layOut, LOOKS } from '../parts/resume-layout.js'
import { checkOf, fixAll, setAside } from '../parts/check.js'
import { moveSection, pin, show, showAll } from '../parts/resume-actions.js'
import { contentOf, detailsOf, entriesOf, fileName, groupsOf, inOrder, isBare, isOn, KIND, orderOf, personOf, pointsOf, reachOf, sectionName, skillsBelow, textOf, textOn, whenOf, wordingOn, wordingsOf } from '../parts/resume-read.js'
import { ACCENTS, KINDS, TEMPLATES } from '../parts/resume.js'
import { showBelow, skillsAt, tickUsed } from '../parts/skill-use.js'
import { button, fill, h, icon } from '../shell/dom.js'
import { createList } from '../shell/listpage.js'
import { pickButton } from '../shell/picker.js'
import { emptyBox, recordCheck, recordField } from '../shell/pieces.js'
import { recordPage } from '../shell/recordpage.js'
import { createRows, keepPlace } from '../shell/rows.js'
import { drawSheet } from '../shell/sheet.js'
import { askButton } from './ai-ask.js'
import { helpPoint } from './ai-help.js'
import { applicationRow, newApplication } from './apply-make.js'
import { choiceField, count, tick, todayOf } from './common.js'
import { newEntry, newSkill, newSummary } from './make.js'
import { pagesOf, printer, savePdf, sheetView, textButton } from './resume-out.js'
import { forWhom, resumeMenu } from './resumes.js'
import { openWordings, postingFor } from './wordings.js'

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
    const pointRow = ({ id: one }) => {
      const box = tick(ctx, { test: 'pick-point', id: one, read: () => ({ on: isOn(store, rec(), store.get(one)), label: plain(textOn(store, rec(), store.get(one))), line: wordingOn(store, rec(), store.get(one)) ? 'Worded for this resume' : '' }), set: (on) => put(one, on) })
      const other = button('', { class: 'pf-icon-btn', test: 'pick-wording', id: one, icon: 'text', label: 'Say it in another way', onclick: () => openWordings(ctx, one, { resume: at.id }) })
      return { el: h('li', { class: 'rs-tick-row' }, box.el, other), paint() {
        box.paint()
        const n = wordingsOf(store, one).length
        other.hidden = ctx.frozen() || !isOn(store, rec(), store.get(one))
        other.title = n ? 'Choose among ' + (n + 1) + ' wordings' : 'Say it in another way on this resume'
      } }
    }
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
      const top = button('', { class: 'pf-icon-btn rs-pin', test: 'pick-pin', icon: 'up', label: 'Keep it above the others', 'aria-pressed': 'false', onclick: () => ctx.act('Keep it on top', () => pin(store, at.id, one, !pinned())) })
      const pinned = () => (store.value(rec(), 'first') || []).includes(one)
      const pointList = h('ul', { class: 'rs-ticks', test: 'pick-points' })
      const detailList = h('ul', { class: 'rs-ticks rs-ticks-wide', test: 'pick-details' })
      const pointHead = h('div', { class: 'rs-under-head' }, h('span', null, 'Bullet points'), some.el)
      const detailHead = h('div', { class: 'rs-under-head' }, h('span', null, 'Details'))
      // the skills that were used there, while the resume shows them
      const skillList = h('ul', { class: 'rs-chips', test: 'pick-below' })
      const usedHead = h('div', { class: 'rs-under-head' }, h('span', null, 'Skills used there'))
      const chips = new Map() // skill → its tick here
      const chip = (skill) => {
        if (!chips.has(skill)) {
          const own = tick(ctx, { test: 'pick-below-skill', id: skill, read: () => ({ on: skillsBelow(store, rec(), now()).some((each) => each.id === skill), label: store.value(store.get(skill), 'name') }), set: (on) => ctx.act('Show skill', () => showBelow(store, at.id, one, skill, on)) })
          chips.set(skill, { el: h('li', { class: 'rs-chip' }, own.el), paint: own.paint })
        }
        const made = chips.get(skill)
        made.paint()
        return made.el
      }
      const inside = h('div', { class: 'rs-under' }, pointHead, pointList, detailHead, detailList, usedHead, skillList)
      return { el: h('li', { class: 'rs-entry', test: 'pick-row', id: one }, h('div', { class: 'rs-tick-row' }, box.el, top, open), inside), paint() {
        box.paint()
        top.hidden = ctx.frozen() || !isOn(store, rec(), now()) || entriesOf(store, store.value(now(), 'kind')).filter((each) => isOn(store, rec(), each)).length < 2
        top.setAttribute('aria-pressed', String(pinned()))
        top.title = pinned() ? 'It stands on top. Press to put it back by its date' : 'Keep it above the others'
        const [p, d] = [points(), details()]
        const u = skillsBelow(store, rec(), now(), true)
        inside.hidden = !isOn(store, rec(), now()) || p.length + d.length + u.length === 0
        if (inside.hidden) return
        pointHead.hidden = p.length === 0
        detailHead.hidden = d.length === 0
        some.paint()
        rows.arrange(pointList, p.map((each) => rows.of(each, pointRow)))
        rows.arrange(detailList, d.map((each) => rows.of(each, detailRow)))
        usedHead.hidden = skillList.hidden = u.length === 0
        rows.arrange(skillList, u.map((each) => chip(each.id)))
      } }
    }
    const kinds = KINDS.map((kind) => {
      const list = h('ul', { class: 'rs-entries' })
      const read = () => entriesOf(store, kind)
      const some = allNone(read, 'pick-' + kind)
      const el = h('section', { class: 'pf-card', test: 'pick-kind-' + kind }, h('header', { class: 'rs-part-head' }, h('h2', null, KIND[kind].section), some.el), list)
      return { el, paint() {
        const entries = inOrder(store, rec(), kind)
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
    const only = button('Only those of the jobs on it', { class: 'pf-btn', test: 'pick-skills-used', icon: 'check', onclick: () => ctx.act('Choose skills', () => {
      tickUsed(store, at.id)
      ctx.sayUndo(count(store.value(rec(), 'skills').length, 'skill', 'skills') + ' in the section', 'skills')
    }) })
    const section = tick(ctx, { test: 'resume-skill-section', strong: true, read: () => ({ on: store.value(rec(), 'noSkills') !== true, label: 'Show a section with skills', line: 'Any you tick here, whether you used them at a job or learned them elsewhere.' }), set: (on) => set(on ? 'Show skills' : 'Leave out skills', { noSkills: on ? null : true }) })
    const below = tick(ctx, { test: 'resume-job-skills', strong: true, read: () => ({ on: store.value(rec(), 'jobSkills') === true, label: 'Show below each job the skills you used there', line: 'Those you linked to it, whatever the section has. Untick single ones at the job, above.' }), set: (on) => set(on ? 'Show skills of jobs' : 'Leave out skills of jobs', { jobSkills: on }) })
    const linked = h('section', { class: 'pf-card', test: 'pick-skills-linked' }, h('h2', null, 'Skills below each job'), below.el, h('p', { class: 'rs-dim rs-below-none' }, 'No skill is linked to a job on this resume yet. ', h('button', { type: 'button', class: 'rs-link', test: 'pick-to-skills', onclick: () => ctx.go('history/skills') }, 'Link them')))
    const skills = h('section', { class: 'pf-card' }, h('header', { class: 'rs-part-head' }, h('h2', null, 'Skills section'), skillHead.el), section.el, skillBox, h('div', { class: 'rs-hint' }, only))
    const grows = recordCheck(ctx, { id, field: 'grows', label: 'Put on this resume whatever I add from now on', test: 'resume-grows' })
    const addMore = h('div', { class: 'pf-none-actions rs-start' }, button('New job', { class: 'pf-btn', test: 'pick-new-job', icon: 'plus', onclick: () => newEntry(ctx) }), button('New skills', { class: 'pf-btn', test: 'pick-new-skill', icon: 'plus', onclick: () => newSkill(ctx) }))
    const el = h('div', { class: 'pf-stack' },
      h('section', { class: 'pf-card pf-stack' }, headline.el, h('div', { class: 'rs-summary' }, summary.el, write), h('div', null, h('div', { class: 'rs-under-head' }, h('span', null, 'How they reach you'), reachHead.el), reach, noReach)),
      kinds.map((one) => one.el), linked, skills, addMore, grows.el)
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
      const used = entriesOf(store).some((one) => isOn(store, rec(), one) && skillsAt(store, one).length > 0)
      below.paint()
      below.el.hidden = !used
      linked.querySelector('.rs-below-none').hidden = used
      linked.hidden = named.length === 0 || entriesOf(store).length === 0
      section.paint()
      const open = store.value(rec(), 'noSkills') !== true
      skillBox.hidden = !open
      skillHead.el.hidden = skillHead.el.hidden || !open
      only.hidden = ctx.frozen() || !used || !open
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
    const oneOrg = recordCheck(ctx, { id, field: 'oneOrg', label: 'Name a company once when you had several roles there', test: 'look-one-org' })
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
        h('section', { class: 'pf-card pf-stack' }, h('div', { class: 'pf-field' }, h('span', { class: 'pf-field-label' }, 'Colour'), h('div', { class: 'rs-inks', role: 'group', 'aria-label': 'Colour' }, inks)), choices.map((one) => one.el), days.el, oneOrg.el, places.el),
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
        oneOrg.paint()
        oneOrg.el.hidden = store.value(rec(), 'oneOrg') !== true && !content.sections.some((one) => one.entries && one.entries.some((each, i) => i > 0 && each.org && each.org === one.entries[i - 1].org))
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

  // ---- what could be better ----

  const checkNow = () => checkOf(store, rec(), { pages: pagesOf(contentOf(store, rec())).pages.length, today: todayOf(ctx) })
  const fixable = (found) => found.filter((one) => one.fix || one.all)
  function mountCheck() {
    const list = h('ul', { class: 'rs-findings', test: 'findings' })
    const all = button('Correct all', { class: 'pf-btn', test: 'check-fix-all', icon: 'check', onclick: () => ctx.act('Correct bullet points', () => {
      const n = fixAll(store, fixable(checkNow()))
      ctx.sayUndo(count(n, 'bullet point', 'bullet points') + ' corrected, on every resume they stand on', 'check')
    }) })
    const words = h('p', { class: 'rs-dim', test: 'check-words' })
    const none = emptyBox({ title: 'Nothing to say', text: 'No slip in the tense, no list of tools, no gap, no name written wrong. What it cannot know: whether it is true, and whether it fits this job.' })
    let drawn = ''
    const row = (one) => {
      const point = one.point && store.get(one.point)
      const entry = one.entry && store.get(one.entry)
      return h('li', { class: 'rs-finding', test: 'finding', 'data-kind': one.kind, id: one.key },
        h('div', { class: 'rs-finding-words' }, h('p', null, one.say), (point || entry) && h('p', { class: 'rs-quote' }, (entry ? store.value(entry, 'org') || store.value(entry, 'title') : '') + (point ? ': \u201c' + textOn(store, rec(), point).replace(/\*\*|__/g, '') + '\u201d' : ''))),
        !ctx.frozen() && h('div', { class: 'rs-finding-do' },
          (one.fix || one.all) && button('Correct it', { class: 'pf-btn', test: 'finding-fix', icon: 'check', onclick: () => ctx.act('Correct bullet point', () => {
            fixAll(store, [one])
            ctx.sayUndo('Corrected', 'check')
          }) }),
          one.off && button('Take it off this resume', { class: 'pf-btn', test: 'finding-off', icon: 'minus', onclick: () => ctx.act('Take it off the resume', () => {
            show(store, at.id, store.get(one.point), false)
            ctx.sayUndo('Off this resume. It stays with the job', 'check')
          }) }),
          point && !one.fix && !one.off && askButton('Better wording\u2026', 'finding-ai', () => helpPoint(ctx, one.point, { resume: at.id, ...postingFor(ctx, at.id) })),
          entry && button('Go there', { class: 'pf-btn pf-quiet', test: 'finding-go', onclick: () => ctx.go('entry/' + one.entry) }),
          button('Fine as it is', { class: 'pf-btn pf-quiet', test: 'finding-fine', onclick: () => ctx.act('Fine as it is', () => {
            setAside(store, at.id, one.key)
            ctx.sayUndo('Put aside for this resume', 'check')
          }) })))
    }
    return { el: h('div', { class: 'pf-stack' }, h('div', { class: 'rs-part-head' }, words, all), list, none), paint() {
      const found = checkNow()
      const fixes = fixable(found)
      words.textContent = found.length ? 'What somebody who reads many resumes would notice. Each can be wrong: then put it aside.' : ''
      all.hidden = fixes.length < 2 || ctx.frozen()
      all.querySelector('span').textContent = 'Correct all ' + fixes.length + ' that are clear'
      none.hidden = found.length > 0
      const key = JSON.stringify([found, ctx.frozen()])
      if (key === drawn) return
      drawn = key
      const had = list.contains(document.activeElement) ? Array.from(list.children).findIndex((el) => el.contains(document.activeElement)) : -1
      fill(list, found.map(row))
      if (had >= 0 && list.children.length) list.children[Math.min(had, list.children.length - 1)].querySelector('button').focus()
    } }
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
      return { content, what: 'resume', plain: textOf(content), md: textOf(content, true), name: fileName(store) }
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
      { id: 'check', label: 'Check', state: () => {
        const n = checkNow().length
        return n ? { word: String(n), tone: 'warn' } : { word: 'Good', tone: 'good' }
      }, mount: mountCheck },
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
