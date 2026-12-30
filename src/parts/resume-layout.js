// A resume as pages: this text here, that line there. The preview, the print and the PDF draw exactly what this gives, so
// there is one layout and not three. Pure, and it knows no record: contentOf() of resume-read.js says what stands on it.
//
// A template is an entry of STYLE. What reads a resume is often a program first: the words are text in reading order, the
// names of the sections are the usual ones, and nothing that matters is a picture or a colour alone.
import { clean, widthOf } from './pdf-fonts.js'
import { isForeign } from './pdf.js'
import { wrap } from './pdf-text.js'
import { skillWords } from './resume-read.js'

export const SIZES = Object.freeze({ letter: Object.freeze([612, 792]), a4: Object.freeze([595.28, 841.89]) }) // points
/** The accents by their names, each dark enough to be read on white and on its own tint. */
export const COLOURS = Object.freeze({ ink: '#262625', navy: '#1f3a5f', blue: '#1b5e96', teal: '#0b636b', green: '#2b6138', plum: '#663673', red: '#98262a', brown: '#70431d' })
/** The templates, as somebody chooses them. */
export const LOOKS = Object.freeze({
  classic: { label: 'Classic', line: 'Serif, centred. For law, finance, universities' },
  modern: { label: 'Modern', line: 'Clear and open, with a little colour' },
  compact: { label: 'Compact', line: 'Gets the most onto a page' },
  side: { label: 'Side column', line: 'Skills beside your experience. Application systems can mix up two columns' },
  dates: { label: 'Dates first', line: 'The years stand in a column of their own' },
})

const INK = 0.13
const SOFT = 0.36
const LINE = 0.78
const LEAST = 8.5 // no text of a resume is made smaller than this to save a page
const STEP = 0.02
export const FACTOR = { small: 0.93, normal: 1, large: 1.08 }
const LIMIT = { any: Infinity, one: 1, two: 2 }

// `edge`: at the left and right, `top`, `foot`: to the text. `body`, `name`, `line`, `title`: sizes. `lead`: the height of a line by
// its size. `head`: how a section begins. `oneLine`: company and title stand in one line. `left`: a column for the dates
export const STYLE = {
  classic: { serif: true, edge: 58, top: 50, foot: 52, body: 10.8, lead: 1.26, name: 24, line: 12, title: 11.4, head: 'under', caps: true, centre: true, gap: 13, between: 8 },
  modern: { edge: 52, top: 54, foot: 50, body: 9.8, lead: 1.4, name: 26, line: 12.5, title: 12.4, head: 'plain', band: 9, colourOrg: true, gap: 16, between: 9 },
  compact: { edge: 40, top: 36, foot: 38, body: 9, lead: 1.28, name: 18, line: 10, title: 9.6, head: 'beside', caps: true, oneLine: true, gap: 9, between: 5 },
  side: { edge: 40, top: 46, foot: 46, body: 9.6, lead: 1.38, name: 25, line: 12, title: 12, head: 'plain', panel: 186, colourOrg: true, gap: 15, between: 9 },
  dates: { edge: 50, top: 50, foot: 48, body: 9.8, lead: 1.38, name: 24, line: 12, title: 11.6, head: 'above', left: 104, gap: 14, between: 9 },
}
const ASIDE = ['skills', 'certificate'] // what the side column takes besides the ways to reach somebody

const round = (n) => Math.round(n * 100) / 100
/** A tint of a colour: `part` of it on white. */
export const tint = (hex, part) => '#' + [1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * part).toString(16).padStart(2, '0')).join('')
const held = (text) => text.replace(/ /g, '\u00a0') // it is not broken where a line ends
const flat = (text) => clean(text).replace(/\s*\n\s*/g, ' ').trim()

function draw(content, k) {
  const look = STYLE[content.template] || STYLE.classic
  const [width, height] = SIZES[content.paper] || SIZES.letter
  const colour = COLOURS[content.accent] || COLOURS.ink
  const face = look.serif ? { serif: true } : {}
  const body = look.body * k
  const small = body * 0.94
  const left = look.panel ? look.panel + 26 : look.edge
  const right = width - look.edge
  const bottom = height - look.foot
  const pages = []
  const pageAt = (i) => {
    while (pages.length <= i) pages.push({ main: [], side: [] })
    return pages[i]
  }

  // ---- drawing: `on` is the list of a page that is drawn on ----

  const put = (on, runs, x, base, size, ink = { gray: INK }) => {
    for (const run of runs) {
      if (!run.text) continue
      const own = run.color ? { gray: INK, color: run.color } : run.gray !== undefined ? { gray: run.gray } : ink
      on.push({ text: run.text.replace(/\u00a0/g, ' '), x: round(x + run.x), y: round(base), w: round(run.w), size: round(size), gray: INK, ...own, bold: !!run.bold, italic: !!run.italic, ...face, ...(run.link ? { link: run.link } : {}) })
    }
  }
  const rule = (on, x, y, w, thick, ink) => on.push({ rule: true, x: round(x), y: round(y), w: round(w), thick, gray: LINE, ...ink })
  const wide = (runs) => runs.reduce((sum, run) => sum + run.w, 0)
  const lines = (text, w, size, style = {}, plain = false) => wrap(text, w, size, { ...face, links: true, ...style }, plain)

  // ---- pieces: { h, before, keep, draw(on, y) }, one below the other. `keep`: it stays with the next one ----

  /** Lines of text at `x`, `w` wide. `mark`: a dot before the first. A line never stands alone on its page. */
  function para(text, { x, w, size = body, style, ink, before = 0, keep = false, mark, end, plain, centre }) {
    const all = lines(text, w - (end ? wide(end) + 14 : 0), size, style, plain)
    return all.map((line, i) => ({
      h: size * look.lead,
      before: i === 0 ? before : 0,
      keep: keep || (all.length > 1 && (i === 0 || i === all.length - 2)),
      draw(on, y) {
        const base = y + size * (look.lead + 0.62) / 2
        if (i === 0 && mark) put(on, lines('\u2022', 20, size, {}, true)[0], x - 11 * k, base, size, ink)
        put(on, line, centre ? x + (w - wide(line)) / 2 : x, base, size, ink)
        if (i === 0 && end) put(on, end, x + w - wide(end), base, end.size || size, { gray: SOFT })
      },
    }))
  }
  /** Several paragraphs of somebody's own, with an empty line or not between them. */
  function text(words, at) {
    let before = at.before || 0
    return clean(words).split('\n').flatMap((raw) => {
      if (!raw.trim()) {
        before = (at.gap || 5) * k
        return []
      }
      const point = /^\s*[-*\u2022]\s+(.*)$/.exec(raw)
      const made = para(point ? point[1] : raw.trim(), { ...at, before, ...(point ? { x: at.x + 12 * k, w: at.w - 12 * k, mark: true } : {}) })
      before = 0
      return made
    })
  }
  const endOf = (said, size = small) => said && Object.assign(lines(held(clean(said)), 400, size, {}, true)[0], { size })

  function heading(title, { x, w, first, beside, small: narrow }) {
    const size = (narrow ? look.title * 0.9 : look.title) * k
    const said = look.caps ? title.toLocaleUpperCase() : title
    const line = lines(said, w, size, { bold: true, color: colour }, true)[0]
    const base = size * 1.02
    const ink = { color: tint(colour, 0.45) }
    const above = look.head === 'above' ? 7 * k : 0
    return {
      // `beside`: what follows begins in the same line, in the column at its right
      h: beside ? above : size * 1.2 + (look.head === 'under' ? 6 : look.head === 'beside' ? 2 : 4) * k + above, before: first ? 0 : look.gap * k, keep: true,
      draw(on, y) {
        if (look.head === 'above') {
          rule(on, x, y, w, 0.8, ink)
          y += above
        }
        put(on, line, x, y + base, size)
        if (look.head === 'under') rule(on, x, y + size * 1.32, w, 0.7, ink)
        if (look.head === 'beside') rule(on, x + wide(line) + 8, y + base - size * 0.34, w - wide(line) - 8, 0.6, ink)
      },
    }
  }

  function entry(one, { x, w, first, narrow }) {
    const column = look.left && !narrow ? look.left : 0
    const [ax, aw] = [x + column, w - column]
    const org = { text: flat(one.org), ...(look.colourOrg ? { color: colour } : { italic: !!look.serif }) }
    const web = one.web && { text: flat(one.web.text), link: one.web.link, gray: SOFT }
    const dot = { text: '  \u00b7  ', gray: SOFT }
    const joined = (runs) => runs.filter((run) => run && run.text).flatMap((run, i) => (i ? [dot, run] : [run]))
    const title = [{ text: flat(one.title), bold: true }]
    const place = column || narrow || look.oneLine ? '' : flat(one.place)
    const second = look.oneLine && !narrow ? [] : joined([org, web, narrow && { text: flat(one.place), gray: SOFT }])
    if (look.oneLine && !narrow) title.push(...(one.org ? [{ text: ', ' }, { ...org, italic: true }] : []), ...(web ? [dot, web] : []))
    const end = column || narrow ? null : endOf([look.oneLine && one.place, one.when].filter(Boolean).map(flat).join('  \u00b7  '))
    const about = one.about.trim() ? text(one.about, { x: ax, w: aw, before: 2 * k }) : []
    const points = one.points.flatMap((said) => para(flat(said), { x: ax + 12 * k, w: aw - 12 * k, mark: true, before: 1.6 * k }))
    const details = one.details.length ? para(one.details.flatMap((detail, i) => [...(i ? [dot] : []), { text: flat(detail.label) + (detail.value ? ':' : ''), bold: true }, ...(detail.value ? [{ text: ' ' + flat(detail.value) }] : [])]), { x: ax, w: aw, size: small, ink: { gray: SOFT }, before: 2.4 * k }) : []
    const rest = [...about, ...points, ...details]
    const more = narrow && one.when ? para(flat(one.when), { x: ax, w: aw, size: small, ink: { gray: SOFT }, plain: true, keep: rest.length > 0 }) : []
    const under = second.length || place ? para(second.length ? second : ' ', { x: ax, w: aw, end: endOf(place), keep: rest.length + more.length > 0 }) : []
    const top = para(title, { x: ax, w: aw, end, keep: rest.length + under.length + more.length > 0, before: first ? 0 : look.between * k })
    if (column) {
      const said = [one.when, one.place].filter(Boolean).map(flat).flatMap((words, i) => lines(words, column - 14, small, {}, true).map((line) => ({ line, first: i === 0 })))
      const all = [...top, ...under, ...rest]
      // the column at the left is as high as the first lines beside it, or makes the last of them higher
      const high = said.length * small * look.lead
      const kept = []
      let sum = 0
      for (const piece of all) {
        kept.push(piece)
        sum += piece.h + (kept.length > 1 ? piece.before : 0)
        if (sum >= high) break
      }
      kept.slice(0, -1).forEach((piece) => (piece.keep = true))
      if (sum < high) kept[kept.length - 1].h += high - sum
      const { draw: usual } = all[0]
      all[0].draw = (on, y) => {
        said.forEach(({ line }, i) => put(on, line, x, y + body * (look.lead + 0.62) / 2 + i * small * look.lead, small, { gray: SOFT }))
        usual(on, y)
      }
      return all
    }
    return [...top, ...under, ...more, ...rest]
  }

  function section(one, at) {
    const { x, w, narrow } = at
    const column = narrow ? 0 : look.left || 0
    const out = [heading(one.title, { ...at, beside: one.kind === 'text' && column > 0 })]
    if (one.kind === 'text') out.push(...text(one.text, { x: x + column, w: w - column }))
    else if (one.kind === 'skills') {
      one.groups.forEach((group, i) => {
        const items = flat(skillWords(group.items))
        const name = flat(group.name)
        const before = i ? (narrow ? 6 : 2) * k : 0
        if (narrow) {
          if (name) out.push(...para(name, { x, w, before, plain: true, style: { bold: true }, keep: true }))
          out.push(...para(items, { x, w, plain: true, before: name ? 0 : before }))
        } else if (look.left) {
          const names = name ? lines(name, look.left - 14, body, { bold: true }, true) : []
          const made = para(items, { x: x + look.left, w: w - look.left, before, plain: true })
          made.slice(0, Math.max(1, names.length)).forEach((piece, n, some) => (piece.keep = n < some.length - 1))
          const high = names.length * body * look.lead - made.slice(0, names.length).reduce((sum, piece) => sum + piece.h, 0)
          if (high > 0) made[made.length - 1].h += high
          const { draw: usual } = made[0]
          made[0].draw = (on, y) => {
            names.forEach((line, n) => put(on, line, x, y + body * (look.lead + 0.62) / 2 + n * body * look.lead, body))
            usual(on, y)
          }
          out.push(...made)
        } else out.push(...para([...(name ? [{ text: name + ': ', bold: true }] : []), { text: items }], { x, w, before }))
      })
    } else one.entries.forEach((each, i) => out.push(...entry(each, { x, w, narrow, first: i === 0 })))
    return out
  }

  /** The ways to reach somebody, as many in a line as fit, each whole. */
  function reach(x, w) {
    if (!content.contacts.length) return []
    const gap = '   \u00b7   '
    const each = content.contacts.map((one) => lines([{ text: held(flat(one.text)), link: one.link || undefined }], w, body, {}, true)).map((all) => ({ all, w: wide(all[0]) }))
    const between = widthOf(gap, body, face)
    const rows = []
    for (const one of each) {
      const last = rows[rows.length - 1]
      if (one.all.length > 1) for (const line of one.all) rows.push({ parts: [{ all: [line], w: wide(line) }], w: Infinity, wide: wide(line) }) // too long for one line
      else if (last && last.w + between + one.w <= w) Object.assign(last, { parts: [...last.parts, one], w: last.w + between + one.w })
      else rows.push({ parts: [one], w: one.w })
    }
    return rows.map((row, i) => ({ h: body * look.lead * 1.04, before: i ? 0 : 5 * k, keep: false, draw(on, y) {
      const base = y + body * (look.lead + 0.62) / 2
      let at = look.centre ? x + (w - (row.wide || row.w)) / 2 : x
      row.parts.forEach((one, n) => {
        if (n) {
          put(on, [{ text: '\u00b7', x: (between - widthOf('\u00b7', body, face)) / 2, w: widthOf('\u00b7', body, face) }], at, base, body, { gray: SOFT })
          at += between
        }
        put(on, one.all[0], at, base, body, { gray: SOFT })
        at += one.w
      })
    } }))
  }

  /** A cover letter: the day, whom it goes to, what is written, and the name. It is read as a letter, so it is never as small as a list. */
  function letterOf({ day, to, text: written, close }, at) {
    const size = Math.max(body, 10.2 * k)
    const block = (words, before) => clean(words).split('\n').filter((line) => line.trim()).flatMap((line, i) => para(line.trim(), { ...at, size, plain: true, before: i ? 0 : before }))
    const end = [...block(close, 12 * k), ...block(content.name, 14 * k)]
    end.slice(0, -1).forEach((piece) => (piece.keep = true)) // the name never stands alone on a page
    return [...block(day, 22 * k), ...block(to, 12 * k), ...text(written, { ...at, size, gap: 9, before: 16 * k }), ...end]
  }

  function head(x, w) {
    const name = flat(content.name)
    const line = flat(content.headline)
    return [
      ...(name ? para(name, { x, w, size: look.name * k, plain: true, style: { bold: true, color: colour }, centre: look.centre }).map((piece) => ({ ...piece, h: look.name * k * 1.16 })) : []),
      ...(line ? para(line, { x, w, size: look.line * k, plain: true, ink: { gray: SOFT }, style: { italic: !!look.serif }, centre: look.centre, before: 2 * k }) : []),
      ...(look.panel ? [] : reach(x, w)),
    ]
  }

  // ---- from page to page ----

  /** Put the pieces below each other on `layer`, beginning at the top of the first page. → where the last one ends: { page, y } */
  function flow(pieces, layer) {
    let page = 0
    let y = look.top
    const room = bottom - look.top
    pieces.forEach((one, i) => {
      let need = one.before + one.h
      for (let n = i; pieces[n].keep && pieces[n + 1]; n++) need += pieces[n + 1].before + pieces[n + 1].h
      const fresh = y <= look.top + 0.01
      if (!fresh && (y + one.before + one.h > bottom + 0.01 || (y + need > bottom + 0.01 && need <= room))) {
        page++
        y = look.top
      } else if (!fresh) y += one.before
      one.draw(pageAt(page)[layer], y)
      y += one.h
    })
    return { page, y }
  }

  pageAt(0)
  const main = content.sections.filter((one) => !look.panel || !ASIDE.includes(one.id))
  const top = head(left, right - left)
  const ends = flow([...top, ...(content.letter ? letterOf(content.letter, { x: left, w: right - left }) : []), ...main.flatMap((one, i) => section(one, { x: left, w: right - left, first: i === 0 && top.length === 0 }))], 'main')
  if (look.panel) {
    const at = { x: 26, w: look.panel - 26 - 20, narrow: true, small: true }
    const ways = content.contacts.length ? [heading('Contact', { ...at, first: true }), ...content.contacts.flatMap((one, i) => para([{ text: flat(one.text), link: one.link || undefined }], { ...at, before: i ? 3 * k : 0 }))] : []
    const other = content.sections.filter((one) => ASIDE.includes(one.id))
    flow([...ways, ...other.flatMap((one, i) => section(one, { ...at, first: i === 0 && ways.length === 0 }))], 'side')
  }

  const name = flat(content.name)
  return {
    width, height, scale: k, page: ends.page, filled: Math.max(0, Math.min(1, (ends.y - look.top) / (bottom - look.top))),
    pages: pages.map((page, i) => {
      const ops = []
      if (look.panel) rule(ops, 0, height / 2, look.panel, height, { color: tint(colour, 0.09) })
      if (look.band && i === 0) rule(ops, 0, look.band / 2, width, look.band, { color: colour })
      ops.push(...page.main, ...page.side)
      if (pages.length > 1) {
        const line = lines([name, 'Page ' + (i + 1) + ' of ' + pages.length].filter(Boolean).join('  \u00b7  '), right - left, 8, {}, true)[0]
        put(ops, line, left + (right - left - wide(line)) / 2, height - 24, 8, { gray: SOFT })
      }
      return { ops, foreign: isForeign(ops) }
    }),
  }
}

/**
 * `content`: what contentOf() gives, or letterContent() of apply-read.js, which has a `letter`. → { width, height, pages: [{ ops, foreign }], scale, smaller, over, filled }. `smaller`: it was
 * made smaller to come out with as many pages as were asked for; `over`: that did not help. `filled`: how much of the last page
 */
export function layOut(content) {
  const usual = FACTOR[content.size] || 1
  const limit = LIMIT[content.fit] || Infinity
  const least = Math.min(usual, LEAST / (STYLE[content.template] || STYLE.classic).body)
  let made = draw(content, usual)
  for (let k = usual - STEP; made.pages.length > limit && k >= least - 1e-9; k -= STEP) made = draw(content, k)
  const over = made.pages.length > limit
  if (over) made = draw(content, usual) // smaller letters that gain nothing are only harder to read
  return { ...made, smaller: made.scale < usual, over }
}
