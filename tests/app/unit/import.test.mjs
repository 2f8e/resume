// Reading in an old resume (src/parts/read-*.js, import.js): PDFs as several programs write them, Word files, texts, LinkedIn's tables.
import { deflateSync } from 'node:zlib'
import { suite } from '../../lib/assert.mjs'
import { createClock } from '../../../src/core/clock.js'
import { emptyData } from '../../../src/core/format.js'
import { createStore } from '../../../src/core/store.js'
import { SCHEMA } from '../../../src/core/version.js'
import { sortedByModel } from '../../../src/parts/ai-questions.js'
import { docxOf } from '../../../src/parts/docx.js'
import { compared, readOld, readPasted, takeOver } from '../../../src/parts/import.js'
import { pdfOf } from '../../../src/parts/pdf.js'
import { readTable } from '../../../src/parts/read-linkedin.js'
import { calm, datesIn, sectionOf } from '../../../src/parts/read-resume.js'
import { layOut } from '../../../src/parts/resume-layout.js'
import { contentOf } from '../../../src/parts/resume-read.js'
import { TEMPLATES } from '../../../src/parts/resume.js'
import { zipOf } from '../../../src/parts/zip.js'
import { PERSON, SAMPLE } from '../sample.mjs'

const t = suite('import')
const now = () => Date.UTC(2026, 11, 29)
let seed = 7
const fresh = () => createStore({ data: emptyData(SCHEMA), clock: createClock({ now, client: 'aaaa' }), now, rand: () => ((seed = (seed * 48271) % 2147483647) / 2147483647) })
const bytes = (text) => Uint8Array.from(text, (c) => c.charCodeAt(0) & 255)
const why = async (run) => {
  try {
    await run()
    return 'nothing'
  } catch (err) {
    return err.message
  }
}
const brief = (draft) => draft.entries.map((one) => [one.kind, one.title, one.org, one.place, one.start, one.end, one.points.length].join('|'))

// ---- the words that rules go by ----
t.eq(['Work Experience', 'EXPERIENCE', 'Employment History', 'Education & Training', 'Technical Skills', 'Volunteer & Leadership Experience', 'Licenses and Certifications', 'About Me', 'Projects', 'Honors & Awards', 'References', 'Languages'].map(sectionOf), ['job', 'job', 'job', 'education', 'skills', 'volunteer', 'certificate', 'summary', 'project', 'award', 'none', 'skills'], 'what sections are called')
t.eq(['Project Manager', 'Experience with Go.', 'Software engineer', 'Head of Education', 'Skills used every day at work here', ''].map(sectionOf), [null, null, null, null, null, null], 'and what is none')
t.eq(['Engineer\tMar 2021 \u2013 Present', 'June 2019 to July 2020', '03/2015 - 11/2016 Baker', 'Acme (2012-2014)', 'Sept. 2010 \u2010 Jan. 2011', 'Summer 2009 - Fall 2010', 'Acme since 2018', '2021-03 \u2013 2022-04', 'Led 2000 people'].map((text) => { const one = datesIn(text); return one && [one.start, one.end, one.rest].join('|') }), ['2021-03|now|Engineer', '2019-06|2020-07|', '2015-03|2016-11|Baker', '2012|2014|Acme', '2010-09|2011-01|', '2009|2010|', '2018|now|Acme', '2021-03|2022-04|', null], 'dates as people write them')
t.eq([datesIn('B.A., 2012', true).start, datesIn('B.A., 2012'), datesIn('Built 2012 boats', true)], ['2012', null, null], 'a single year is a date only where one may stand')
t.eq(['SENiOR PHP DEVELOPER/LiNUX ADMiN', 'HEAD OF THE KITCHEN', 'iOS Engineer', 'McDonald', 'IBM'].map(calm), ['Senior PHP Developer/Linux Admin', 'Head of the Kitchen', 'iOS Engineer', 'McDonald', 'IBM'], 'capitals that were only the look of it')

// ---- there and back again: what this app writes, it reads ----
{
  const store = fresh()
  store.tx('Sample', (tx) => {
    tx.update('ws', PERSON.fields)
    for (const one of SAMPLE) tx.create(one.type, one.fields, { id: one.id })
  })
  const want = ['job|Senior software engineer|Quayside Tracking|Remote|2021-03|now|3', 'job|Software engineer|Mill & Lantern|Portland, Oregon|2017-06|2021-02|2', 'job|Junior developer|Puddle & Pine Software|Astoria, Oregon|2015-01|2017-05|1']
  for (const template of TEMPLATES) {
    store.tx('Template', (tx) => tx.update('r_back', { template }))
    const content = contentOf(store, store.get('r_back'))
    const pdf = await readOld(bytes(pdfOf(layOut(content), { title: 'x', author: 'x', at: '2026-12-29T10:00:00Z' })))
    t.eq([pdf.draft.name, pdf.draft.headline, brief(pdf.draft).slice(0, 3), pdf.draft.entries.length, pdf.draft.skills.map((one) => one.name).join(), pdf.draft.left], ['Robin Sample', 'Software engineer', want, 5, 'Go,Python,SQL,PostgreSQL,Kafka,Terraform,Docker', []], 'a PDF of the template ' + template)
    const word = await readOld(docxOf(content))
    t.eq([word.draft.name, brief(word.draft).slice(0, 3), word.draft.skills.length], ['Robin Sample', want, 7], 'a Word file of it')
  }
  const { draft } = await readOld(docxOf(contentOf(store, store.get('r_back'))))
  t.eq(draft.contacts.map((one) => one.kind + ' ' + one.value).sort(), ['email robin@example.com', 'github robin-sample', 'phone (555) 010-0142', 'place Portland, Oregon'], 'how to reach them')
  t.eq([draft.entries[0].points[0], draft.entries[0].details, draft.entries[0].about], ['Rebuilt the position service in Go and cut its answer time from 900 to 110 milliseconds', [{ label: 'Tools', value: 'Go, PostgreSQL, Kafka, Terraform' }], 'Tracks forty thousand containers a day for ports on three coasts.'], 'the words of a job')
  const again = compared(store, draft)
  t.eq([again.entries.every((one) => one.there), again.skills.every((one) => one.there), again.contacts.every((one) => one.there), again.name.there, again.summary.there], [true, true, true, true, true], 'what is in the file already is known')

  // into an empty file
  const empty = fresh()
  const resume = empty.tx('Resume', (tx) => tx.create('resume', { name: 'All', grows: true }))
  const found = compared(empty, draft)
  t.ok(![...found.entries, ...found.skills, ...found.contacts, found.name].some((one) => one.there), 'in an empty file all of it is new')
  takeOver(empty, { ...found, entries: found.entries.slice(0, 2) })
  t.eq([empty.value(empty.get('ws'), 'fullName'), empty.list('entry').length, empty.list('point').length, empty.list('skill').length, empty.list('summary').length, empty.value(empty.get(resume), 'entries').length], ['Robin Sample', 2, 5, 7, 1, 2], 'what was ticked is there, and on the resume that takes what is new')
  takeOver(empty, { skills: [{ name: 'GoLang', group: 'X', level: '' }, { name: 'Nomad', group: 'X', level: '' }, { name: 'nomad', group: 'Y', level: '' }] })
  t.eq(empty.list('skill').map((one) => one.name).slice(7), ['Nomad'], 'a skill that is there, by whatever name, is not written down twice')
  empty.undo()
  empty.undo()
  t.eq([empty.list('entry').length, empty.list('skill').length, empty.value(empty.get('ws'), 'fullName')], [0, 0, null], 'as one step of undo')
}

// ---- a PDF as typesetters write it: objects packed together, letters by the names of glyphs, no table of what they mean ----
{
  const packed = (dict, text) => '<<' + dict + ' /Length ' + deflateSync(Buffer.from(text, 'latin1')).length + ' /Filter /FlateDecode>>\nstream\n' + deflateSync(Buffer.from(text, 'latin1')).toString('latin1') + '\nendstream'
  const inside = ['<</Type /Catalog /Pages 2 0 R>>', '<</Type /Pages /Kids [3 0 R] /Count 1 /Resources <</Font <</F1 4 0 R /F2 6 0 R>>>>>>', '<</Type /Page /Parent 2 0 R /Contents 7 0 R>>', '<</Type /Font /Subtype /Type1 /BaseFont /ABCDEF+CMR10 /FirstChar 0 /Encoding 5 0 R /Widths [' + Array(128).fill(500).join(' ') + ']>>', '<</Differences [1 /fi /ffi /endash /bullet /eacute]>>', '<</Type /Font /Subtype /Type1 /BaseFont /ABCDEF+CMBX12 /FirstChar 0 /Widths [' + Array(128).fill(500).join(' ') + ']>>']
  let at = 0
  const heads = inside.map((one, i) => {
    const said = i + 1 + ' ' + at
    at += one.length + 1
    return said
  }).join(' ') + ' '
  const page = 'BT /F2 20 Tf 50 700 Td (Rene\\351 Of) Tj ET BT /F1 10 Tf 50 680 Td (rene@example.com) Tj ET BT /F2 14 Tf 50 650 Td (Experience) Tj ET '
    + 'BT /F1 10 Tf 50 630 Td (O\\002cer) Tj 400 0 Td (2019 \\003 2021) Tj ET BT /F1 10 Tf 50 618 Td [(Caf\\005)-400(Dor)20(\\351e)] TJ ET BT 1 0 0 1 60 600 Tm /F1 10 Tf <04> Tj 10 0 Td (Made the o\\002ce e\\002cient) Tj ET'
  const pdf = '%PDF-1.5\n8 0 obj\n' + packed('/Type /ObjStm /N 6 /First ' + heads.length, heads + inside.join('\n')) + '\nendobj\n7 0 obj\n' + packed('', page) + '\nendobj\ntrailer <</Root 1 0 R>>\n%%EOF'
  const { draft, lines } = await readOld(bytes(pdf))
  t.eq(lines, ['Rene\u00e9 Of', 'rene@example.com', 'Experience', 'Officer\t2019 \u2013 2021', 'Caf\u00e9 Dor\u00e9e', '\u2022 Made the office efficient'], 'every letter by its name')
  t.eq(brief(draft), ['job|Officer|Caf\u00e9 Dor\u00e9e||2019|2021|1'], 'and sorted')
  t.ok(/locked/.test(await why(() => readOld(bytes(pdf.replace('trailer <<', 'trailer <</Encrypt 9 0 R '))))), 'one that is locked says so')
  t.ok(/no words/.test(await why(() => readOld(bytes('%PDF-1.4\n1 0 obj <</Type /Catalog /Pages 2 0 R>> endobj 2 0 obj <</Type /Pages /Kids [3 0 R]>> endobj 3 0 obj <</Type /Page>> endobj')))), 'and so does a scan')
  // broken and hostile ones end, and soon
  const began = Date.now()
  for (const bad of ['%PDF-', '%PDF-1.4 1 0 obj <</Type /Catalog /Pages 1 0 R /Kids [1 0 R 1 0 R]>>', '%PDF-1.4 1 0 obj ' + '['.repeat(100000), '%PDF-1.4 ' + '1 0 obj <<'.repeat(20000), pdf.slice(0, 600), pdf.slice(0, -200)]) await why(() => readOld(bytes(bad)))
  t.ok(Date.now() - began < 4000, 'a broken one ends soon', Date.now() - began)
}

// ---- Word as Word writes it ----
{
  const p = (text, more = '') => '<w:p><w:pPr>' + more + '</w:pPr><w:r><w:t>' + text + '</w:t></w:r></w:p>'
  const body = p('Ana M\u00fcller') + p('ana@example.com') + p('Work history', '<w:pStyle w:val="Heading1"/>') + '<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Nurse</w:t></w:r><w:r><w:tab/><w:t>May 2018 \u2013 Present</w:t></w:r></w:p>' + p('St. Mary &amp; Co Hospital, Boise, ID') + p('Cared for 30 people', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="3"/></w:numPr>') + '<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:numPr/></w:pPr><w:del><w:r><w:delText>gone</w:delText></w:r><w:r><w:t>gone too</w:t></w:r></w:del><w:r><w:t>Second</w:t><w:br/><w:t>line</w:t></w:r></w:p>'
  const file = (xml) => zipOf([{ name: 'word/document.xml', content: '<?xml version="1.0"?><w:document><w:body>' + xml + '</w:body></w:document>' }])
  const { draft, lines } = await readOld(file(body))
  t.eq([draft.name, brief(draft)], ['Ana M\u00fcller', ['job|Nurse|St. Mary & Co Hospital|Boise, ID|2018-05|now|3']], 'a Word file')
  t.eq(lines.slice(-3), ['- Cared for 30 people', '- Second', '- line'], 'without what was deleted in it')
  t.ok(/no words/.test(await why(() => readOld(file('')))), 'an empty one says so')
}

// ---- a text ----
{
  const { draft } = readPasted('JANE DOE\nBoise, ID | (208) 555-0133 | jane@doe.example | linkedin.com/in/janedoe\n\nOBJECTIVE\nLooking for a role where careful work counts.\n\nPROFESSIONAL EXPERIENCE\n\nAcme Widgets, Inc. \u2014 Boise, ID\nOffice Manager, March 2018 to Present\n* Run the office for 40 people, from the lease to the\n  coffee machine\n* Cut the cost of supplies by a third\nCustomer Service Representative, 2015 - 2018\n* Answered 60 calls a day\n\nEDUCATION\nBoise State University, B.A. in History, 2012\n\nSKILLS\nExcel, Word, QuickBooks (advanced)\n\nREFERENCES\nAvailable upon request')
  t.eq([draft.name, draft.summary, draft.contacts.map((one) => one.kind).sort()], ['Jane Doe', 'Looking for a role where careful work counts.', ['email', 'linkedin', 'phone', 'place']], 'who it is')
  t.eq(brief(draft), ['job|Office Manager|Acme Widgets, Inc.|Boise, ID|2018-03|now|2', 'job|Customer Service Representative|Acme Widgets, Inc.|Boise, ID|2015|2018|1', 'education|B.A. in History|Boise State University||2012||0'], 'two roles below one company')
  t.eq([draft.entries[0].points[0], draft.skills.map((one) => one.name + '/' + one.level), draft.left], ['Run the office for 40 people, from the lease to the coffee machine', ['Excel/', 'Word/', 'QuickBooks/advanced'], ['Available upon request']], 'broken lines are whole, and what is left over is given back')
  const none = readPasted('Dear diary,\n\ntoday it rained.')
  t.eq([none.draft.entries, none.draft.skills], [[], []], 'what is no resume gives nothing')
}

// ---- LinkedIn ----
{
  t.eq(readTable('\ufeffNotes:\nsome words\n\nName,Text\n"A, ""B""","two\nlines"\r\n,\nC,\n', ['name']), [{ name: 'A, "B"', text: 'two\nlines' }, { name: 'C', text: '' }], 'a table with commas, quotes and lines in it')
  const zip = zipOf([
    { name: 'Profile.csv', content: 'First Name,Last Name,Maiden Name,Address,Birth Date,Headline,Summary,Industry,Zip Code,Geo Location,Twitter Handles,Websites,Instant Messengers\nKim,Example,,Secret Street 1,Jan 1,Baker,I bake.,Food,,"Salem, Oregon",,[OTHER:https://kim.example],\n' },
    { name: 'Positions.csv', content: 'Company Name,Title,Description,Location,Started On,Finished On\nCorner Bread,Baker,"Feeds the town.\n\u2022 Bakes 400 loaves a day\n- Runs the night shift","Salem, Oregon",Mar 2021,\nOld Mill,Miller,,,2018,Feb 2021\n' },
    { name: 'Education.csv', content: 'School Name,Start Date,End Date,Notes,Degree Name,Activities\nBread School,2016,2018,,Diploma,\n' },
    { name: 'Skills.csv', content: 'Name\nBaking\n' }, { name: 'Languages.csv', content: 'Name,Proficiency\nSpanish,Native or bilingual proficiency\n' },
    { name: 'Email Addresses.csv', content: 'Email Address,Confirmed,Primary,Updated On\nold@kim.example,Yes,No,\nkim@example.com,Yes,Yes,\n' },
    { name: 'Certifications.csv', content: 'Name,Url,Authority,Started On,Finished On,License Number\nFood Handler,https://x.example/1,State of Oregon,Jun 2022,,77\n' }, { name: 'messages.csv', content: 'FROM,CONTENT\nx,private\n' },
  ])
  const { draft, lines } = await readOld(zip)
  t.eq([draft.name, draft.headline, draft.summary, draft.contacts.map((one) => one.value), lines], ['Kim Example', 'Baker', 'I bake.', ['kim@example.com', 'Salem, Oregon', 'https://kim.example'], null], 'who it is')
  t.eq(brief(draft), ['job|Baker|Corner Bread|Salem, Oregon|2021-03|now|2', 'job|Miller|Old Mill||2018|2021-02|0', 'education|Diploma|Bread School||2016|2018|0', 'certificate|Food Handler|State of Oregon||2022-06||0'], 'the parts of the profile')
  t.eq([draft.entries[0].about, draft.skills.map((one) => one.name + '/' + one.level), /Secret Street|private/.test(JSON.stringify(draft))], ['Feeds the town.', ['Baking/', 'Spanish/native or bilingual proficiency'], false], 'and nothing that no resume needs')
  t.ok(/neither a Word file nor/.test(await why(() => readOld(zipOf([{ name: 'a.txt', content: 'x' }])))), 'another ZIP says what is wanted')
}
t.eq([/old Word file/.test(await why(() => readOld(bytes('\u00d0\u00cf\u0011\u00e0\u00a1\u00b1')))), /RTF/.test(await why(() => readOld(bytes('{\\rtf1 x')))), /no text/.test(await why(() => readOld(bytes('\x89PNG\0\0'))))], [true, true, true], 'what it cannot read is told by its name')

// ---- sorted by a model ----
{
  const { draft } = readPasted('Kim Example\nkim@example.com')
  const got = sortedByModel({ summary: '', entries: [{ kind: 'job', title: 'Baker', org: 'Corner Bread', place: '', start: '2021-03', end: 'now', about: '', points: ['Bakes', ' '] }, { kind: 'job', title: '', org: '', place: '', start: 'soon', end: '', about: '', points: [] }], skills: [{ group: 'Kitchen', names: ['Baking', ''] }] }, draft)
  t.eq([got.name, brief(got), got.skills], ['Kim Example', ['job|Baker|Corner Bread||2021-03|now|1'], [{ name: 'Baking', group: 'Kitchen', level: '' }]], 'an answer becomes a draft, with the name that no model was told')
}
t.done()
