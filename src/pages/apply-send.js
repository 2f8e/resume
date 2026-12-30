// The email a resume goes out with (docs/app/SPEC.md, "By email"): written here, and sent from the app, from the person's own mail
// program with the PDF in it already, or by hand.
import { markApplied, markTried } from '../parts/apply-actions.js'
import { addressIn, letterOf, mailLinks, mailOf } from '../parts/apply-mail.js'
import { papersNow, stepsOf, triedOf } from '../parts/apply-read.js'
import { fileName } from '../parts/resume-read.js'
import { draftOf } from '../services/letters.js'
import { button, fill, h } from '../shell/dom.js'
import { openFields } from '../shell/forms.js'
import { renderMarkdown } from '../shell/markdown.js'
import { recordField } from '../shell/pieces.js'
import { openApplied } from './apply-make.js'
import { count, todayOf } from './common.js'
import { copyText, pagesOf, pdfFile, savePages } from './resume-out.js'

const WAIT = 5 // seconds in which it can be stopped
const REMIND = 7 // days, as the window "You applied" has it

/** The email of an application that left, and of which nobody knows whether it arrived: { at, to, why }, or null. Another computer may have sent it. */
export function mailDoubt(ctx, app) {
  const tried = triedOf(ctx.store, app)
  if (ctx.hooks.mail.going(app.id)) return null
  return ctx.hooks.mail.unsure(app.id) || (tried ? { at: tried.at, to: tried.mail.to, why: 'No answer was written down' } : null)
}

export function openMail(ctx, id) {
  const { store } = ctx
  const post = ctx.hooks.mail
  const now = () => mailOf(store, store.get(id), todayOf(ctx))
  const papers = () => papersNow(store, store.get(id), todayOf(ctx))
  const attached = () => pdfFile(ctx, pagesOf(papers().resume), 'resume', fileName(store))
  const letter = () => letterOf(store, store.get(id), todayOf(ctx), [attached()])
  /** What was on the screen when somebody pressed: the email, and what goes with it. */
  const shown = () => JSON.stringify([now(), papers().resume])

  // what nobody wrote yet stands there as it would go out, and becomes the person's with the first letter they change
  const field = (name, part, label, more) => recordField(ctx, { id: () => id, field: name, label, test: 'mail-' + name, value: () => now()[part], save: (text) => store.tx('Change email', (t) => t.update(id, { [name]: text }), { coalesce: name + ':' + id }), ...more })
  const fields = [recordField(ctx, { id: () => id, field: 'reach', label: 'To', test: 'mail-reach', keep: true }), field('subject', 'subject', 'Subject'), field('mail', 'text', 'The email', { long: true })]

  const line = (test) => h('p', { class: 'rs-dim', test })
  const [brings, from, hint, opened, wait] = [line('mail-brings'), line('mail-from'), line('mail-hint'), line('mail-opened'), h('p', { class: 'pf-fs-text', test: 'mail-wait', role: 'status' })]
  const failed = h('p', { class: 'pf-form-failed', test: 'mail-failed', role: 'alert' })
  let left = 0 // seconds until it goes out
  let timer = 0
  let wrong = '' // why it did not go out
  let draft = false // the file for the mail program was saved
  let over = false // the sign-in has ended
  let byHand = false

  const settings = () => {
    sheet.close()
    ctx.hooks.openSettings('connections', 'Email')
  }
  const go = button('Send it now', { class: 'pf-btn pf-primary', test: 'mail-go', icon: 'mail', onclick: () => begin() })
  const stop = button('Stop', { class: 'pf-btn', test: 'mail-stop', icon: 'x', onclick: () => halt() })
  const file = button('Open in your mail program', { class: 'pf-btn', test: 'mail-draft', icon: 'download', onclick: () => ctx.act('Open the email', () => {
    ctx.planfile.file.downloadText(fileName(store, store.value(store.get(id), 'company'), 'email') + '.eml', draftOf(letter()), 'message/rfc822')
    draft = true
    paint()
  }) })
  const connect = button('Connect your mailbox\u2026', { class: 'pf-btn', test: 'mail-connect', icon: 'settings', onclick: () => settings() })
  const signIn = button('Sign in again\u2026', { class: 'pf-btn', test: 'mail-sign-in', onclick: () => settings() })
  const hand = button('By hand', { class: 'pf-btn pf-quiet', test: 'mail-hand', 'aria-expanded': 'false', onclick: () => {
    byHand = !byHand
    hand.setAttribute('aria-expanded', String(byHand))
    paint()
  } })
  const ways = h('div', { class: 'rs-outs' }, go, file, connect, hand)
  const waiting = h('div', { class: 'rs-mail-wait' }, wait, stop)

  const doubt = h('div', { class: 'pf-card rs-offer', test: 'mail-doubt' })
  const known = (arrived) => ctx.act('Settle the email', () => {
    const what = triedOf(store, store.get(id)) || { mail: now(), day: todayOf(ctx), ...papers() }
    post.settle(id)
    if (arrived) sent(what)
    else markTried(store, id, null)
    paint()
  })
  const doubtWords = h('p')
  fill(doubt, h('strong', null, 'Nobody knows whether it was sent'), doubtWords, h('div', { class: 'rs-finding-do' },
    button('It was sent', { class: 'pf-btn', test: 'mail-arrived', icon: 'check', onclick: () => known(true) }),
    button('It was not sent', { class: 'pf-btn', test: 'mail-lost', icon: 'x', onclick: () => known(false) })))

  const links = h('div', { class: 'pf-md rs-links', test: 'mail-links' })
  const pdf = button('Save the PDF', { class: 'pf-btn', test: 'mail-pdf', icon: 'download', onclick: () => ctx.act('Save the PDF', () => savePages(ctx, pagesOf(papers().resume), 'resume', fileName(store))) })
  const copy = button('Copy the email', { class: 'pf-btn', test: 'mail-copy', icon: 'copy', onclick: () => copyText(ctx, now().text + '\n', 'Email') })
  const manual = h('div', { class: 'pf-stack', test: 'mail-manual' }, h('div', { class: 'rs-outs' }, pdf, copy), links, hint)

  /** It went out: what they have now is kept, and nothing takes that back. */
  function sent({ mail, day, resume, letter: written }) {
    if (!store.get(id)) return
    const asked = stepsOf(store, id).ahead.some((step) => store.value(step, 'kind') === 'followup')
    markApplied(store, id, { day: day || todayOf(ctx), followUp: asked ? 0 : REMIND, mail, papers: { resume, letter: written }, final: true })
    ctx.planfile.file.saveNow().catch(() => {}) // that this fails is told by the page itself
  }
  function halt(why = '') {
    clearInterval(timer)
    left = 0
    wrong = why
    paint()
  }
  function begin() {
    if (left || post.going(id) || mailDoubt(ctx, store.get(id))) return
    const asShown = shown()
    left = WAIT
    wrong = ''
    paint()
    stop.focus()
    timer = setInterval(() => {
      if (!steps.el.isConnected || !store.get(id)) return clearInterval(timer) // who closes the window did not want it sent
      if (shown() !== asShown) return halt('It was changed meanwhile, so it was not sent. Press again when it is as you want it.')
      left -= 1
      if (left > 0) return paint()
      clearInterval(timer)
      send()
    }, 1000)
  }
  async function send() {
    const what = { at: ctx.now(), day: todayOf(ctx), mail: now(), ...papers() }
    const { to } = what.mail
    const going = (async () => post.send(id, letter(), { begin: () => markTried(store, id, what) }))().catch((err) => ({ refused: true, why: err.message }))
    paint()
    const said = await going
    if (said.ok) {
      sent(what)
      sheet.close()
      return void ctx.layers.toast('Sent to ' + to + (said.note ? ', but ' + said.note : ''), { key: 'mail' })
    }
    // what is not known stays written down until somebody settles it
    if (!said.unknown && store.get(id) && store.value(store.get(id), 'tried')) markTried(store, id, null)
    wrong = said.unknown ? '' : said.none ? 'No mailbox is connected any more.' : said.stopped && !said.why ? '' : said.why.replace(/\.$/, '') + '. It was not sent.'
    over = said.again === true
    if (steps.el.isConnected) return paint()
    ctx.layers.toast(said.unknown ? 'Nobody knows whether the email to ' + to + ' was sent. Its application says more.' : 'The email to ' + to + ' was not sent. ' + (said.why || ''), { kind: 'error', key: 'mail' })
  }
  let drawn = ''
  function paint() {
    const app = store.get(id)
    if (!app) return
    const mail = now()
    const { resume } = papers()
    const [service, unsure, going] = [post.service(), mailDoubt(ctx, app), post.going(id)]
    const good = !!addressIn(mail.to)
    const ready = good && !!resume
    const pages = resume ? pagesOf(resume).pages.length : 0
    brings.textContent = !resume ? 'There is no resume with this application yet. Choose one under \u201cThe job\u201d first.' : !good ? 'Write their address above first.' : 'With it goes \u201c' + fileName(store) + '.pdf\u201d, ' + count(pages, 'page', 'pages') + '.'
    doubt.hidden = !unsure
    if (unsure) doubtWords.textContent = 'It left for ' + unsure.to + ' on ' + new Date(unsure.at).toLocaleString() + '. ' + unsure.why.replace(/\.$/, '') + '. Look among your sent emails, or at your mail service, and say here what you found.'
    waiting.hidden = !left && !going
    stop.hidden = !left
    wait.textContent = left ? 'It goes to ' + mail.to + ' in ' + left + '\u2026' : 'On its way to ' + mail.to + '\u2026'
    const free = !unsure && !left && !going
    ways.hidden = !free || !ready
    go.hidden = !service
    connect.hidden = !!service
    from.hidden = !free || !ready
    from.textContent = service ? service.says + (service.says.includes(service.name) ? '' : ', through ' + service.name) + '. You have ' + WAIT + ' seconds to stop it.' : 'Your mail program opens it with the PDF attached. With a mailbox connected, the app can send it itself.'
    failed.hidden = !wrong || !free
    failed.textContent = wrong
    signIn.hidden = !over || failed.hidden
    opened.hidden = !draft || !free
    opened.textContent = 'Open the file that was just saved: the email is in it, with the PDF attached. Send it from there, then press \u201cI sent it myself\u201d. If your program shows it like an email that came in, choose \u201cEdit as new\u201d or \u201cForward\u201d.'
    manual.hidden = !byHand || !free || !ready
    const one = mailLinks(mail)
    const key = JSON.stringify([one, good])
    if (key === drawn) return
    drawn = key
    fill(links, good && renderMarkdown('[In your mail program](' + one.app + ') \u00b7 [In Gmail](' + one.gmail + ') \u00b7 [In Outlook.com](' + one.outlook + ')'))
    hint.textContent = (one.whole ? '' : 'The text is too long for a link: copy it, and paste it there. ') + 'A link cannot bring the PDF along, so save it and attach it there.'
  }
  const steps = { el: h('div', { class: 'pf-stack' }, brings, doubt, ways, from, waiting, failed, signIn, opened, manual), paint }
  const sheet = openFields(ctx, id, {
    test: 'mail', title: 'Send it by email', size: 'wide', fields: [...fields, steps],
    actions: [{ label: 'I sent it myself\u2026', icon: 'check', test: 'mail-sent', run: () => openApplied(ctx, id, now()) }],
  })
}
