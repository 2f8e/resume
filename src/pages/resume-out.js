// A resume, or the letter that goes with it, on its way out of the app: as a PDF, in print, for Word and as text. All are drawn from what contentOf() gives, by the
// layout the preview uses, so they are the same, and nothing else of the file is in them.
import { DOCX, docxOf } from '../parts/docx.js'
import { pdfOf } from '../parts/pdf.js'
import { layOut } from '../parts/resume-layout.js'
import { contentOf, fileName, personOf } from '../parts/resume-read.js'
import { button, fill, h } from '../shell/dom.js'
import { openMenu } from '../shell/listpage.js'
import { drawSheet, pictureSheet } from '../shell/sheet.js'
import { count } from './common.js'

const recent = [] // the last few that were laid out
/** The pages of what stands on a resume or a letter. The same content is laid out once: the notice, the preview and the PDF ask for it. */
export function pagesOf(content) {
  const key = JSON.stringify(content)
  let one = recent.find((had) => had.key === key)
  if (!one) recent.unshift((one = { key, sheet: layOut(content) }))
  if (recent.length > 6) recent.pop()
  return one.sheet
}
/** The pages as elements, one below the other. */
const drawSheets = (sheet) => sheet.pages.map((page, i) => drawSheet(sheet, page.ops, 'Page ' + (i + 1) + ' of ' + sheet.pages.length))

/** Pages as a PDF. One with letters the PDF's own fonts lack goes in as a picture with its words behind it. */
function pdfText(ctx, sheet, what) {
  const pictures = sheet.pages.map((page) => (page.foreign ? pictureSheet(sheet, page.ops) : null))
  const person = personOf(ctx.store).name
  return pdfOf(sheet, { title: [person, what].filter(Boolean).join(', '), author: person, at: new Date(ctx.now()).toISOString(), words: true }, pictures)
}
export const savePages = (ctx, sheet, what, name) => void ctx.planfile.file.downloadText(name + '.pdf', pdfText(ctx, sheet, what), 'application/pdf')
/** The same as something an email brings along: { name, type, base64 } */
export const pdfFile = (ctx, sheet, what, name) => ({ name: name + '.pdf', type: 'application/pdf', base64: btoa(pdfText(ctx, sheet, what)) })
export const savePdf = (ctx, id) => savePages(ctx, pagesOf(contentOf(ctx.store, ctx.store.get(id))), 'resume', fileName(ctx.store))
/** The text on the clipboard, for a form that wants it typed in; where the browser does not allow that, as a file. */
export async function copyText(ctx, text, name) {
  try {
    await navigator.clipboard.writeText(text)
    ctx.layers.toast('Copied as text', { key: 'copied' })
  } catch (err) {
    ctx.planfile.file.downloadText(name + '.txt', text, 'text/plain')
    ctx.layers.toast('The browser did not allow copying, so the text is among your downloads.', { kind: 'note', key: 'copied' })
  }
}
/** The same as a Word file: a document somebody can go on writing in, about as long as the pages. */
export function saveWord(ctx, content, what, name) {
  const person = personOf(ctx.store).name
  ctx.planfile.file.downloadText(name + '.docx', docxOf(content, { title: [person, what].filter(Boolean).join(', '), author: person, at: new Date(ctx.now()).toISOString(), scale: pagesOf(content).scale }), DOCX)
}
/** The button "Word or text" and what it offers. `read()` → { content, what, plain, md, name }; `md` is optional. */
export function textButton(ctx, test, read) {
  const file = (text, name, type) => ctx.planfile.file.downloadText(name, text, type)
  const el = button('Word or text', { class: 'pf-btn', test, icon: 'text', 'aria-haspopup': 'menu', onclick: () => {
    const { content, what, plain, md, name } = read()
    openMenu(ctx, el, [
      { label: 'Save for Word', icon: 'download', test: 'text-word', run: () => ctx.act('Save the Word file', () => saveWord(ctx, content, what, name)) },
      { label: 'Copy the text', icon: 'copy', test: 'text-copy', run: () => copyText(ctx, plain, name) },
      { label: 'Save as a text file', icon: 'download', test: 'text-plain', run: () => file(plain, name + '.txt', 'text/plain') },
      md && { label: 'Save as Markdown', icon: 'download', test: 'text-md', run: () => file(md, name + '.md', 'text/markdown') },
    ])
  } })
  return el
}

/** The pages on the screen, with a sentence about them, and the button that makes them large enough to read on a phone. → { sheets, words, larger, paint(sheet) } */
export function sheetView(test) {
  const sheets = h('div', { class: 'rs-sheets', test })
  const words = h('p', { class: 'rs-dim', test: test + '-words' })
  const larger = button('Larger', { class: 'pf-btn rs-larger', test: test + '-size', icon: 'search', 'aria-pressed': 'false', onclick: () => {
    const large = !sheets.classList.contains('rs-large')
    sheets.classList.toggle('rs-large', large)
    larger.setAttribute('aria-pressed', String(large))
  } })
  let drawn = null
  return { sheets, words, larger, paint(sheet) {
    if (sheet === drawn) return
    drawn = sheet
    const foreign = sheet.pages.some((page) => page.foreign)
    words.textContent = count(sheet.pages.length, 'page', 'pages') + (sheet.smaller ? ', the text a little smaller to make it fit' : '') + (foreign ? '. It has letters that a small PDF cannot hold as type, so that page goes in as a picture. The words can still be searched and copied' : '') + '.'
    fill(sheets, drawSheets(sheet))
  } }
}

let box = null // what is being printed
/**
 * Print pages and nothing else of the app. `contentNow()`: what stands on them, or null. The browser draws what is printed after "beforeprint", so the pages are put
 * beside the app then, and taken away afterwards; that is how they come out with the browser's own menu, too. → { print(), leave() }
 */
export function printer(ctx, contentNow) {
  const on = () => {
    const content = box ? null : contentNow()
    if (!content) return
    box = h('div', { class: 'rs-print', test: 'print-sheets', 'data-size': content.paper }, drawSheets(pagesOf(content)))
    document.body.append(box)
  }
  const off = () => {
    if (box) box.remove()
    box = null
  }
  window.addEventListener('beforeprint', on)
  window.addEventListener('afterprint', off)
  return {
    print: () => ctx.print(),
    leave() {
      off()
      window.removeEventListener('beforeprint', on)
      window.removeEventListener('afterprint', off)
    },
  }
}
