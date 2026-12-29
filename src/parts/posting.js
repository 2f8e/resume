// A job posting as it stood on its page: read from what somebody pasted, or from the page they saved. Postings are taken down
// when the job is, and that is when somebody needs to know what they said.
//
// Pure, and it only reads: tags are looked for in the text, and what comes out is text with the marks of Markdown. Nothing of a
// page is ever built or run here, because the app that shows it can write to its own file. Every pass goes over the text once.

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '\u2013', mdash: '\u2014', lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', bull: '\u2022', middot: '\u00b7', hellip: '\u2026', euro: '\u20ac', pound: '\u00a3', copy: '\u00a9', reg: '\u00ae', trade: '\u2122', eacute: '\u00e9', egrave: '\u00e8', uuml: '\u00fc', ouml: '\u00f6', auml: '\u00e4', szlig: '\u00df', ntilde: '\u00f1', ccedil: '\u00e7', times: '\u00d7', zwnj: '', zwj: '', shy: '' }
export const unescape = (text) => text.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,8}));/gi, (all, dec, hex, name) => {
  if (name) return Object.hasOwn(NAMED, name) ? NAMED[name] : Object.hasOwn(NAMED, name.toLowerCase()) ? NAMED[name.toLowerCase()] : all
  const code = dec ? Number(dec) : parseInt(hex, 16)
  return code >= 32 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : ' '
})

const COMMENT = '<' + '!--'
/** The next tag from `from` on: { name, close, attrs, start, end }, or null. A comment is stepped over. */
function tagFrom(html, from) {
  for (let at = html.indexOf('<', from); at >= 0; at = html.indexOf('<', at)) {
    if (html.startsWith(COMMENT, at)) {
      const end = html.indexOf('--' + '>', at + 4)
      if (end < 0) return null
      at = end + 3
      continue
    }
    const m = /^<(\/?)([a-z][a-z0-9-]*)/i.exec(html.slice(at, at + 40))
    if (!m) {
      at++
      continue
    }
    // the end of the tag: a ">" that stands in no quotes
    let end = at + m[0].length
    for (let quote = ''; end < html.length; end++) {
      const c = html[end]
      if (quote) quote = c === quote ? '' : quote
      else if (c === '"' || c === "'") quote = c
      else if (c === '>') break
    }
    return { name: m[2].toLowerCase(), close: m[1] === '/', attrs: html.slice(at + m[0].length, end), start: at, end: Math.min(html.length, end + 1) }
  }
  return null
}
const attr = (attrs, name) => {
  const m = new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'>]+))', 'i').exec(attrs.slice(0, 4000))
  return m ? unescape(m[1] ?? m[2] ?? m[3]).trim() : ''
}

// What is no part of a posting: how the page is made, and what stands around it
const SILENT = new Set(['script', 'style', 'noscript', 'template', 'svg', 'head', 'iframe', 'object', 'select', 'textarea', 'button', 'nav', 'footer', 'form', 'dialog', 'video', 'audio', 'canvas'])
const BLOCK = new Set(['p', 'div', 'section', 'article', 'main', 'header', 'aside', 'ul', 'ol', 'table', 'tr', 'blockquote', 'dl', 'dt', 'dd', 'figure', 'address', 'details', 'summary', 'hr', 'pre'])
const INLINE = new Set(['html', 'body', 'br', 'li', 'b', 'strong', 'i', 'em', 'a', 'span', 'h1', 'h2', 'h3', 'h4', 'td', 'meta', 'link', 'title'])
const web = (address) => (/^https?:\/\/[^\s<>"`\\]+$/i.test(address) ? address : '')

/** HTML as text with the marks of Markdown: headings, lists, bold, links. `all`: also what is usually around a posting. */
export function plainOf(html, all = false) {
  const done = [] // the lines that are finished. Only the last one is worked on: looking back over all of it would take for ever
  let line = ''
  let empty = 0 // how many line ends are to come before the next words
  let mark = '' // what the line in the making begins with
  let at = 0
  let bold = 0
  let boldAt = null
  const lists = [] // the open lists: { n } for a numbered one
  const links = []
  const endless = new Set() // names of tags that have no end from here on
  const here = () => ({ row: done.length, col: line.length })
  const end = (n) => {
    if (line.trim()) {
      done.push(line.trimEnd().replace(/^(#+ )\*\*([^*]+)\*\*$/, '$1$2')) // a heading is bold already
      empty = 0
    }
    line = ''
    if (done.length) empty = Math.max(empty, n)
  }
  const say = (raw) => {
    const text = unescape(raw).replace(/[\s\u200b\ufeff]+/g, ' ')
    if (line.length > 8000) end(1) // nobody writes a paragraph like that, and each word would cost its whole length
    if (line) line += line.endsWith(' ') ? text.trimStart() : text
    else if (text.trim()) {
      if (empty > 1) done.push('')
      empty = 0
      line = mark + text.trimStart()
      mark = ''
    }
  }
  /** Marks around the words since `from`. Never across the end of a line, nor around the dot of a list. */
  const wrapped = (from, before, after) => {
    if (from.row !== done.length || line.length - from.col > 500) return // so much is no link
    const lead = /^ *(?:- |\d+\. |#+ )?/.exec(line)[0].length
    const start = Math.max(from.col, from.col === 0 ? lead : 0)
    const said = line.slice(start)
    if (!said.trim()) return
    line = line.slice(0, start) + /^ */.exec(said)[0] + before + said.trim() + after + (said.endsWith(' ') ? ' ' : '')
  }
  while (at < html.length) {
    const tag = tagFrom(html, at)
    // a comment may stand before the tag: what is said is what stands outside of it
    say(html.slice(at, tag ? tag.start : html.length).split(COMMENT).map((part, i) => (i ? (part.includes('--' + '>') ? part.slice(part.indexOf('--' + '>') + 3) : '') : part)).join(''))
    if (!tag) break
    at = tag.end
    const { name, close } = tag
    if (!close && SILENT.has(name) && !(all && ['nav', 'footer', 'form', 'button', 'head'].includes(name))) {
      // to its own end. One that has none is passed over alone
      if (tag.attrs.trimEnd().endsWith('/') || endless.has(name)) continue
      const over = new RegExp('</' + name + '\\s*>', 'gi')
      over.lastIndex = at
      const m = over.exec(html)
      if (m) at = m.index + m[0].length
      else endless.add(name)
    } else if (name === 'br') end(1)
    else if (/^h[1-6]$/.test(name)) {
      end(2)
      mark = close ? '' : '#'.repeat(Math.min(4, Math.max(2, Number(name[1])))) + ' '
    } else if (name === 'ul' || name === 'ol') {
      if (close) lists.pop()
      end(lists.length ? 1 : 2)
      if (!close) lists.push({ n: name === 'ol' ? 1 : 0 })
      mark = ''
    } else if (name === 'li') {
      end(1)
      const list = lists[lists.length - 1] || { n: 0 }
      mark = close ? '' : '  '.repeat(Math.max(0, Math.min(4, lists.length - 1))) + (list.n ? list.n++ + '. ' : '- ')
    } else if (name === 'b' || name === 'strong') {
      if (!close) {
        if (bold++ === 0) boldAt = here()
      } else if (bold > 0 && --bold === 0) wrapped(boldAt, '**', '**')
    } else if (name === 'a') {
      if (!close) links.push({ from: here(), to: web(attr(tag.attrs, 'href')) })
      else {
        const link = links.pop()
        if (link && link.to) wrapped(link.from, '[', '](' + link.to.replace(/\(/g, '%28').replace(/\)/g, '%29') + ')')
      }
    } else if (name === 'td' || name === 'th') say(' ')
    else if (BLOCK.has(name)) end(lists.length ? 1 : 2)
  }
  end(0)
  return done.join('\n').trim()
}

// ---- what a page says to search engines about the job on it (schema.org, JobPosting) ----

const str = (value) => (typeof value === 'string' ? unescape(value).replace(/\s+/g, ' ').trim() : '')
const first = (value) => (Array.isArray(value) ? value[0] : value)
const isJob = (one) => one && typeof one === 'object' && [].concat(one['@type']).includes('JobPosting')
/** Once over the page for all that is looked for in it: { job, metas, canonical, title, starts, known }. */
function lookOver(html) {
  const found = { job: null, metas: {}, canonical: '', title: '', starts: {}, known: false }
  let endless = false
  for (let tag = tagFrom(html, 0); tag; tag = tagFrom(html, tag.end)) {
    const { name, close, attrs } = tag
    found.known = found.known || ((BLOCK.has(name) || SILENT.has(name) || INLINE.has(name)) && /^(?:[\s/]|$)/.test(attrs.slice(0, 1)))
    if (close) continue
    if (name === 'meta') {
      const about = attr(attrs, 'property') || attr(attrs, 'name')
      if (about && !Object.hasOwn(found.metas, about)) found.metas[about] = attr(attrs, 'content')
    } else if (name === 'link' && !found.canonical && /canonical/i.test(attrs.slice(0, 200))) found.canonical = attr(attrs, 'href')
    else if (name === 'title' && !found.title) found.title = str(html.slice(tag.end, tag.end + 400).split('<')[0])
    else if (['main', 'article', 'body'].includes(name) && !(name in found.starts)) found.starts[name] = tag.end
    else if (name === 'script' && !endless) {
      const to = html.indexOf('</' + 'script', tag.end)
      if (to < 0) {
        endless = true
        continue
      }
      if (!found.job && /ld\+json/i.test(attrs.slice(0, 400))) found.job = jobIn(html.slice(tag.end, to))
      tag.end = to
    }
  }
  return found
}
function jobIn(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    return null // a page that is wrong about itself is read like any other
  }
  return [].concat(data).flatMap((one) => [one, ...[].concat((one && one['@graph']) || [])]).find(isJob) || null
}
const PER = { HOUR: 'an hour', DAY: 'a day', WEEK: 'a week', MONTH: 'a month', YEAR: 'a year' }
function payOf(job) {
  const pay = first(job.baseSalary)
  if (!pay || typeof pay !== 'object') return ''
  const value = pay.value && typeof pay.value === 'object' ? first(pay.value) : { value: pay.value }
  const shown = (n) => (Number(n) > 0 ? String(Math.round(Number(n) * 100) / 100).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '')
  const [low, high] = [shown(value.minValue), shown(value.maxValue)]
  const amount = low && high && low !== high ? low + ' \u2013 ' + high : low || high || shown(value.value)
  return amount ? [amount, str(pay.currency || value.currency), PER[str(value.unitText).toUpperCase()] || ''].filter(Boolean).join(' ') : ''
}
function placeOf(job) {
  const far = str(first(job.jobLocationType)).toUpperCase() === 'TELECOMMUTE' ? 'Remote' : ''
  const places = [].concat(job.jobLocation || []).slice(0, 3).map((one) => {
    const address = one && one.address
    return typeof address === 'string' ? str(address) : address && typeof address === 'object' ? [address.addressLocality, address.addressRegion].map(str).filter(Boolean).join(', ') : ''
  })
  return Array.from(new Set([far, ...places].filter(Boolean))).join(' \u00b7 ')
}

/** A page that was saved as one file (.mhtml): its HTML. Anything else is given back as it is. */
function unpacked(text) {
  if (!/^(?:[\w-]+:.*\r?\n(?:[ \t].*\r?\n)*)*?Content-Type:\s*multipart\/related/i.test(text.slice(0, 4000))) return text
  const head = /Content-Type:\s*text\/html[^]*?\r?\n\r?\n/i.exec(text)
  if (!head) return text
  const from = head.index + head[0].length
  const to = text.indexOf('\n------MultipartBoundary', from)
  const body = text.slice(from, to < 0 ? text.length : to)
  if (!/quoted-printable/i.test(head[0])) return body
  const bytes = body.replace(/=\r?\n/g, '').replace(/%/g, '%25').replace(/=([0-9A-F]{2})/gi, '%$1')
  try {
    return decodeURIComponent(bytes)
  } catch {
    return body
  }
}

const LONGEST = 3e6 // letters of a page that are looked at
const ENOUGH = 200 // letters: less than this is no posting
/**
 * What somebody pasted or saved → { text, role, company, place, pay, link, posted }, each '' when the page does not say it.
 * `source` is HTML, a page saved as one file, or plain text.
 */
export function readPosting(source) {
  const html = unpacked(String(source || '').slice(0, LONGEST).replace(/\u0000/g, ''))
  const none = { text: '', role: '', company: '', place: '', pay: '', link: '', posted: '' }
  const { job, metas, canonical, title, starts, known } = lookOver(html)
  if (!known) return { ...none, text: html.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim() } // no page, or a "<" in a text
  const saved = /saved from url=\(\d+\)(https?:\/\/[^\s>]+)/i.exec(html.slice(0, 2000)) // Chrome and Edge write it into what they save
  const link = web(saved ? saved[1] : '') || web(canonical) || web(metas['og:url'] || '')
  if (job) {
    const told = typeof job.description === 'string' ? job.description : ''
    // some pages escape the description twice
    const text = plainOf(/&lt;\/?(?:p|br|ul|li|div|strong|h\d)\b/i.test(told) ? unescape(told) : told)
    const by = first(job.hiringOrganization)
    const posted = /^\d{4}-\d\d-\d\d/.exec(str(job.datePosted))
    if (text) return { text, role: str(job.title), company: str(by && typeof by === 'object' ? by.name : by), place: placeOf(job), pay: payOf(job), link: link || web(str(job.url)), posted: posted ? posted[0] : '' }
  }
  const part = (name) => {
    if (!(name in starts)) return ''
    const to = html.lastIndexOf('</' + name)
    return html.slice(starts[name], to > starts[name] ? to : html.length)
  }
  const text = ['main', 'article', 'body'].map((name) => plainOf(part(name))).find((one) => one.length >= ENOUGH) || plainOf(html) || plainOf(html, true)
  const role = metas['og:title'] || ''
  // "Job Application for Night baker at Corner Bread": what stands behind the role is the company
  const at = role ? title.indexOf(role + ' at ') : -1
  return { ...none, text, role, company: at < 0 ? '' : title.slice(at + role.length + 4).split(/ [-|\u2013\u2014] /)[0].trim(), link }
}
