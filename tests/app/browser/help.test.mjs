// The match, the check and the help of an AI model as somebody uses them. The model is played here: nothing leaves the computer.
import { suite } from '../../lib/assert.mjs'
import { launchApp, q, settled } from '../../lib/app.mjs'
import { PERSON } from '../sample.mjs'

const t = suite('help-pages')
const b = await launchApp()
const NOW = new Date(2026, 11, 29, 10, 0).getTime()
/** `model(body)` → what it answers, as { status, content } */
const open = async (opts, model = () => ({ content: '{}' })) => {
  const page = await b.open(opts)
  page.setDefaultTimeout(4000)
  page.asked = []
  await page.route('http://localhost:4999/**', async (route) => {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (route.request().url().endsWith('/models')) return route.fulfill({ status: 200, headers, body: JSON.stringify({ data: [{ id: 'small', created: 1 }, { id: 'large', created: 2 }] }) })
    const body = JSON.parse(route.request().postData())
    page.asked.push(body)
    const { status = 200, content, wait = 0 } = model(body, page.asked.length)
    if (wait) await new Promise((done) => setTimeout(done, wait))
    return route.fulfill({ status, headers, body: status === 200 ? JSON.stringify({ choices: [{ message: { content }, finish_reason: 'stop' }] }) : JSON.stringify({ error: { message: content } }) }).catch(() => {})
  })
  await page.evaluate(([fields, now]) => {
    window.__ctx.now = () => now
    window.planfile.store.tx('Name', (tx) => tx.update('ws', fields))
  }, [PERSON.fields, NOW])
  await settled(page)
  return page
}
const go = async (page, path) => {
  await page.evaluate((to) => window.__ctx.go(to), path)
  await settled(page)
}
const on = (page) => (name, id) => page.locator(q(name) + (id ? '[data-id="' + id + '"]' : ''))
const value = (page, id, field) => page.evaluate(([one, name]) => window.planfile.store.value(window.planfile.store.get(one), name), [id, field])
const fits = (page) => page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth && Array.from(document.querySelectorAll('.pf-page, .pf-sheet')).every((el) => el.scrollWidth <= el.clientWidth + 1))
const connect = (page) => page.evaluate(() => window.__ctx.services.connect('ownai', { address: 'http://localhost:4999' }))

const stories = {
  'the posting beside the resume, on a small phone': async () => {
    const page = await open({ width: 320, height: 700, touch: true })
    const T = on(page)
    await page.evaluate(() => window.planfile.store.tx('Posting', (tx) => tx.update('a_blue', { posting: 'We use Go, TypeScript, PostgreSQL and Kubernetes.' })))
    await go(page, 'application/a_blue')
    t.ok((await T('tab-match').innerText()).includes('2 of 3'), 'the tab says how many of the skills they name are shown')
    await T('tab-match').tap()
    await settled(page)
    t.eq([await T('match-shown').innerText(), await T('match-put').allInnerTexts(), await T('match-have').allInnerTexts(), await fits(page)], ['Go\nPostgreSQL', ['TypeScript'], ['Kubernetes'], true], 'what is shown, what is not, and what else they name')
    await T('match-put').tap()
    await settled(page)
    t.eq([(await value(page, 'r_back', 'skills')).includes('b_ts'), await T('match-put').count()], [true, 0], 'one press puts a skill on the resume')
    await T('match-have').tap()
    t.eq(await T('add-skill-name').inputValue(), 'Kubernetes', 'or writes down one that was missing')
    await T('add-skill-go').tap()
    await settled(page)
    t.ok((await T('match-shown').innerText()).includes('Kubernetes'), 'which goes on the resumes that take what is new')
    await go(page, 'application/a_kite/match')
    t.ok(await T('match-posting').isVisible(), 'without a posting it asks for one')
    await page.context().close()
  },

  'the check': async () => {
    const page = await open({ width: 320, height: 700, touch: true })
    const T = on(page)
    await page.evaluate(() => window.planfile.store.tx('Slips', (tx) => {
      tx.update('p_mill1', { text: 'Making the search four times faster on Github.' })
      tx.update('p_mill2', { text: 'Using Python, SQL, Redis and AWS' })
      tx.update('r_back', { jobSkills: true })
    }))
    await go(page, 'resume/r_back')
    t.ok(/Check\s*\d/.test(await T('tab-check').innerText()), 'the tab says how much there is')
    await T('tab-check').tap()
    await settled(page)
    const kinds = () => T('finding').evaluateAll((all) => all.map((el) => el.dataset.kind))
    t.eq([await kinds(), await fits(page)], [['tense', 'spelling', 'tools', 'stops'], true], 'each slip stands there')
    await T('check-fix-all').tap()
    await settled(page)
    t.eq([await value(page, 'p_mill1', 'text'), await kinds()], ['Made the search four times faster on GitHub', ['tools']], 'what is clear is corrected in one press')
    t.eq([(await T('finding').innerText()).includes('Only here: Redis, AWS'), await T('finding-ai').count()], [true, 0], 'a list of tools is not to be worded better: it says what the skills below do not')
    await T('finding-off').tap()
    await settled(page)
    t.eq([(await value(page, 'r_back', 'points')).includes('p_mill2'), await page.evaluate(() => !!window.planfile.store.get('p_mill2'))], [false, true], 'it can be taken off this resume, and stays with the job')
    await page.evaluate(() => window.planfile.store.undo())
    await settled(page)
    await T('finding-fine').tap()
    await settled(page)
    t.ok((await page.locator(q('record-tab')).innerText()).includes('Nothing to say'), 'what is fine is put aside')
    await page.evaluate(() => window.planfile.store.undo())
    await settled(page)
    t.eq((await kinds()).length, 1, 'and comes back with Undo')
    await page.context().close()
  },

  'on top, and named once': async () => {
    const page = await open()
    const T = on(page)
    await go(page, 'resume/r_back')
    const drawn = () => page.locator(q('preview') + ' text').allTextContents().then((all) => all.join(' '))
    await T('pick-row', 'e_tide').locator(q('pick-pin')).click()
    await settled(page)
    t.ok((await drawn()).indexOf('Junior developer') < (await drawn()).indexOf('Senior software engineer'), 'a job can stand above the others')
    t.eq(await T('pick-row').first().getAttribute('data-id'), 'e_tide', 'and does so in the list, too')
    await page.evaluate(() => window.planfile.store.tx('Same', (tx) => tx.update('e_mill', { org: 'Quayside Tracking' })))
    await go(page, 'resume/r_back/look')
    await T('look-one-org').check()
    await settled(page)
    t.eq((await drawn()).split('Quayside Tracking').length - 1, 1, 'a company with two roles is named once')
    await page.context().close()
  },

  'without a model, to the connection and back': async () => {
    const page = await open({ width: 320, height: 700, touch: true }, () => ({ content: JSON.stringify({ wordings: ['Made the search four times faster by moving it to its own index.'], asks: [] }) }))
    const T = on(page)
    await go(page, 'entry/e_mill/write')
    await T('point', 'p_mill1').locator(q('point-menu')).tap()
    await T('point-better').tap()
    t.ok((await T('ai-point-none').textContent()).includes('Nothing is sent before you press'), 'without a model it says what is needed')
    await T('ai-point-connect').tap()
    await page.locator(q('fm-step') + ' li[data-id="ownai"] ' + q('set-connect')).tap()
    await T('fm-service-address').fill('http://localhost:4999')
    await T('fm-service-go').tap()
    await T('fm-service-model').waitFor()
    t.eq([await T('fm-service-model').inputValue(), page.asked.length], ['large', 0], 'a server of one\\u2019s own is connected, and nothing was asked of it')
    await T('fm-service-done').tap()
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await settled(page)
    await T('point', 'p_mill1').locator(q('point-menu')).tap()
    await T('point-better').tap()
    t.ok((await T('ai-point-sends').textContent()).startsWith('Goes to large at localhost:4999: this bullet point'), 'it says what goes where')
    await T('ai-point-see').tap()
    const all = await T('ai-point-all').textContent()
    t.ok(all.includes('Made the search four times faster') && all.includes('Use only the facts') && page.asked.length === 0, 'all of it can be read before it goes')
    t.ok(await fits(page), 'on a small phone')
    await T('ai-point-go').tap()
    await T('ai-wording').waitFor()
    t.eq([page.asked.length, all.startsWith(page.asked[0].messages[1].content)], [1, true], 'one press asks once, with what was shown')
    t.eq(await value(page, 'p_mill1', 'text'), 'Made the search four times faster by moving it to an index of its own', 'and nothing is changed by that')
    await T('ai-take').tap()
    await settled(page)
    t.eq(await value(page, 'p_mill1', 'text'), 'Made the search four times faster by moving it to its own index.', 'until somebody takes it')
    await page.evaluate(() => window.planfile.store.undo())
    t.ok((await value(page, 'p_mill1', 'text')).endsWith('an index of its own'), 'which is one step of undo')
    // for one resume: the posting of the application it goes with is what the wording is for
    await go(page, 'resume/r_back/content')
    await T('pick-wording', 'p_mill1').tap()
    t.ok((await T('wording-ai').textContent()).includes('for Bluelamp Data'), 'on a resume it says for whom')
    t.ok(await T('wording-ai').evaluate((el) => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().right <= innerWidth), 'and has room for that')
    await T('wording-ai').tap()
    await T('ai-point-go').tap()
    await T('ai-wording').waitFor()
    t.ok(page.asked.at(-1).messages[1].content.includes('<posting>'), 'the posting goes along')
    await T('ai-keep').first().tap()
    await settled(page)
    t.eq([(await value(page, 'p_mill1', 'text')).endsWith('an index of its own'), (await value(page, 'r_back', 'wordings')).length], [true, 1], 'taken for that resume, the usual wording stays')
    await page.context().close()
  },

  'answers, questions and a word to them, from a model': async () => {
    const page = await open({}, (body) => ({ content: JSON.stringify(
      /application forms ask/.test(body.messages[0].content) ? { text: 'I like bread and Kubernetes.', asks: ['Since when?'] }
        : /prepare somebody/.test(body.messages[0].content) ? { questions: [{ question: 'Why Go?', tip: 'Say what you built.', where: ['1', '99'] }], theirs: ['Who is on call?'] }
          : { paragraphs: ['Thank you for the talk.', 'I would like to go on.'] }) }))
    const T = on(page)
    await connect(page)
    await page.evaluate(() => window.planfile.store.tx('Answer', (tx) => tx.create('answer', { kind: 'form', title: 'Why us?' }, { id: 'q_1' })))
    await go(page, 'applications/answers')
    await page.getByText('Why us?').click()
    await T('answer-ai').click()
    await T('ai-answer-go').click()
    await T('ai-draft').waitFor()
    t.ok((await T('ai-doubt').textContent()).includes('Kubernetes'), 'what nobody wrote is marked in an answer')
    await T('ai-take').click()
    await settled(page)
    t.eq(await value(page, 'q_1', 'text'), 'I like bread and Kubernetes.', 'an answer is taken over')
    await go(page, 'application/a_blue/prepare')
    await T('prepare-ai').click()
    await T('ai-prepare-go').click()
    await T('ai-question').waitFor()
    t.ok((await T('ai-question').innerText()).includes('Rebuilt the position service'), 'a question stands with what answers it')
    await T('ai-put').first().click()
    await T('ai-put').last().click()
    await T('ai-done').click()
    t.eq(await page.evaluate(() => window.planfile.store.children('a_blue', 'question').map((one) => [one.title, one.ask === true])), [['Why Go?', false], ['Who is on call?', true]], 'each goes down with a press')
    await T('record-more').click()
    await T('application-ask').click()
    await T('note-ai').click()
    await T('ai-note-go').click()
    await T('ai-take').click()
    t.eq(await T('note-text').inputValue(), 'Hi Imani,\n\nThank you for the talk.\n\nI would like to go on.\n\nBest regards,\nRobin Sample', 'the greeting and the name are put in here')
    t.ok(!/Robin|Imani/.test(JSON.stringify(page.asked)), 'and no model was told them')
    await page.context().close()
  },

  'an old resume sorted by a model': async () => {
    const page = await open({}, () => ({ content: JSON.stringify({ summary: '', entries: [{ kind: 'job', title: 'Baker', org: 'Corner Bread', place: '', start: '2021', end: 'now', about: '', points: ['Baked bread'] }], skills: [] }) }))
    const T = on(page)
    await connect(page)
    await page.evaluate(() => window.__ctx.go('resumes'))
    await page.keyboard.press('n')
    await page.getByRole('menuitem', { name: 'From an old resume' }).or(page.getByRole('button', { name: 'From an old resume' })).first().click()
    await T('import-text').fill('Kim Example\nkim@example.com\nI worked for Corner Bread as a baker since 2021. Baked bread.')
    await T('import-read').click()
    await T('import-ai').click()
    await T('ai-sort-go').click()
    await T('ai-take').click()
    t.ok(!JSON.stringify(page.asked).includes('Kim') && !JSON.stringify(page.asked).includes('kim@'), 'the name and the address stay here')
    t.ok((await T('import-found').innerText()).includes('Corner Bread'), 'what came back is looked through like the rest')
    t.eq(await page.evaluate(() => window.planfile.store.list('entry').some((one) => one.org === 'Corner Bread')), false, 'and nothing is kept by itself')
    await T('import-go').click()
    await settled(page)
    t.eq(await page.evaluate(() => window.planfile.store.list('entry').some((one) => one.org === 'Corner Bread')), true, 'until somebody takes it over')
    await page.context().close()
  },

  'what a model makes up, and when it fails': async () => {
    let turn = 0
    const page = await open({}, () => [
      { status: 401, content: 'bad key' },
      { content: 'I would rather talk.' },
      { content: '{}', wait: 3000 },
      { content: JSON.stringify({ wordings: ['Made the search 12 times faster with Elasticsearch and Kubernetes.', '<|channel|>'], asks: ['How many people used it each day?'] }) },
    ][Math.min(turn++, 3)])
    const T = on(page)
    await connect(page)
    await go(page, 'entry/e_mill')
    await T('point', 'p_mill1').locator(q('point-menu')).click()
    await T('point-better').click()
    await T('ai-point-go').click()
    await T('ai-point-failed').waitFor()
    t.ok((await T('ai-point-failed').textContent()).includes('does not take this key'), 'a key that is not taken')
    await T('ai-point-go').click()
    await page.waitForFunction(() => /in the form/.test(document.querySelector('[data-test="ai-point-failed"]').textContent))
    await T('ai-point-go').click()
    await T('ai-point-stop').click()
    await T('ai-point-go').waitFor()
    t.eq([await T('ai-point-failed').isVisible(), await T('ai-wording').count()], [false, 0], 'it can be stopped')
    await T('ai-point-go').click()
    await T('ai-wording').first().waitFor()
    t.eq([await T('ai-wording').count(), (await T('ai-doubt').textContent()).includes('12, Kubernetes'), (await T('ai-asks').innerText()).includes('How many people')], [1, true, true], 'what it made up is marked, what is broken left out, and what would help is asked')
    await page.context().close()
  },

  'a letter and a comparison': async () => {
    const page = await open({}, (body) => ({ content: JSON.stringify(/draft a cover letter/.test(body.messages[0].content) ? { paragraphs: ['Your lamps are why I write to you.', 'I moved a database without downtime.'], asks: [] } : { asks: [{ ask: 'Own a service', shown: 'yes', where: ['1', '[2]', '99'], say: 'You rebuilt one.' }, { ask: 'Rust', shown: 'no', where: [], say: 'Nothing says so.' }] }) }))
    const T = on(page)
    await connect(page)
    await go(page, 'application/a_fern/letter')
    await T('letter-ai').click()
    await T('ai-letter-wish').fill('I live next door')
    await T('ai-letter-go').click()
    await T('ai-draft').waitFor()
    t.ok(page.asked[0].messages[1].content.includes('I live next door'), 'what somebody adds goes along')
    await T('ai-take').click()
    await settled(page)
    t.eq(await value(page, 'a_fern', 'letter'), 'Dear Hiring Manager,\n\nYour lamps are why I write to you.\n\nI moved a database without downtime.', 'a draft becomes the letter')
    await go(page, 'application/a_blue/match')
    await T('match-ai').click()
    await T('ai-match-go').click()
    await T('ai-ask').first().waitFor()
    const all = await T('ai-match-result').innerText()
    t.ok(all.includes('You show it') && all.includes('Rebuilt the position service') && all.includes('Not there') && !all.includes('undefined'), 'what they ask for stands beside what shows it')
    await page.context().close()
  },
}
const wanted = process.env.STORY
await Promise.all(Object.entries(stories).filter(([name]) => !wanted || name.includes(wanted)).map(([name, run]) => run().catch((err) => t.ok(false, name + ' :: ' + String(err.message).split('\n').slice(0, 6).join(' | ')))))
await b.close()
t.done()
