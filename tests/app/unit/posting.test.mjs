// A job posting as it was pasted, or saved from its page (src/parts/posting.js).
import { suite } from '../../lib/assert.mjs'
import { plainOf, readPosting } from '../../../src/parts/posting.js'

const t = suite('posting')
t.eq(plainOf('<h1>Baker</h1>\n<p>We <b>bake</b> &amp; sell.\n See <a href="https://x.example/a(b)">this</a>.</p><ul><li>One</li><li><strong>Two:</strong> more<ul><li>deep</li></ul></li></ul><ol><li>first<li>second</ol><p>End<br>line</p>'),
  '## Baker\n\nWe **bake** & sell. See [this](https://x.example/a%28b%29).\n\n- One\n- **Two:** more\n  - deep\n\n1. first\n2. second\n\nEnd\nline', 'headings, lists, bold and links stay')
t.eq(plainOf('<nav>Menu</nav><script>if (a<b) steal()</script><style>p{}</style><p onclick="x()">Words <img src=x onerror=y> here</p><' + '!-- <p>no</p> --><p>and here</p><footer>Imprint</footer>'), 'Words here\n\nand here', 'nothing of how a page is made, nor what stands around it')
t.eq([plainOf('<a href="javascript:alert(1)">a</a> <a href="data:text/html,x">b</a>'), plainOf('<p>1 < 2 &lt;b&gt; 5 &#8211; 6 &#x1F600; &unknown;</p>')], ['a b', '1 < 2 <b> 5 \u2013 6 \u{1F600} &unknown;'], 'no address that runs, and signs as they are meant')
t.eq(plainOf('<p><b>One<br>two</b> three</p>'), 'One\ntwo three', 'marks never go over the end of a line')

const ld = (job, more = '') => '<html><head>' + more + '<script type="application/ld+json">' + JSON.stringify(job) + '</' + 'script></head><body><nav>Jobs</nav><p>Apply now</p></body></html>'
const job = { '@context': 'https://schema.org', '@type': 'JobPosting', title: 'Staff Engineer', hiringOrganization: { name: 'North &amp; Pier' }, jobLocationType: 'TELECOMMUTE', jobLocation: [{ address: { addressLocality: 'Boston', addressRegion: 'MA' } }], baseSalary: { currency: 'USD', value: { minValue: 170000, maxValue: 210000, unitText: 'YEAR' } }, datePosted: '2026-12-20T08:00:00Z', description: '<p>Build <b>things</b></p><ul><li>Go</li></ul>' }
const got = { text: 'Build **things**\n\n- Go', role: 'Staff Engineer', company: 'North & Pier', place: 'Remote \u00b7 Boston, MA', pay: '170,000 \u2013 210,000 USD a year', link: 'https://jobs.example/7', posted: '2026-12-20' }
t.eq(readPosting(ld(job, '<link rel="canonical" href="https://jobs.example/7">')), got, 'a page that says what it is fills in everything')
t.eq(readPosting(ld({ '@graph': [{ '@type': 'WebSite' }, { ...job, url: 'https://jobs.example/7' }] })), got, 'also when the job is one of several things')
t.eq(readPosting(ld({ ...job, description: '&lt;p&gt;Build &lt;b&gt;things&lt;/b&gt;&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Go&lt;/li&gt;&lt;/ul&gt;' })).text, got.text, 'or is escaped twice')
const odd = readPosting(ld({ '@type': 'JobPosting', title: 5, hiringOrganization: [], jobLocation: 'x', baseSalary: { value: null }, datePosted: {}, description: 'Bake' }))
t.eq([odd.text, odd.role, odd.company, odd.place, odd.pay, odd.posted], ['Bake', '', '', '', '', ''], 'what is not said as it should be is left empty')
const words = 'We are looking for a baker who likes the night. '.repeat(8).trim()
t.eq(readPosting('<' + '!-- saved from url=(0024)https://bread.example/jobs/3 -->\n<html><head><meta property="og:title" content="Baker"></head><body><header>Bread</header><main><h2>Baker</h2><p>' + words + '</p></main><aside>More jobs</aside></body></html>'), { text: '## Baker\n\n' + words, role: 'Baker', company: '', place: '', pay: '', link: 'https://bread.example/jobs/3', posted: '' }, 'a page without that gives its main part, its title and its address')
t.eq([readPosting('<title>Job Application for Night baker at Corner Bread | Jobs</title><meta property="og:title" content="Night baker"><body><p>' + words + '</p></body>').company, plainOf('<h2><b>About us</b></h2>')], ['Corner Bread', '## About us'], 'the title of a page may name the company, and a heading is not bold twice')
t.eq(readPosting('<script type="application/ld+json">{ broken</' + 'script><body><p>' + words + '</p></body>').text, words, 'a page that is wrong about itself is read like any other')
t.eq(readPosting('Baker\r\n\r\n\r\n\r\n- nights').text, 'Baker\n\n- nights', 'plain text stays as it is')
t.eq(readPosting('Know List<String> and a<b, or 5 > 3').text, 'Know List<String> and a<b, or 5 > 3', 'also with signs of a language in it')
t.eq([readPosting('').text, readPosting(null).text, readPosting('   ').text], ['', '', ''], 'and nothing is nothing')
const mhtml = 'From: <Saved by Blink>\r\nSubject: Baker\r\nMIME-Version: 1.0\r\nContent-Type: multipart/related;\r\n\ttype="text/html";\r\n\tboundary="----MultipartBoundary--x----"\r\n\r\n\r\n------MultipartBoundary--x----\r\nContent-Type: text/html\r\nContent-Transfer-Encoding: quoted-printable\r\nContent-Location: https://bread.example/jobs/3\r\n\r\n<html><body><main><p>Caf=C3=A9: 100% ' + words.replace('baker', 'ba=\r\nker') + '</p></main></body></html>\r\n------MultipartBoundary--x----\r\nContent-Type: image/png\r\n\r\nxxxx'
t.eq(readPosting(mhtml).text, 'Caf\u00e9: 100% ' + words, 'a page saved as one file is unpacked')

// a page can be long, or made to be slow: the time goes by its length and no more
const slow = { nested: '<b><a href="https://a.example">'.repeat(40000) + 'x'.repeat(400000) + '</a></b>'.repeat(40000), unclosed: '<script>'.repeat(100000), blocks: '<p>a</p>'.repeat(150000), signs: '<'.repeat(500000), lists: '<ul><li>'.repeat(60000), quotes: '<p title="'.repeat(80000), comments: ('<' + '!--').repeat(150000), inline: '<i>a</i>'.repeat(120000), mains: '<main '.repeat(100000), bodies: '<body>'.repeat(100000), spaces: ' '.repeat(1000000) + '<p>', metas: '<meta '.repeat(100000), saved: 'A: b\r\n'.repeat(100000) }
for (const [name, html] of Object.entries(slow)) {
  const from = performance.now()
  readPosting(html)
  const took = performance.now() - from
  t.ok(took < 3000, 'a page of ' + name + ' is read in time :: ' + Math.round(took) + ' ms')
}
t.done()
