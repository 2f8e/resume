// The email a resume goes out with, when all somebody has is an address (docs/app/SPEC.md, "By email"). Pure.
//
// It goes out in one of three ways: from the app, through a mail service the person connected; as a file with the resume in it, which
// their own mail program opens; or by hand, over a link that fills in everything but the attachment, which no link can hold.
import { hasLetter, letterContent, letterText, papersNow } from './apply-read.js'
import { personOf, reachOf } from './resume-read.js'

const ADDRESS = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/
/** The email address in what somebody typed or pasted: "Dana Smith <dana@acme.example>" → { address, name }, or null. */
export function addressIn(text) {
  const said = String(text || '').trim()
  const m = /^(?:"?([^"<]*?)"?\s*)?<([^<>\s]+)>$/.exec(said)
  const [name, address] = m ? [(m[1] || '').trim(), m[2]] : ['', said.replace(/^mailto:/i, '')]
  return ADDRESS.test(address) ? { address, name } : null
}
// where anybody can have a mailbox: the name behind the @ says nothing of whom they work for
const ANYBODY = new Set('gmail googlemail outlook hotmail live msn yahoo ymail icloud me mac aol proton protonmail pm gmx web mail fastmail zoho hey yandex comcast verizon att sbcglobal'.split(' '))
/** The company an address seems to belong to: "dana@corner-bread.example" → "Corner Bread". '' when it says nothing. */
export function companyIn(address) {
  const parts = String(address).split('@')[1].toLowerCase().split('.')
  // "acme.co.uk", "mail.acme.com": the longest of what stands before the ending
  const names = parts.slice(0, -1).filter((one) => !['co', 'com', 'org', 'net', 'ac', 'gov', 'mail', 'email', 'smtp', 'corp', 'hr', 'jobs', 'careers'].includes(one))
  const name = names[names.length - 1] || ''
  return !name || ANYBODY.has(name) ? '' : name.split('-').map((one) => one.charAt(0).toUpperCase() + one.slice(1)).join(' ')
}

const value = (store, app, field) => store.value(app, field) || ''
export const addressOf = (store, app) => addressIn(value(store, app, 'reach'))
/** What the email says: as the person wrote it, or a short one to begin with. → { to, subject, text } */
export function mailOf(store, app, day) {
  const { name } = personOf(store)
  const to = addressOf(store, app)
  const role = value(store, app, 'role')
  const first = value(store, app, 'contact').split(',')[0].trim().split(/\s+/)[0]
  const phone = store.list('contact').find((rec) => store.value(rec, 'kind') === 'phone')
  const plain = 'Hi' + (first ? ' ' + first : '') + ',\n\nmy resume is attached' + (role ? ' for the ' + role + ' position' : '') + '.\n\nBest regards,\n' + [name, phone ? reachOf('phone', store.value(phone, 'value')).text : ''].filter(Boolean).join('\n')
  return {
    to: to ? to.address : '',
    subject: value(store, app, 'subject') || (role ? role + ': ' + (name || 'my resume') : name ? 'Resume of ' + name : 'My resume'),
    text: value(store, app, 'mail') || (hasLetter(store, app) ? letterText(letterContent(store, app, day)).trim() : plain.replace('\n\nmy resume', '\n\nMy resume')),
  }
}

/** The same email as the mail services and mail programs take it (src/services/letters.js), with the files in it. */
export function letterOf(store, app, day, files) {
  const { to, subject, text } = mailOf(store, app, day)
  const { resume } = papersNow(store, app, day)
  const mine = resume && resume.contacts.find((one) => one.kind === 'email')
  return { fromName: personOf(store).name, replyTo: mine ? mine.text : '', toName: value(store, app, 'contact').split(',')[0].trim(), to, cc: [], subject, text, files }
}

const said = (text) => encodeURIComponent(text).replace(/[()']/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
const LONGEST = 1900 // letters of a link that mail programs and this app take
/** Links that open the email ready to send: → { app, gmail, outlook, whole }. `whole`: the text fits in; otherwise it has to be pasted. */
export function mailLinks({ to, subject, text }) {
  const make = (words) => ({
    app: 'mailto:' + said(to).replace(/%40/g, '@') + '?subject=' + said(subject) + (words ? '&body=' + said(words.replace(/\n/g, '\r\n')) : ''),
    gmail: 'https://mail.google.com/mail/?view=cm&fs=1&to=' + said(to) + '&su=' + said(subject) + (words ? '&body=' + said(words) : ''),
    outlook: 'https://outlook.live.com/mail/0/deeplink/compose?to=' + said(to) + '&subject=' + said(subject) + (words ? '&body=' + said(words) : ''),
  })
  const all = make(text)
  return Object.values(all).every((one) => one.length <= LONGEST) ? { ...all, whole: true } : { ...make(''), whole: false }
}
