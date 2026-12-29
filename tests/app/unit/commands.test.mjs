// The commands for a terminal (src/commands), on files in memory.
import { suite } from '../../lib/assert.mjs'
import { tool } from '../../lib/app.mjs'
import { distText } from '../../lib/browser.mjs'
import { PERSON, SAMPLE } from '../sample.mjs'

const t = suite('commands')
const files = { app: distText() }
const run = (...args) => tool(files, args)
run('new', 'w', '--name', 'Mine', '--from', 'app')
t.eq(run('apply', 'w', '--ops', JSON.stringify([PERSON, ...SAMPLE])).code, 0, 'the sample goes in')

t.eq(run('resumes', 'w').out.split('\n')[0], 'r_back\tBackend jobs\tBluelamp Data, Olive Street Bank', 'the resumes, and where each went')
const all = run('show', 'w').out
t.ok(all.startsWith('# Robin Sample\n\nSoftware engineer\n') && all.includes('### Software engineer, Mill & Lantern\nJun 2017 \u2013 Feb 2021 | Portland, Oregon'), 'everything there is')
t.ok(!/142,000|No room to grow|leap second/.test(all + run('export', 'w', '--md').out), 'but not what is only for the person')
const one = run('show', 'w', '--resume', 'backend JOBS').out
t.ok(one.includes('110 milliseconds') && !one.includes('on-call handbook') && !one.includes('Bluelamp'), 'what stands on one resume')
t.eq([run('show', 'w', '--resume', 'nope').code !== 0, run('pdf', 'w').code !== 0], [true, true], 'a resume that is not there, or not said')

const job = run('job', 'w', 'Consultant', '--at', 'North Pier', '--from', '2014-02', '--to', '2014-12')
t.ok(job.code === 0 && job.out.includes('added "Consultant, North Pier" (Experience)'), 'a new job')
t.ok(run('point', 'w', 'north pier', 'One\n- Two').out.includes('added 2 bullet points to "Consultant, North Pier"'), 'points for it, by its company')
t.ok(run('detail', 'w', 'Consultant', 'Salary', '99 an hour', '--own').out.includes('only for yourself'), 'a detail of one\u2019s own')
t.ok(!run('show', 'w').out.includes('99 an hour'), 'that is not shown')
t.ok(run('used', 'w', 'north pier', 'Go, Lua').out.includes('linked 2 skills to "Consultant, North Pier"') && run('show', 'w').out.includes('- Skills: Go, Lua'), 'the skills used there')
t.eq([['job', 'w', ' '], ['job', 'w', 'X', '--from', 'soon'], ['job', 'w', 'X', '--from', 'now'], ['job', 'w', 'X', '--from', '2020', '--to', '2019'], ['job', 'w', 'X', '--kind', 'hobby'], ['point', 'w', 'nobody', 'x'], ['point', 'w', 'north pier', ' ']].map((args) => run(...args).code !== 0), Array(7).fill(true), 'what makes no sense is refused')

t.ok(run('pdf', 'w', '--resume', 'r_back', '--out', 'a.pdf').out.startsWith('wrote a.pdf: 2 pages'), 'a PDF')
t.ok(files['a.pdf'].startsWith('%PDF-') && files['a.pdf'].trimEnd().endsWith('%%EOF'), 'that is one')
t.eq([run('pdf', 'w', '--resume', 'r_back', '--out', 'a.pdf').code !== 0, run('pdf', 'w', '--resume', 'r_back', '--out', 'a.pdf', '--force').code], [true, 0], 'a file that is there is replaced only when that is said')
run('pdf', 'w', '--resume', 'r_back')
run('pdf', 'w', '--for', 'bluelamp data')
run('pdf', 'w', '--for', 'bluelamp data', '--letter')
t.eq(Object.keys(files).filter((name) => name.startsWith('Robin')), ['Robin Sample, resume.pdf', 'Robin Sample, resume, Bluelamp Data.pdf', 'Robin Sample, cover letter, Bluelamp Data.pdf'], 'each has a name of its own')
t.eq([run('pdf', 'w', '--letter').code !== 0, run('pdf', 'w', '--for', 'Fernhill Library').code !== 0, run('pdf', 'w', '--for', 'nobody').code !== 0], [true, true, true], 'a paper that is not there is no file')
t.eq(run('applications', 'w').out.split('\n').slice(0, 3), ['a_blue\tBluelamp Data, Backend engineer\tInterview 2026-12-04\tBackend jobs', 'a_kite\tKite & Anchor Insurance of the Northern Coast, Engineering lead\tApplied 2026-12-01\tA resume with a name that is long enough to need more room than a small screen has', 'a_fern\tFernhill Library, Developer\tNot sent yet'], 'the applications')
files['page.html'] = '<html><head><script type="application/ld+json">' + JSON.stringify({ '@type': 'JobPosting', title: 'Night baker', hiringOrganization: { name: 'Corner Bread' }, description: '<p>Bake <b>bread</b></p>' }) + '</' + 'script></head><body></body></html>'
t.ok(run('application', 'w', '--posting', 'page.html', '--resume', 'r_back').out.includes('added the application to "Corner Bread, Night baker", with its posting'), 'an application from a page that was saved')
t.ok(run('list', 'w', '--type', 'application', '--where', 'company=Corner Bread', '--json').out.includes('Bake **bread**'), 'which is kept')
t.ok(run('application', 'w', '--email', 'Dana Smith <dana@corner-stone.example>', '--resume', 'r_back').out.includes('added the application to "Corner Stone"') && run('list', 'w', '--type', 'application', '--where', 'reach=dana@corner-stone.example', '--json').out.includes('Dana Smith'), 'or from an address alone')
t.ok(run('application', 'w', '--email', 'dana').code !== 0, 'if it is one')
t.eq([run('application', 'w').code !== 0, run('application', 'w', 'X', '--resume', 'nope').code !== 0], [true, true], 'without a company there is none')
t.ok(!/Bluelamp|Corner Bread|Kite/.test(run('show', 'w').out + run('show', 'w', '--resume', 'r_back').out + run('export', 'w', '--md').out), 'what is shown of a history names nobody somebody applied to')
run('apply', 'w', '--ops', JSON.stringify([{ op: 'update', id: 'ws', fields: { fullName: '山田' } }]))
const foreign = run('pdf', 'w', '--resume', 'r_back', '--out', 'b.pdf')
t.ok(foreign.code !== 0 && foreign.out.includes('Open it in a browser') && !('b.pdf' in files), 'letters it cannot write are said, and nothing is written')
t.done()
