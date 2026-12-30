// Reading in an old resume: a PDF, a Word file, a text, or what LinkedIn hands out. What was found is looked through before anything
// is kept, and one press of Undo takes all of it back.
import { sortedByModel } from '../parts/ai-questions.js'
import { compared, readOld, readPasted, takeOver } from '../parts/import.js'
import { KIND } from '../parts/resume-read.js'
import { stretchWords } from '../parts/resume-dates.js'
import { KINDS } from '../parts/resume.js'
import { button, fill, h } from '../shell/dom.js'
import { filePick, sheetFrame } from '../shell/filesheets.js'
import { askButton } from './ai-ask.js'
import { helpSort } from './ai-help.js'
import { count, tick } from './common.js'

const LARGEST = 40e6

export function openImport(ctx) {
  const { store } = ctx
  let got = null // { draft, lines }
  let main = null
  let close = null

  function begin(pasted = '') {
    const wrong = h('p', { class: 'pf-form-failed', test: 'import-failed', role: 'alert', hidden: true })
    const fail = (err) => {
      wrong.textContent = 'This cannot be read: ' + err.message.replace(/\.$/, '') + '.'
      wrong.hidden = false
    }
    const area = h('textarea', { class: 'pf-input', test: 'import-text', rows: '6', placeholder: 'Or paste the text of it here', 'aria-label': 'The text of an old resume' })
    area.value = pasted
    const pick = filePick('Choose a file', { test: 'import-file', accept: '.pdf,.docx,.zip,.txt,.md', icon: 'upload', onFile: async (file) => {
      wrong.hidden = true
      try {
        if (file.size > LARGEST) throw new Error('it is too large')
        got = await readOld(new Uint8Array(await file.arrayBuffer()), file.name)
        if (main.isConnected) review()
      } catch (err) {
        fail(err)
      }
    } })
    fill(main,
      h('p', { class: 'pf-fs-text' }, 'Take your jobs, skills and dates out of a resume you have. You look through them before anything is kept, and nothing leaves this computer.'),
      pick, h('p', { class: 'rs-dim' }, 'A PDF, a Word file (.docx) or a text. From LinkedIn: under Settings, Data privacy, ask for a copy of your data, and choose the ZIP file they send.'),
      area, wrong,
      h('div', { class: 'pf-form-foot' }, button('Read the text', { class: 'pf-btn pf-primary', test: 'import-read', onclick: () => {
        if (!area.value.trim()) return area.focus()
        got = readPasted(area.value)
        review()
      } }), button('Cancel', { class: 'pf-btn pf-quiet', test: 'import-cancel', onclick: () => close() })))
  }

  function review() {
    const found = compared(store, got.draft)
    const off = new Set() // what is not to be taken over
    const ticks = []
    const all = [found.name, found.headline, found.summary, ...found.contacts, ...found.entries, ...found.skills].filter(Boolean)
    for (const one of all) if (one.there) off.add(one)
    const chosen = (one) => !!one && !off.has(one)
    const row = (test, label, line, those, more) => {
      const there = those.every((one) => one.there)
      const box = tick(ctx, { test, strong: test === 'import-entry', read: () => ({ on: those.some(chosen), label, line: [line, there ? 'You have this already' : ''].filter(Boolean).join(' \u00b7 ') }), set(on) {
        for (const one of those) if (on) off.delete(one)
        else off.add(one)
        paint()
      } })
      ticks.push(box)
      if (!more) return h('li', { class: 'rs-tick-row' }, box.el)
      const inside = h('div', { class: 'rs-under', hidden: true }, more)
      const look = button('', { class: 'pf-icon-btn', test: 'import-look', icon: 'eye', label: 'What it says', 'aria-expanded': 'false', onclick: () => {
        inside.hidden = !inside.hidden
        look.setAttribute('aria-expanded', String(!inside.hidden))
      } })
      return h('li', null, h('div', { class: 'rs-tick-row' }, box.el, look), inside)
    }
    const part = (title, rows) => rows.length > 0 && h('section', null, h('h3', { class: 'rs-import-head' }, title), h('ul', { class: 'rs-ticks' }, rows))
    const entry = (one) => row('import-entry', one.title || one.org || 'Without a title', [one.title && one.org, stretchWords(one.start, one.end), one.place, one.points.length ? count(one.points.length, 'bullet point', 'bullet points') : ''].filter(Boolean).join(' \u00b7 '), [one],
      one.about || one.points.length || one.details.length ? [one.about && h('p', null, one.about), one.points.length > 0 && h('ul', null, one.points.map((text) => h('li', null, text))), one.details.map((detail) => h('p', null, detail.label + ': ' + detail.value))] : null)
    const groups = Array.from(new Set(found.skills.map((one) => one.group)))
    const go = button('Take it over', { class: 'pf-btn pf-primary', test: 'import-go', icon: 'check', onclick: () => ctx.act('Read in an old resume', () => {
      const take = Object.fromEntries(Object.entries(found).map(([key, value]) => [key, Array.isArray(value) ? value.filter(chosen) : chosen(value) ? value : null]))
      takeOver(store, take)
      close()
      ctx.go(take.entries.length ? 'history/' + take.entries[0].kind : 'me')
      ctx.sayUndo(count(all.filter(chosen).length, 'thing', 'things') + ' taken over. Go through them once', 'import')
    }) })
    const paint = () => {
      ticks.forEach((one) => one.paint())
      const n = all.filter(chosen).length
      go.disabled = n === 0 || ctx.frozen()
      go.querySelector('span').textContent = n ? 'Take over ' + count(n, 'thing', 'things') : 'Nothing is ticked'
    }
    const { left } = got.draft
    fill(main,
      h('p', { class: 'pf-fs-text', test: 'import-words' }, all.length ? 'This is what was found. Untick what is wrong or what you do not want. All of it can be changed afterwards.' : 'Nothing was found that looks like a job, a school or a skill.'),
      h('div', { class: 'pf-stack rs-import', test: 'import-found' },
        part('About you', [found.name && row('import-name', found.name.value, 'Your name', [found.name]), found.headline && row('import-headline', found.headline.value, 'Headline', [found.headline]),
          ...found.contacts.map((one) => row('import-contact', one.value, '', [one])), found.summary && row('import-summary', 'Summary', found.summary.value.length > 160 ? found.summary.value.slice(0, 160) + '\u2026' : found.summary.value, [found.summary])].filter(Boolean)),
        KINDS.map((kind) => part(KIND[kind].section, found.entries.filter((one) => one.kind === kind).map(entry))),
        part('Skills', groups.map((name) => found.skills.filter((one) => one.group === name)).map((those) => row('import-skills', those[0].group || 'Without a group', those.map((one) => one.name).join(', '), those))),
        left.length > 0 && h('section', { test: 'import-left' }, h('h3', { class: 'rs-import-head' }, 'Not understood'), h('p', { class: 'rs-dim' }, 'This stays out. Copy from it what you need.'), left.slice(0, 30).map((text) => h('p', { class: 'rs-quote' }, text)))),
      h('div', { class: 'pf-form-foot rs-import-foot' }, go,
        got.lines && askButton('Sort it with a model\u2026', 'import-ai', () => helpSort(ctx, got, (value) => {
          got = { ...got, draft: sortedByModel(value, got.draft) }
          if (main.isConnected) review()
        })),
        button('Another one', { class: 'pf-btn pf-quiet', test: 'import-again', onclick: () => begin() }), button('Cancel', { class: 'pf-btn pf-quiet', test: 'import-cancel', onclick: () => close() })))
    paint()
    go.focus()
  }

  return ctx.layers.sheet((body, shut) => {
    close = shut
    main = sheetFrame(body, shut, 'Read in an old resume')
    begin()
  }, { test: 'import', label: 'Read in an old resume', size: 'wide', focus: '[data-test="import-file"]' })
}
