#!/usr/bin/env node
// Makes docs/app/screenshots: the pictures, taken from the built app with the made-up person of sample.mjs in it, and the page that
// shows them (README.md there). The README of the repository uses two of them.
//
//   node tools/build.mjs && node tests/app/screenshots.mjs [name…]
//
// Needs playwright-core and Chromium, as the browser tests do. It is always the same day in the pictures, so that one changes
// only when the app does. With names only those pictures are made anew.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { launch, openApp } from '../lib/browser.mjs'
import { PERSON, SAMPLE } from './sample.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const OUT = path.join(ROOT, 'docs', 'app', 'screenshots')
const NOW = new Date(2026, 11, 29, 10, 0)

// the sample has long names on purpose, for the tests; here they are as usual
const NAMES = { r_lead: { name: 'Leading a team' }, a_kite: { company: 'Kite & Anchor' } }
const more = [
  { op: 'create', type: 'application', id: 'a_quill', fields: { company: 'Quillfeather Press', role: 'Platform engineer', state: 'applied', resume: 'r_back' } },
  { op: 'create', type: 'step', id: 'h_9', fields: { application: 'a_quill', kind: 'applied', day: '2026-12-22' } },
  { op: 'create', type: 'step', id: 'h_10', fields: { application: 'a_quill', kind: 'followup', day: '2026-12-29', open: true } },
]
const ops = [PERSON, ...SAMPLE.map((one) => (NAMES[one.id] ? { ...one, fields: { ...one.fields, ...NAMES[one.id] } } : one)), ...more]

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'resume-pictures-'))
const cli = (args, input) => execFileSync(process.execPath, [path.join(ROOT, 'tools', 'planfile.mjs'), ...args], { input, stdio: ['pipe', 'ignore', 'inherit'] })
const file = path.join(temp, 'resume.html')
cli(['new', file, '--name', 'My resume'])
const emptyFile = path.join(temp, 'empty', 'resume.html')
fs.mkdirSync(path.dirname(emptyFile))
fs.copyFileSync(file, emptyFile)
cli(['apply', file, '--ops', '-'], JSON.stringify(ops))
// A stand-in for the connected file, so that the page says "Saved" as it does in use.
const link = (name) => 'window.__fake = window.__makeFakeHandle("resume.html", ' + JSON.stringify(fs.readFileSync(name, 'utf8')).replace(/</g, '\\u003c') + ', {}); window.__planfileTest = { handleStore: { get: () => window.__fake, put: () => undefined, delete: () => undefined } };'

const q = (name) => '[data-test="' + name + '"]'
const go = (place) => (page) => page.evaluate((to) => void (location.hash = '#/' + to), place)
const calm = (page) => page.evaluate(() => document.activeElement.blur())
/** The posting of a made-up job, as a page that was saved. */
const PAGE = '<html><head><link rel="canonical" href="https://jobs.example.com/tidewell/4"><script type="application/ld+json">' + JSON.stringify({
  '@type': 'JobPosting', title: 'Senior backend engineer', hiringOrganization: { name: 'Tidewell Ferries' }, jobLocationType: 'TELECOMMUTE', baseSalary: { currency: 'USD', value: { minValue: 155000, maxValue: 180000, unitText: 'YEAR' } },
  description: '<h2>Senior backend engineer</h2><p>Tidewell carries nine thousand people a day over the bay, and tells them <b>when the next boat leaves</b>.</p><ul><li>Own the service that knows where every boat is</li><li>Go, PostgreSQL</li></ul>',
}).replace(/<\//g, '<\\/') + '</' + 'script></head><body></body></html>'

/** An old resume of the made-up person, as somebody pastes it. */
const OLD = 'Robin Sample\nrobin@example.com | (555) 010-0142 | Portland, Oregon\n\nExperience\n\nSenior software engineer | Mar 2021 - Present\nQuayside Tracking, Remote\n- Rebuilt the position service in Go\n- Led a team of six through the move to one database for each region\n\nSoftware engineer | Jun 2017 - Feb 2021\nMill & Lantern | Portland, Oregon\n- Made the search four times faster\n\nEducation\nB.Sc. Computer Science, Northfir State University, 2010 - 2014\n\nSkills\nLanguages: Go, Python, SQL, Kotlin\nTools: PostgreSQL, Kafka, Terraform, Nomad'
const WIDE = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 720, phone: true }
// [title, what is said about it, pictures: [file name, what is in it, window, what to do first]]
const GALLERY = [
  ['A resume', 'Tick what belongs on it, down to the single bullet point, detail and skill. The page beside it is what is printed and saved as a PDF.', [
    ['resume', 'A resume: what stands on it is ticked at the left, and its page is at the right', WIDE, go('resume/r_back')],
  ]],
  ['The same in other words', 'A bullet point can have several wordings. Each resume shows the one that fits.', [
    ['wordings', 'Two wordings of one bullet point; the second stands on this resume', { ...WIDE, height: 760 }, async (page) => {
      await page.evaluate(() => window.planfile.store.tx('Choose', (t) => t.update('r_back', { wordings: ['v_harbor2'] })))
      await go('resume/r_back')(page)
      await page.click(q('pick-wording') + '[data-id="p_harbor2"]')
      await calm(page)
    }],
  ]],
  ['How it looks', 'Five templates, eight colours, US Letter or A4, one page or two, and the order of the sections. Here in the dark theme.', [
    ['look', 'The five templates, each with this resume in it, and the colours', { ...WIDE, height: 1040, dark: true }, go('resume/r_back/look')],
  ]],
  ['Everything about a job', 'Written down once, for all resumes. A detail such as a salary can be only for you: it can never stand on one.', [
    ['job', 'A job with its bullet points and details, and the resumes it stands on', WIDE, go('entry/e_harbor')],
    ['job-skills', 'Further down on the same page: the skills used at this job, and its details', WIDE, async (page) => {
      await go('entry/e_harbor')(page)
      await page.locator(q('entry-skill-card')).evaluate((el) => el.scrollIntoView({ block: 'center' }))
    }],
    ['dates', 'The calendar for when a job began: a month, only a year, or a day', { ...WIDE, height: 760 }, async (page) => {
      await go('entry/e_mill')(page)
      await page.click(q('entry-start-pick'))
    }],
  ]],
  ['Begin with the resume you have', 'A PDF, a Word file, a text, or the copy of your data that LinkedIn sends. You look through it before anything is kept.', [
    ['import', 'What was found in an old resume, each part with a tick', WIDE, async (page) => {
      await go('resumes')(page)
      await page.evaluate(() => window.planfile.store.tx('Fresh', (t) => ['e_harbor', 'e_mill', 'e_tide', 'e_school', 'e_tern', 'e_cert'].forEach((id) => t.remove(id))))
      await page.keyboard.press('n')
      await page.getByText('From an old resume').first().click()
      await page.fill(q('import-text'), OLD)
      await page.click(q('import-read'))
      await page.click(q('import-look') + ' >> nth=0')
      await calm(page)
    }],
  ]],
  ['Applications', 'Whom you wrote to, how each stands, and which ones need you today.', [
    ['applications', 'The applications by how they stand; two of them need an answer', { ...WIDE, height: 760 }, go('applications')],
    ['new-application', 'A new application: the page of the job that was saved fills in the company, the role and the address', WIDE, async (page) => {
      await go('applications')(page)
      await page.click(q('applications-new'))
      await page.setInputFiles(q('add-application-posting-file'), { name: 'job.html', mimeType: 'text/html', buffer: Buffer.from(PAGE) })
      await page.waitForFunction(() => document.querySelector('[data-test="add-application-company"]').value !== '')
      await calm(page)
    }],
  ]],
  ['With nothing but an address', 'Somebody told you whom to write to. The app writes the email and takes the PDF along: for your own mail program, or sent from the app once you connect a mailbox.', [
    ['by-email', 'An email with a resume: whom it goes to, what it says, what goes with it, and how it can go', WIDE, async (page) => {
      await page.evaluate(() => window.planfile.store.tx('Dana', (t) => t.create('application', { company: 'Corner Bread', role: 'Night shift lead', contact: 'Dana Smith', reach: 'dana@corner-bread.example', source: 'Sam', resume: 'r_back' }, { id: 'a_dana' })))
      await go('application/a_dana')(page)
      await page.click(q('next-mail'))
      await calm(page)
    }],
  ]],
  ['Before the interview, and after it', 'What they may ask and what you say, and what you ask them. Answers and stories are written once and used again.', [
    ['interview', 'The page of an application before an interview: the rounds, and the questions both ways', WIDE, async (page) => {
      await page.evaluate(() => window.planfile.store.tx('Questions', (t) => {
        t.update('h_3', { time: '10:00-10:45', where: 'By video' })
        t.create('question', { application: 'a_blue', title: 'Tell us about a hard move', text: 'From one large database to one for each region, with six people and no downtime.' })
        t.create('question', { application: 'a_blue', title: 'What should be better in half a year, because I am here?', ask: true })
      }))
      await go('application/a_blue/prepare')(page)
    }],
    ['answers', 'Answers to what forms ask, and stories to tell', { ...WIDE, height: 760 }, async (page) => {
      await page.evaluate(() => window.planfile.store.tx('Answers', (t) => {
        t.create('answer', { kind: 'form', title: 'Why are you looking for something new?', text: 'I have brought the system where it should be. I would like to build the next one.' })
        t.create('answer', { kind: 'form', title: 'What pay do you expect?', text: '150,000 to 170,000 a year, depending on the whole offer.' })
        t.create('answer', { kind: 'story', title: 'Something difficult that you solved', text: 'One large database held up every region. We moved them one by one, and each could go back within a minute.', entry: 'e_harbor' })
      }))
      await go('applications/answers')(page)
    }],
    ['offers', 'Two offers side by side; the best of each line is marked', WIDE, async (page) => {
      await page.evaluate(() => window.planfile.store.tx('Offers', (t) => {
        t.update('a_blue', { state: 'offer', offerPay: 158000, bonus: 10000, daysOff: 25, hours: 40, offerUntil: '2027-01-15' })
        t.update('a_kite', { state: 'offer', offerPay: 172000, daysOff: 15, hours: 45, equity: '2,000 options', place: 'Salem, Oregon' })
      }))
      await go('application/a_blue/job')(page)
      await page.click(q('offer-compare'))
      await calm(page)
    }],
    ['works', 'How many answered, by resume and by where the job was found', WIDE, async (page) => {
      await page.evaluate(() => window.planfile.store.tx('Sources', (t) => {
        const found = ['LinkedIn', 'Sam', 'LinkedIn', 'Company page', 'LinkedIn', 'Sam', 'Company page', 'LinkedIn', 'LinkedIn', 'Company page']
        const went = ['interview', 'interview', null, null, 'rejected', 'offer', null, 'rejected', null, 'interview']
        t.update('a_blue', { source: 'Sam' })
        found.forEach((source, i) => {
          const application = t.create('application', { company: 'Example ' + (i + 1), source, resume: i % 3 ? 'r_back' : 'r_lead', state: went[i] || 'applied' })
          t.create('step', { application, kind: 'applied', day: '2026-11-0' + (1 + (i % 8)) })
          if (went[i]) t.create('step', { application, kind: went[i], day: '2026-11-' + (12 + i) })
        })
      }))
      await go('applications/works')(page)
    }],
  ]],
  ['Match and check', 'What a posting names beside what the resume shows; and what somebody who reads many resumes would notice.', [
    ['match', 'Skills that the posting names: on the resume, not on it, and not written down', { ...WIDE, height: 760 }, async (page) => {
      await page.evaluate(() => window.planfile.store.tx('Posting', (t) => t.update('a_blue', { posting: 'Go, PostgreSQL, Kafka, TypeScript, Kubernetes, gRPC and Grafana.' })))
      await go('application/a_blue/match')(page)
    }],
    ['check', 'What the check found: what is clear can be corrected at once', WIDE, async (page) => {
      await page.evaluate(() => window.planfile.store.tx('Slips', (t) => {
        t.update('p_mill1', { text: 'Making the search four times faster' })
        t.update('p_mill2', { text: 'Using Python, SQL, Django and Redis' })
        t.update('r_back', { jobSkills: true })
        t.update('p_tide1', { text: 'Ported the booking calendar of 200 small hotels from Coldfusion' })
      }))
      await go('resume/r_back/check')(page)
    }],
  ]],
  ['Help of an AI model', 'With a key of your own, or a model on your own computer. It says what goes out, marks what it made up, and changes nothing until you take it.', [
    ['ai', 'A better wording for a bullet point, with a mark at a number that nobody gave', WIDE, async (page) => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }
      await page.route('http://localhost:4999/**', (route) => route.fulfill({ status: 200, headers, body: JSON.stringify(route.request().url().endsWith('/models') ? { data: [{ id: 'a-model-of-yours' }] } : { choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ wordings: ['Made the search four times faster by giving it an index of its own.', 'Cut the time of a search to a quarter, for 50,000 customers a day.'], asks: ['How many people searched each day?', 'What did a search take before and after?'] }) } }] }) }))
      await go('entry/e_mill')(page)
      await page.locator(q('point') + '[data-id="p_mill1"] ' + q('point-menu')).click()
      await page.click(q('point-better'))
      await page.click(q('ai-point-connect'))
      await page.locator(q('fm-step') + ' li[data-id="ownai"] ' + q('set-connect')).click()
      await page.fill(q('fm-service-address'), 'http://localhost:4999')
      await page.click(q('fm-service-go'))
      await page.waitForSelector(q('fm-step') + ' ' + q('fm-service-go'), { state: 'detached' })
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      await page.locator(q('point') + '[data-id="p_mill1"] ' + q('point-menu')).click()
      await page.click(q('point-better'))
      await page.click(q('ai-point-go'))
      await page.waitForSelector(q('ai-wording'))
      await calm(page)
    }],
  ]],
  ['The cover letter', 'It belongs to its application and looks like the resume that goes with it. Both can go into one PDF, and what you sent is kept as it was.', [
    ['letter', 'An application with its cover letter, and the page of it at the right', WIDE, go('application/a_blue/letter')],
  ]],
  ['The posting and the history', 'The posting is kept, because it is taken down when the job is given away. The history holds what happened and what is still to come.', [
    ['posting', 'The job posting as it stood on its page', WIDE, go('application/a_blue/posting')],
    ['history', 'An interview that is to come, and what has been so far, in the dark theme', { ...WIDE, height: 760, dark: true }, go('application/a_blue/history')],
  ]],
  ['Skills, and about you', 'Skills are linked to the jobs you used them at, and the years add up. Your name, the ways to reach you and your summaries are kept once, too.', [
    ['skills', 'The skills by their groups, each with the jobs it was used at and for how long', { ...WIDE, height: 760 }, go('history/skills')],
    ['about', 'Name, headline, ways to reach the person, and two summaries', { ...WIDE, height: 760 }, go('me')],
  ]],
  ['The beginning', 'A new file says how to begin.', [
    ['start', 'An empty file, with buttons for the name and the latest job', { ...WIDE, height: 560, empty: true }, go('resumes')],
  ]],
  ['Where it is saved', 'Into the file on your disk. A copy can be kept in step on Dropbox, Google Drive, Nextcloud, S3 storage or a WebDAV server.', [
    ['file-menu', 'The file menu of a connected page', { ...WIDE, height: 760 }, async (page) => {
      await go('resumes')(page)
      await page.click(q('file-chip'))
    }],
  ]],
  ['On a phone', 'Everything is there, and nothing is wider than the screen.', [
    ['phone', 'A resume on a phone', PHONE, go('resume/r_back')],
    ['phone-ticks', 'What stands on it, to be ticked', PHONE, go('resume/r_back/content')],
    ['phone-applications', 'The applications on a phone', PHONE, go('applications')],
  ]],
]

const browser = await launch()
/** The picture as WebP, a fifth of the size of the PNG. The browser converts it. */
async function webp(page, png) {
  const url = await page.evaluate(async (data) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + data
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    canvas.getContext('2d').drawImage(img, 0, 0)
    return canvas.toDataURL('image/webp', 0.9)
  }, png.toString('base64'))
  if (!url.startsWith('data:image/webp')) throw new Error('this browser cannot write WebP')
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
}
async function shot([name, , { width, height, dark = false, phone = false, empty = false }, act]) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', ...(phone ? { hasTouch: true, isMobile: true } : {}) })
  ctx.setDefaultTimeout(15000)
  await ctx.clock.setFixedTime(NOW)
  const from = empty ? emptyFile : file
  const page = await openApp(ctx, 'file://' + from, { view: 'board', init: link(from) })
  await page.waitForSelector(q('app-screen'))
  try {
    await act(page)
  } catch (err) {
    throw new Error(name + ': ' + err.message)
  }
  await page.waitForTimeout(500)
  const png = await page.screenshot()
  if (page.errors.length) throw new Error(name + ': ' + page.errors.join('\n'))
  const blank = await ctx.newPage()
  fs.writeFileSync(path.join(OUT, name + '.webp'), await webp(blank, png))
  await ctx.close()
}
function readme() {
  const lines = ['<!-- Made by tests/app/screenshots.mjs: change the words and the list of pictures there. -->', '', '# Screenshots', '', 'The person and the companies in the pictures are made up. [Back to Resume](../../../README.md)', '']
  for (const [title, words, shots] of GALLERY) {
    lines.push('## ' + title, '', words, '')
    const phones = shots.every(([, , size]) => size.phone)
    const img = ([name, alt]) => '<img src="' + name + '.webp" width="' + (phones ? 250 : 860) + '" alt="' + alt + '">'
    if (phones) lines.push(shots.map(img).join(' '), '')
    else for (const one of shots) lines.push(img(one), '')
  }
  return lines.join('\n').trimEnd() + '\n'
}
try {
  fs.mkdirSync(OUT, { recursive: true })
  const wanted = process.argv.slice(2)
  const all = GALLERY.flatMap(([, , shots]) => shots)
  const some = all.filter(([name]) => !wanted.length || wanted.includes(name))
  for (let k = 0; k < some.length; k += 5) await Promise.all(some.slice(k, k + 5).map(shot))
  // a picture that is no longer in the list goes, too
  for (const name of fs.readdirSync(OUT)) if (name.endsWith('.webp') && !all.some(([one]) => one + '.webp' === name)) fs.rmSync(path.join(OUT, name))
  fs.writeFileSync(path.join(OUT, 'README.md'), readme())
} finally {
  await browser.close()
  fs.rmSync(temp, { recursive: true, force: true })
}
for (const name of fs.readdirSync(OUT)) console.log(path.join('docs/app/screenshots', name), fs.statSync(path.join(OUT, name)).size, 'bytes')
