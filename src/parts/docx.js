// A resume or a letter as a Word file (docs/app/SPEC.md, "Pages"). Some companies and most recruiters want one: they put their own
// head on it, or a program reads it. Pure. It takes what the pages take, contentOf() or letterContent(), and nothing else.
//
// It is a document somebody can go on writing in and no picture of the pages: real headings, real lists, one column whatever the
// template, and the dates at the right behind a tab. The fonts, sizes and colours are those of the template.
import { clean } from './pdf-fonts.js'
import { pieces } from './pdf-text.js'
import { safeLink } from './pdf.js'
import { COLOURS, FACTOR, SIZES, STYLE } from './resume-layout.js'
import { skillWords } from './resume-read.js'
import { zipOf } from './zip.js'

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACK = 'http://schemas.openxmlformats.org/package/2006/'
const KIND = 'application/vnd.openxmlformats-officedocument.wordprocessingml.'
export const DOCX = KIND + 'document'

// what XML cannot hold is left out: a file with it does not open
const said = (text) => String(text).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const flat = (text) => clean(text).replace(/\s*\n\s*/g, ' ').trim()
const twips = (points) => Math.round(points * 20)
const half = (points) => Math.round(points * 2)
const GREY = '5C5C5A'

/** `scale`: what the pages were made smaller by, so that both have about the same length. `at`: the moment, as ISO text. → Uint8Array */
export function docxOf(content, { title = '', author = '', at = '', scale } = {}) {
  const look = STYLE[content.template] || STYLE.classic
  const [width, height] = SIZES[content.paper] || SIZES.letter
  const k = scale || FACTOR[content.size] || 1
  const colour = (COLOURS[content.accent] || COLOURS.ink).slice(1).toUpperCase()
  const edge = Math.min(look.edge, 54)
  const inner = twips(width - edge * 2)
  const links = [] // where the links lead, in the order of their ids

  // ---- text ----
  const run = ({ text, bold, italic, color, size }) => {
    const how = (bold ? '<w:b/>' : bold === false ? '<w:b w:val="0"/>' : '') + (italic ? '<w:i/>' : '') + (color ? '<w:color w:val="' + color + '"/>' : '') + (size ? '<w:sz w:val="' + half(size) + '"/>' : '')
    return '<w:r>' + (how ? '<w:rPr>' + how + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + said(text) + '</w:t></w:r>'
  }
  const one = (piece) => {
    const to = piece.link && safeLink(piece.link)
    if (!to) return run(piece)
    if (!links.includes(to)) links.push(to)
    return '<w:hyperlink r:id="link' + (links.indexOf(to) + 1) + '">' + run(piece) + '</w:hyperlink>'
  }
  const runs = (list) => list.filter((piece) => piece && piece.text).map(one).join('')
  const marked = (text, style = {}) => runs(pieces(text, { links: true, ...style }).map(({ links: _, ...piece }) => piece))
  const TAB = '<w:r><w:tab/></w:r>'
  const p = (style, inside, more = '') => '<w:p><w:pPr><w:pStyle w:val="' + style + '"/>' + more + '</w:pPr>' + inside + '</w:p>'
  const DOT = { text: '  \u00b7  ', color: GREY, bold: false }
  const joined = (list) => list.filter((piece) => piece && piece.text).flatMap((piece, i) => (i ? [DOT, piece] : [piece]))
  /** What somebody wrote themselves, with paragraphs and perhaps strokes in it. */
  const written = (text, style = 'Normal') => clean(text).split('\n').filter((line) => line.trim()).map((line) => {
    const point = /^\s*[-*\u2022]\s+(.*)$/.exec(line)
    return p(point ? 'ListBullet' : style, marked(point ? point[1] : line.trim()))
  }).join('')

  // ---- what stands on it ----
  function entry(each) {
    const org = { text: flat(each.org), bold: false, ...(look.colourOrg ? { color: colour } : { italic: true }) }
    const web = each.web && { text: flat(each.web.text), link: each.web.link, color: GREY, bold: false }
    const [when, place] = [flat(each.when), flat(each.place)]
    const right = (text) => (text ? TAB + run({ text, color: GREY, bold: false }) : '')
    const under = look.oneLine ? '' : runs(joined([org, web])) + right(place)
    const top = runs([{ text: flat(each.title) }]) + (look.oneLine ? runs([org.text && { text: ', ' }, org, ...(web ? [DOT, web] : [])]) : '')
    return p('Heading2', top + right(look.oneLine ? [place, when].filter(Boolean).join('  \u00b7  ') : when))
      + (under ? p('Place', under) : '')
      + written(each.about)
      + each.points.map((text) => p('ListBullet', marked(flat(text)))).join('')
      + (each.details.length ? p('Normal', each.details.map((detail, i) => (i ? run(DOT) : '') + run({ text: flat(detail.label) + (detail.value ? ': ' : ''), bold: true }) + marked(flat(detail.value))).join('')) : '')
  }
  const section = (part) => p('Heading1', run({ text: part.title })) + (part.kind === 'text' ? written(part.text)
    : part.kind === 'skills' ? part.groups.map((group) => p('Normal', runs([group.name && { text: flat(group.name) + ': ', bold: true }, { text: flat(skillWords(group.items)) }]))).join('')
      : part.entries.map(entry).join(''))
  const letter = ({ day, to, text, close }) => {
    const lines = (words, style) => clean(words).split('\n').filter((line) => line.trim()).map((line, i) => p(i ? 'Lines' : style, marked(line.trim()))).join('')
    return lines(day, 'Letter') + lines(to, 'Letter') + written(text, 'Letter') + lines(close, 'Letter') + p('Letter', run({ text: flat(content.name) }))
  }
  const body = (content.name ? p('Title', run({ text: flat(content.name) })) : '')
    + (content.headline ? p('Subtitle', run({ text: flat(content.headline) })) : '')
    + (content.contacts.length ? p('Contact', runs(joined(content.contacts.map((way) => ({ text: flat(way.text), link: way.link }))))) : '')
    + (content.letter ? letter(content.letter) : '') + content.sections.map(section).join('')

  // ---- how it looks ----
  const size = (points) => '<w:sz w:val="' + half(points * k) + '"/><w:szCs w:val="' + half(points * k) + '"/>'
  const space = (before, after, line = look.lead) => '<w:spacing w:before="' + twips(before * k) + '" w:after="' + twips(after * k) + '" w:line="' + Math.round(line * 208) + '" w:lineRule="auto"/>'
  const style = (id, name, para, text, { base = 'Normal', next = 'Normal' } = {}) => '<w:style w:type="paragraph" w:styleId="' + id + '"><w:name w:val="' + name + '"/><w:basedOn w:val="' + base + '"/><w:next w:val="' + next + '"/><w:qFormat/><w:pPr>' + para + '</w:pPr><w:rPr>' + text + '</w:rPr></w:style>'
  const middle = look.centre ? '<w:jc w:val="center"/>' : ''
  const tab = '<w:tabs><w:tab w:val="right" w:pos="' + inner + '"/></w:tabs>'
  const line = '<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="' + colour + '"/></w:pBdr>'
  const font = look.serif ? 'Times New Roman' : 'Arial'
  const styles = HEAD + '<w:styles xmlns:w="' + MAIN + '"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="' + font + '" w:hAnsi="' + font + '" w:cs="' + font + '"/><w:color w:val="212121"/>' + size(look.body) + '</w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>'
    + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr>' + space(0, 2) + '</w:pPr></w:style>'
    + style('Title', 'Title', space(0, 0, 1.1) + middle, '<w:b/><w:color w:val="' + colour + '"/>' + size(look.name))
    + style('Subtitle', 'Subtitle', space(2, 0) + middle, (look.serif ? '<w:i/>' : '') + '<w:color w:val="' + GREY + '"/>' + size(look.line))
    + style('Contact', 'Contact', space(4, 0) + middle, '<w:color w:val="' + GREY + '"/>')
    + style('Heading1', 'heading 1', '<w:keepNext/>' + (look.head === 'plain' ? '' : line) + space(look.gap, 3, 1.15) + '<w:outlineLvl w:val="0"/>', '<w:b/>' + (look.caps ? '<w:caps/>' : '') + '<w:color w:val="' + colour + '"/>' + size(look.title))
    + style('Heading2', 'heading 2', '<w:keepNext/>' + tab + space(look.between * 0.7, 0) + '<w:outlineLvl w:val="1"/>', '<w:b/>')
    + style('Place', 'Place', '<w:keepNext/>' + tab + space(0, 1), '')
    + style('ListBullet', 'List Bullet', '<w:numPr><w:numId w:val="1"/></w:numPr>' + space(0, 1) + '<w:ind w:left="' + twips(13 * k) + '" w:hanging="' + twips(11 * k) + '"/>', '', { next: 'ListBullet' })
    + style('Letter', 'Letter', space(9, 0), size(Math.max(look.body, 10.2)))
    + style('Lines', 'Lines', space(0, 0), '', { base: 'Letter' })
    + '</w:styles>'
  const numbering = HEAD + '<w:numbering xmlns:w="' + MAIN + '"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:pStyle w:val="ListBullet"/><w:lvlText w:val="\u2022"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="' + twips(13 * k) + '" w:hanging="' + twips(11 * k) + '"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>'
  const [top, foot] = [twips(look.top * 0.9), twips(look.foot * 0.9)]
  const document = HEAD + '<w:document xmlns:w="' + MAIN + '" xmlns:r="' + REL + '"><w:body>' + body + '<w:sectPr><w:pgSz w:w="' + twips(width) + '" w:h="' + twips(height) + '"/><w:pgMar w:top="' + top + '" w:right="' + twips(edge) + '" w:bottom="' + foot + '" w:left="' + twips(edge) + '" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>'

  const relations = (list) => HEAD + '<Relationships xmlns="' + PACK + 'relationships">' + list.map(([id, type, target, outside]) => '<Relationship Id="' + id + '" Type="' + type + '" Target="' + said(target) + '"' + (outside ? ' TargetMode="External"' : '') + '/>').join('') + '</Relationships>'
  const part = (name, type) => '<Override PartName="' + name + '" ContentType="' + type + '"/>'
  return zipOf([
    { name: '[Content_Types].xml', content: HEAD + '<Types xmlns="' + PACK + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + part('/word/document.xml', DOCX + '.main+xml') + part('/word/styles.xml', KIND + 'styles+xml') + part('/word/numbering.xml', KIND + 'numbering+xml') + part('/docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml') + '</Types>' },
    { name: '_rels/.rels', content: relations([['main', REL + '/officeDocument', 'word/document.xml'], ['core', PACK + 'relationships/metadata/core-properties', 'docProps/core.xml']]) },
    { name: 'docProps/core.xml', content: HEAD + '<cp:coreProperties xmlns:cp="' + PACK + 'metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + said(title) + '</dc:title><dc:creator>' + said(author) + '</dc:creator>' + (at ? '<dcterms:created xsi:type="dcterms:W3CDTF">' + said(at.slice(0, 19)) + 'Z</dcterms:created>' : '') + '</cp:coreProperties>' },
    { name: 'word/document.xml', content: document },
    { name: 'word/styles.xml', content: styles },
    { name: 'word/numbering.xml', content: numbering },
    { name: 'word/_rels/document.xml.rels', content: relations([['styles', REL + '/styles', 'styles.xml'], ['numbering', REL + '/numbering', 'numbering.xml'], ...links.map((to, i) => ['link' + (i + 1), REL + '/hyperlink', to, true])]) },
  ])
}
