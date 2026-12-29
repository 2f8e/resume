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

t.eq(run('resumes', 'w').out.split('\n')[0], 'r_back\tBackend jobs\tBackend engineer, Bluelamp Data', 'the resumes')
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
t.eq([['job', 'w', ' '], ['job', 'w', 'X', '--from', 'soon'], ['job', 'w', 'X', '--from', 'now'], ['job', 'w', 'X', '--from', '2020', '--to', '2019'], ['job', 'w', 'X', '--kind', 'hobby'], ['point', 'w', 'nobody', 'x'], ['point', 'w', 'north pier', ' ']].map((args) => run(...args).code !== 0), Array(7).fill(true), 'what makes no sense is refused')

t.ok(run('pdf', 'w', '--resume', 'r_back', '--out', 'a.pdf').out.startsWith('wrote a.pdf: 2 pages'), 'a PDF')
t.ok(files['a.pdf'].startsWith('%PDF-') && files['a.pdf'].trimEnd().endsWith('%%EOF'), 'that is one')
t.eq([run('pdf', 'w', '--resume', 'r_back', '--out', 'a.pdf').code !== 0, run('pdf', 'w', '--resume', 'r_back', '--out', 'a.pdf', '--force').code], [true, 0], 'a file that is there is replaced only when that is said')
run('pdf', 'w', '--resume', 'r_back')
t.ok('Robin Sample, resume, Bluelamp Data.pdf' in files, 'it has a name of its own')
run('apply', 'w', '--ops', JSON.stringify([{ op: 'update', id: 'ws', fields: { fullName: '山田' } }]))
const foreign = run('pdf', 'w', '--resume', 'r_back', '--out', 'b.pdf')
t.ok(foreign.code !== 0 && foreign.out.includes('Open it in a browser') && !('b.pdf' in files), 'letters it cannot write are said, and nothing is written')
t.done()
