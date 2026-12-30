// A resume and a letter as a Word file (src/parts/docx.js): read back as XML by a program that is not ours.
import { execFileSync } from 'node:child_process'
import { suite } from '../../lib/assert.mjs'
import { createClock } from '../../../src/core/clock.js'
import { emptyData } from '../../../src/core/format.js'
import { createStore } from '../../../src/core/store.js'
import { SCHEMA } from '../../../src/core/version.js'
import { letterContent } from '../../../src/parts/apply-read.js'
import { docxOf } from '../../../src/parts/docx.js'
import { contentOf } from '../../../src/parts/resume-read.js'
import { TEMPLATES } from '../../../src/parts/resume.js'
import { filesIn } from '../../../src/parts/zip.js'
import { PERSON, SAMPLE } from '../sample.mjs'

const t = suite('docx')
const now = () => Date.UTC(2026, 11, 29)
const store = createStore({ data: emptyData(SCHEMA), clock: createClock({ now, client: 'aaaa' }), now, rand: Math.random })
store.tx('Sample', (tx) => {
  tx.update('ws', PERSON.fields)
  for (const one of SAMPLE) tx.create(one.type, one.fields, { id: one.id })
})
/** What a reader finds: [style, text] of each paragraph, the links, the names of the files. Everything has to be well-formed XML. */
const read = (bytes) => JSON.parse(execFileSync('python3', ['-I', '-c', `
import sys, io, json, zipfile
from xml.etree import ElementTree as E
z = zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
all = {n: E.fromstring(z.read(n)) for n in z.namelist()}
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
rel = {r.get('Id'): r.get('Target') for r in all['word/_rels/document.xml.rels']}
styles = [s.get(W + 'styleId') for s in all['word/styles.xml'].iter(W + 'style')]
paras = [[p.find(W + 'pPr/' + W + 'pStyle').get(W + 'val'), ''.join(e.text or '' if e.tag == W + 't' else '\\t' for e in p.iter() if e.tag == W + 't' or (e.tag == W + 'tab' and not e.get(W + 'pos')))] for p in all['word/document.xml'].iter(W + 'p')]
links = [[''.join(x.text for x in l.iter(W + 't')), rel[l.get(R + 'id')]] for l in all['word/document.xml'].iter(W + 'hyperlink')]
page = all['word/document.xml'].find('.//' + W + 'pgSz')
print(json.dumps({'names': z.namelist(), 'styles': styles, 'paras': paras, 'links': links, 'page': [page.get(W + 'w'), page.get(W + 'h')], 'bold': [''.join(x.text for x in r.iter(W + 't')) for r in all['word/document.xml'].iter(W + 'r') if r.find(W + 'rPr/' + W + 'b') is not None and r.find(W + 'rPr/' + W + 'b').get(W + 'val') is None]}))
`], { input: bytes, encoding: 'utf8' }))
const content = () => contentOf(store, store.get('r_back'))

const got = read(docxOf(content(), { title: 'Robin & "Co" <x>', author: 'Robin', at: '2026-12-29T10:00:00.000Z' }))
const texts = got.paras.map(([, text]) => text)
t.eq(got.paras.slice(0, 3), [['Title', 'Robin Sample'], ['Subtitle', 'Software engineer'], ['Contact', 'robin@example.com  \u00b7  (555) 010-0142  \u00b7  Portland, Oregon  \u00b7  github.com/robin-sample']], 'who it is')
t.eq(got.paras.filter(([style]) => style === 'Heading1').map(([, text]) => text), ['Summary', 'Experience', 'Projects', 'Education', 'Skills'], 'the sections are headings, in the order of the resume')
t.eq([got.paras.find(([style]) => style === 'Heading2')[1], texts.includes('Quayside Tracking  \u00b7  quayside.example.com\tRemote')], ['Senior software engineer\tMar 2021 \u2013 Present', true], 'the dates stand behind a tab')
t.eq([got.paras.filter(([style]) => style === 'ListBullet').length, got.bold.includes('110 milliseconds'), texts.some((text) => text.includes('**'))], [7, true, false], 'the bullet points are a list, and what is bold is bold')
t.ok(got.links.some(([text, to]) => text === 'robin@example.com' && to === 'mailto:robin@example.com') && got.links.some(([, to]) => to === 'https://quayside.example.com'), 'links lead where they say', got.links)
t.eq(got.paras.map(([style]) => style).filter((style) => !got.styles.includes(style)), [], 'every style that is used is there')
t.ok(!/142,000|leap second|Bluelamp|No room to grow/.test(JSON.stringify(got)), 'nothing in it that is only for the person')
t.ok(Buffer.compare(Buffer.from(docxOf(content())), Buffer.from(docxOf(content()))) === 0, 'the same resume is the same file')

for (const template of TEMPLATES) {
  store.tx('Template', (tx) => tx.update('r_back', { template, paper: 'a4' }))
  const one = read(docxOf(content()))
  t.eq([one.paras.filter(([style]) => style === 'Heading1').length, one.page], [5, ['11906', '16838']], template + ': all of it, in one column, on A4')
}
store.tx('Odd', (tx) => {
  tx.update('p_harbor1', { text: 'A <b>&amp;</b> "quote" \u0007\ud800 [bad](javascript:alert(1)) [good](https://a.example/?a=1&b=2)' })
  tx.update('e_harbor', { about: 'First line.\n\n- one\n- two' })
})
const odd = read(docxOf(content()))
t.ok(odd.paras.some(([style, text]) => style === 'ListBullet' && text.startsWith('A <b>&amp;</b> "quote" ') && text.endsWith('good')), 'letters that mean something to XML are letters', odd.paras.slice(4, 12))
t.eq([odd.links.some(([, to]) => /javascript/i.test(to)), odd.links.some(([, to]) => to === 'https://a.example/?a=1&b=2')], [false, true], 'a link that would run something is none')
t.ok(odd.paras.some(([style, text]) => style === 'ListBullet' && text === 'two'), 'strokes in a description are a list')

const letter = read(docxOf(letterContent(store, store.get('a_blue'), '2026-12-29')))
t.eq([letter.paras[3], letter.paras[4], letter.paras[5], letter.paras.at(-1)], [['Letter', '29 December 2026'], ['Letter', 'Imani Fields'], ['Lines', 'Bluelamp Data'], ['Letter', 'Robin Sample']], 'a cover letter is one, too')
t.done()
