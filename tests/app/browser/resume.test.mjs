// Resume as somebody uses it: from an empty file to a PDF, on a small phone and by keyboard; and a resume is the same on
// the screen, in print and as a PDF.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { suite } from '../../lib/assert.mjs'
import { launchApp, q, settled } from '../../lib/app.mjs'
import { PERSON } from '../sample.mjs'

const t = suite('resume-pages')
const b = await launchApp()
const open = async (opts) => {
  const page = await b.open(opts)
  page.setDefaultTimeout(4000)
  return page
}
const named = async (opts) => {
  const page = await open(opts)
  await page.evaluate((fields) => window.planfile.store.tx('Name', (tx) => tx.update('ws', fields)), PERSON.fields)
  await settled(page)
  return page
}
const go = async (page, path) => {
  await page.evaluate((to) => window.__ctx.go(to), path)
  await settled(page)
}
const on = (page) => (name, id) => page.locator(q(name) + (id ? '[data-id="' + id + '"]' : ''))
const words = (page) => page.locator(q('preview') + ' text').allTextContents().then((all) => all.join(' '))
const fits = (page) => page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth && Array.from(document.querySelectorAll('.pf-page')).every((el) => el.scrollWidth <= el.clientWidth + 1))
const download = async (page, act) => {
  const [file] = await Promise.all([page.waitForEvent('download'), act()])
  return { name: file.suggestedFilename(), path: await file.path(), text: readFileSync(await file.path(), 'latin1') }
}
let reader = true
try {
  execFileSync('pdftotext', ['-v'], { stdio: 'ignore' })
} catch {
  reader = false
  console.log('# pdftotext is not here: what a PDF says is not read back')
}
const read = (file) => execFileSync('pdftotext', ['-layout', file.path, '-'], { encoding: 'utf8' })
const value = (page, id, field) => page.evaluate(([one, name]) => window.planfile.store.value(window.planfile.store.get(one), name), [id, field])

const stories = {
  'from nothing to a PDF, on a small phone': async () => {
    const page = await open({ text: b.html, width: 320, height: 700, touch: true })
    const T = on(page)
    await T('start-me').tap()
    await T('me-name').fill('Kim Example')
    await T('contacts-first').tap()
    await T('add-contact-value').fill('kim@example.com')
    await T('add-contact-go').tap()
    await settled(page)
    t.eq(await T('contacts').innerText().then((all) => all.includes('kim@example.com')), true, 'a way to reach them')
    await go(page, 'resumes')
    await T('start-job').tap()
    await T('add-entry-title').fill('Baker')
    await T('add-entry-org').fill('Corner Bread')
    await T('add-entry-start').fill('Mar 2019')
    await T('add-entry-end').fill('now')
    await T('add-entry-points').fill('- Baked 400 loaves a night\n- Trained three apprentices')
    await T('add-entry-go').tap()
    await settled(page)
    t.eq(await T('record-heading').textContent(), 'Baker', 'the page of the job opens')
    await T('tab-write').tap()
    await settled(page)
    t.eq([await T('point').count(), await T('entry-end').inputValue()], [2, 'now'], 'with its points')
    t.ok(await fits(page), 'nothing is wider than the phone')
    await go(page, 'resumes')
    await T('resumes-first').tap()
    await T('add-resume-name').fill('First')
    await T('add-resume-go').tap()
    await settled(page)
    await T('tab-preview').tap()
    await settled(page)
    const text = await words(page)
    t.eq(['Kim Example', 'kim@example.com', 'Baker', 'Baked 400 loaves a night', 'Mar 2019 \u2013 Present'].filter((one) => !text.includes(one)), [], 'the resume has all of it')
    t.ok(await fits(page), 'and the preview fits')
    const file = await download(page, () => T('resume-pdf').tap())
    t.eq([file.name, file.text.slice(0, 5)], ['Kim Example, resume.pdf', '%PDF-'], 'it is saved as a PDF')
    if (reader) t.ok(read(file).includes('Trained three apprentices'), 'and its words can be read')
    await page.context().close()
  },

  'choosing what is on it': async () => {
    const page = await named()
    const T = on(page)
    await go(page, 'resume/r_back')
    t.ok((await words(page)).includes('Kafka') && !(await words(page)).includes('on-call handbook'), 'only what is ticked')
    await T('pick-point', 'p_harbor3').check()
    await settled(page)
    t.ok((await words(page)).includes('on-call handbook'), 'a tick puts a point on it at once')
    await T('pick-entry', 'e_mill').uncheck()
    await settled(page)
    t.eq([(await words(page)).includes('Lantern'), await T('pick-row', 'e_mill').locator(q('pick-point')).first().isVisible()], [false, false], 'a job goes with its points')
    await page.keyboard.press('Control+z')
    await settled(page)
    t.ok((await words(page)).includes('Lantern'), 'and Undo brings it back')
    await T('pick-detail', 'd_h1').check()
    await settled(page)
    t.eq([(await words(page)).includes('Team:'), await T('pick-detail', 'd_h3').count(), await page.locator(q('resume-page')).innerText().then((all) => /142,000|leap second/.test(all))], [true, 0, false], 'a detail can be shown; one that is private is not even offered')
    await T('resume-headline').fill('Backend engineer')
    await settled(page)
    t.ok((await words(page)).includes('Backend engineer'), 'a headline for this resume')
    t.eq(await value(page, 'ws', 'headline'), 'Software engineer', 'and not for the others')
    await go(page, 'resume/r_lead')
    t.ok(!(await words(page)).includes('Kafka'), 'another resume is not changed')
    await page.context().close()
  },

  'by keyboard': async () => {
    const page = await named()
    const T = on(page)
    await go(page, 'entry/e_tide')
    await T('point-new').focus()
    await page.keyboard.type('Wrote the manual')
    await page.keyboard.press('Enter')
    await page.keyboard.type('Drew the icons')
    await page.keyboard.press('Enter')
    await settled(page)
    t.eq([await T('point').count(), await page.evaluate(() => document.activeElement.getAttribute('data-test'))], [4, 'point-new'], 'Enter adds a point and waits for the next')
    await go(page, 'resume/r_back')
    await T('pick-entry', 'e_cert').focus()
    await page.keyboard.press('Space')
    await settled(page)
    t.eq([(await words(page)).includes('Certified'), await T('pick-entry', 'e_cert').evaluate((el) => el === document.activeElement)], [true, true], 'Space ticks, and the focus stays')
    await go(page, 'resume/r_back/look')
    await T('order-row', 'skills').locator(q('order-up')).focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await settled(page)
    const order = await T('order-row').allInnerTexts()
    t.eq([order.indexOf('Skills') < order.indexOf('Projects'), await page.evaluate(() => document.activeElement.closest('li') && document.activeElement.closest('li').textContent)], [true, 'Skills'], 'a section moves twice, and the focus with it')
    await page.context().close()
  },

  'every template, colour and paper': async () => {
    const page = await named()
    const T = on(page)
    await go(page, 'resume/r_back/look')
    for (const look of ['classic', 'compact', 'side', 'dates', 'modern']) {
      await T('look-' + look).click()
      await settled(page)
      const file = await download(page, () => T('resume-pdf').click())
      t.ok((await words(page)).includes('Puddle') && (!reader || read(file).includes('Puddle & Pine Software')), look + ' is drawn, and saved with its words')
    }
    await T('ink-plum').click()
    await T('look-paper-a4').click()
    await T('look-when-year').click()
    await settled(page)
    t.eq([await page.locator(q('preview') + ' [fill="#663673"]').count() > 0, (await words(page)).includes('2017 \u2013 2021')], [true, true], 'the colour and the years')
    await page.emulateMedia({ media: 'print' })
    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
    t.eq([await page.locator(q('print-sheets')).isVisible(), await page.locator(q('print-sheets')).getAttribute('data-size'), await page.locator(q('app-screen')).isVisible()], [true, 'a4', false], 'only the pages are printed')
    t.eq(await page.locator(q('print-sheets') + ' text').allTextContents(), await page.locator(q('preview') + ' text').allTextContents(), 'the same as in the preview')
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
    t.eq(await page.locator(q('print-sheets')).count(), 0, 'and they are gone afterwards')
    await page.context().close()
  },

  'letters of other scripts, and too much for a page': async () => {
    const page = await named()
    const T = on(page)
    await page.evaluate(() => window.planfile.store.tx('Name', (tx) => tx.update('ws', { fullName: 'Łukasz Żółć' })))
    await go(page, 'resume/r_back')
    t.ok((await T('preview-words').textContent()).includes('as a picture'), 'it says that the page becomes a picture')
    const file = await download(page, () => T('resume-pdf').click())
    if (reader) t.ok(read(file).includes('Puddle & Pine Software'), 'its words can be searched all the same')
    await page.evaluate(() => window.planfile.store.tx('Many', (tx) => {
      const ids = Array.from({ length: 60 }, (_, i) => tx.create('point', { entry: 'e_tide', text: 'Point number ' + i }))
      tx.update('r_back', { fit: 'one', points: ids })
    }))
    await settled(page)
    t.ok((await T('record-next').textContent()).startsWith('This is too much for one page'), 'and when it cannot fit, it says so')
    await T('next-any').click()
    await settled(page)
    t.eq(await T('record-next').isVisible(), false, 'as long as it is, is one press away')
    await page.context().close()
  },

  'a detail that is only for me': async () => {
    const page = await named()
    const T = on(page)
    await go(page, 'entry/e_harbor')
    await T('detail', 'd_h2').click()
    await T('edit-detail-own').check()
    await T('edit-detail-close').click()
    await go(page, 'resume/r_back')
    t.ok(!(await words(page)).includes('Kafka, Terraform\u0000') && !(await words(page)).includes('Tools: Go') && (await T('pick-detail', 'd_h2').count()) === 0, 'it leaves the resumes it stood on')
    await go(page, 'entry/e_harbor')
    await T('detail-new').click()
    await T('add-detail-label').fill('Mood')
    await page.keyboard.press('Enter')
    await T('add-detail-value').fill('Good')
    await T('add-detail-go').click()
    await settled(page)
    t.ok((await T('details').innerText()).includes('Mood'), 'a detail with a name of one\u2019s own')
    await page.context().close()
  },

  'the menus': async () => {
    const page = await named()
    const T = on(page)
    const places = await page.locator('nav').first().innerText()
    t.eq(['Jobs', 'Education', 'Projects', 'Certificates', 'Awards', 'Publications', 'Volunteering', 'Other'].filter((one) => !places.includes(one)), [], 'every kind stands in the menu')
    t.ok(!/^More$/m.test(places), 'and none is behind another word')
    await page.getByRole('button', { name: 'Awards' }).first().click()
    await settled(page)
    await T('award-first').click()
    await T('add-entry-title').fill('Best Bread')
    await T('add-entry-go').click()
    await settled(page)
    const id = await page.evaluate(() => location.hash.split('/')[2])
    t.eq([await value(page, id, 'kind'), await T('record-up').textContent()], ['award', 'Awards'], 'a new award')
    await T('record-more').click()
    await T('entry-kind').click()
    await T('change-kind-kind-job').click()
    await T('change-kind-go').click()
    await settled(page)
    t.eq([await value(page, id, 'kind'), await T('record-up').textContent(), (await T('record-tab').innerText()).includes('Company'), (await T('record-tab').innerText()).includes('What you did and achieved')], ['job', 'Jobs', true, true], 'becomes a job, and the page says so')
    await go(page, 'history/more')
    t.eq(await page.locator('.pf-page-title').first().textContent(), 'Certificates', 'the address of the old page still leads somewhere')
    await go(page, 'entry/e_harbor')
    await T('record-more').click()
    await T('entry-copy').click()
    await settled(page)
    const copy = await page.evaluate(() => location.hash.split('/')[2])
    t.eq([copy !== 'e_harbor', await T('point').count(), await page.evaluate((one) => window.planfile.store.children(one, 'detail').filter((rec) => window.planfile.store.value(rec, 'own') === true).length, copy)], [true, 4, 1], 'a copy has its points, and what is private stays private')
    await go(page, 'resume/r_back')
    await T('record-more').click()
    await T('resume-like').click()
    await T('add-resume-name').fill('Another')
    await T('add-resume-go').click()
    await settled(page)
    const like = await page.evaluate(() => location.hash.split('/')[2])
    t.eq([like !== 'r_back', await value(page, like, 'points'), await value(page, like, 'template')], [true, await value(page, 'r_back', 'points'), 'modern'], 'a new one like it')
    await T('record-more').click()
    await T('resume-archive').click()
    await settled(page)
    t.eq(await T('record-state').textContent(), 'In the archive', 'into the archive')
    await T('resume-text').click()
    const plain = await download(page, () => T('text-plain').click())
    await T('resume-text').click()
    const md = await download(page, () => T('text-md').click())
    t.eq([plain.name.endsWith('.txt'), plain.text.includes('EXPERIENCE'), plain.text.includes('**'), md.name.endsWith('.md'), md.text.includes('**110 milliseconds**'), /142,000|leap second/.test(plain.text + md.text)], [true, true, false, true, true, false], 'as text and as Markdown')
    await page.context().close()
  },

  'away and back again': async () => {
    const page = await named()
    const T = on(page)
    await go(page, 'resume/r_back')
    await T('record-more').click()
    await T('resume-delete').click()
    await settled(page)
    t.eq([await page.evaluate(() => location.hash), await page.evaluate(() => !!window.planfile.store.get('r_back'))], ['#/resumes', false], 'a resume is deleted')
    await page.keyboard.press('Control+z')
    await settled(page)
    t.ok(await page.evaluate(() => !!window.planfile.store.get('r_back')), 'and comes back')
    await go(page, 'entry/e_mill')
    await T('record-more').click()
    await T('entry-delete').click()
    await settled(page)
    t.eq(await page.evaluate(() => location.hash), '#/history/job', 'a job is deleted from its own page')
    await go(page, 'resume/r_back')
    t.ok(!(await words(page)).includes('Lantern'), 'and is gone from the resume')
    await page.context().close()
  },
}
const wanted = process.env.STORY
await Promise.all(Object.entries(stories).filter(([name]) => !wanted || name.includes(wanted)).map(([name, run]) => run().catch((err) => t.ok(false, name + ' :: ' + String(err.message).split('\n').slice(0, 6).join(' | ')))))
await b.close()
t.done()
