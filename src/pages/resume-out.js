// A resume on its way out of the app: as a PDF, in print and as text. All are drawn from what contentOf() gives, by the
// layout the preview uses, so they are the same, and nothing else of the file is in them.
import { pdfOf } from '../parts/pdf.js'
import { layOut } from '../parts/resume-layout.js'
import { contentOf, fileName, personOf, textOf } from '../parts/resume-read.js'
import { h } from '../shell/dom.js'
import { drawSheet, pictureSheet } from '../shell/sheet.js'

let last = { key: '', sheet: null }
/** The pages of what stands on a resume. The same content is laid out once: the notice, the preview and the PDF ask for it. */
export function pagesOf(content) {
  const key = JSON.stringify(content)
  if (key !== last.key) last = { key, sheet: layOut(content) }
  return last.sheet
}
/** The pages as elements, one below the other. */
export const drawSheets = (sheet) => sheet.pages.map((page, i) => drawSheet(sheet, page.ops, 'Page ' + (i + 1) + ' of ' + sheet.pages.length))

/** The resume as a PDF among the downloads. A page with letters the PDF's own fonts lack goes in as a picture with its words behind it. */
export function savePdf(ctx, id) {
  const { store } = ctx
  const rec = store.get(id)
  const sheet = pagesOf(contentOf(store, rec))
  const pictures = sheet.pages.map((page) => (page.foreign ? pictureSheet(sheet, page.ops) : null))
  const { name } = personOf(store)
  const text = pdfOf(sheet, { title: [name, 'resume'].filter(Boolean).join(', '), author: name, at: new Date(ctx.now()).toISOString(), words: true }, pictures)
  ctx.planfile.file.downloadText(fileName(store, rec) + '.pdf', text, 'application/pdf')
}
export function saveText(ctx, id, md) {
  const { store } = ctx
  const rec = store.get(id)
  ctx.planfile.file.downloadText(fileName(store, rec) + (md ? '.md' : '.txt'), textOf(contentOf(store, rec), md), md ? 'text/markdown' : 'text/plain')
}
/** The text on the clipboard, for a form that wants it typed in; where the browser does not allow that, as a file. */
export async function copyText(ctx, id) {
  const { store } = ctx
  const text = textOf(contentOf(store, store.get(id)))
  try {
    await navigator.clipboard.writeText(text)
    ctx.layers.toast('Copied as text', { key: 'copied' })
  } catch (err) {
    saveText(ctx, id, false)
    ctx.layers.toast('The browser did not allow copying, so the text is among your downloads.', { kind: 'note', key: 'copied' })
  }
}

let box = null // what is being printed
/**
 * Print a resume and nothing else of the app. The browser draws what is printed after "beforeprint", so the pages are put
 * beside the app then, and taken away afterwards; that is how they come out with the browser's own menu, too. → { print(), leave() }
 */
export function printer(ctx, id) {
  const on = () => {
    const rec = ctx.store.get(id)
    if (box || !rec) return
    const content = contentOf(ctx.store, rec)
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
