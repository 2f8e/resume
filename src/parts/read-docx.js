// The words of a Word file, paragraph by paragraph, for reading in an old resume. Pure, but for unpacking. The XML is read as text,
// in one pass, and nothing of it is ever built.
import { unescape } from './posting.js'
import { filesIn } from './zip.js'

const LONGEST = 20e6
const attr = (tag, name) => {
  const m = new RegExp('\\b' + name + '="([^"]*)"').exec(tag)
  return m ? unescape(m[1]) : ''
}
/** → { lines: [{ text, bold, bullet, head }], links }, as readPdf() gives them. `head`: it is a heading there. */
export async function readDocx(bytes) {
  const files = filesIn(bytes, { most: LONGEST })
  const body = files.find((one) => one.name === 'word/document.xml')
  if (!body) throw new Error('it is no Word file. An old one, .doc, has to be saved as .docx first')
  const xml = await body.text()
  const rels = files.find((one) => one.name === 'word/_rels/document.xml.rels')
  const links = rels ? Array.from((await rels.text()).matchAll(/<Relationship\b[^>]*>/g), ([tag]) => (/TargetMode="External"/.test(tag) ? attr(tag, 'Target') : '')).filter(Boolean) : []
  const lines = []
  let now = null
  let bold = false
  let taking = false
  let skip = 0 // inside what is not shown: deleted text, the plain copy of a drawing
  const begin = () => (now = { text: '', bold: 0, bullet: false, head: false })
  const end = () => {
    if (now) for (const text of now.text.split('\n')) if (text.trim()) lines.push({ text: text.replace(/[ \u00a0]+/g, ' ').trim(), bold: now.bold > now.text.length * 0.6, bullet: now.bullet, head: now.head })
    now = null
  }
  const tags = /<(\/?)([\w:]+)([^>]*?)(\/?)>/g
  let from = 0
  for (let m = tags.exec(xml); m; m = tags.exec(xml)) {
    const [, close, name, more, alone] = m
    if (taking && now && !skip) {
      const text = unescape(xml.slice(from, m.index))
      now.text += text
      if (bold) now.bold += text.length
    }
    taking = false
    from = tags.lastIndex
    if (name === 'w:del' || name === 'mc:Fallback') skip += alone ? 0 : close ? -1 : 1
    else if (name === 'w:p') {
      if (!close) end() // a text box stands in the middle of a paragraph
      if (!close && !alone) begin()
      if (close) end()
    } else if (!now) {
      if (name === 'w:t' && !close) begin()
    } else if (name === 'w:pStyle') {
      now.head = /^(heading|title|berschrift)/i.test(attr(more, 'w:val')) || /heading/i.test(attr(more, 'w:val'))
      if (/bullet|list/i.test(attr(more, 'w:val'))) now.bullet = true
    } else if (name === 'w:numPr') now.bullet = true
    else if (name === 'w:r' || name === 'w:rPr') {
      if (name === 'w:r') bold = false
    } else if (name === 'w:b') bold = !/w:val="(0|false|none)"/.test(more)
    else if (name === 'w:tab' && !/w:pos=/.test(more) && !close) now.text += '\t'
    else if (name === 'w:br' || name === 'w:cr') now.text += '\n'
    else if (name === 'w:tc' && close) now.text += '\t'
    if (name === 'w:t') taking = !close && !alone
  }
  end()
  if (!lines.length) throw new Error('there are no words in it')
  return { lines, links }
}
