// A small workspace of this app, as operations of `apply`. The tests that hold for every app (tests/skeleton) use it, and
// it is what a build to look at is filled with. Nobody in it exists.
const make = (type, id, fields) => ({ op: 'create', type, id, fields })
const points = (entry, ...texts) => texts.map((text, i) => make('point', 'p_' + entry.slice(2) + (i + 1), { entry, text }))

export const PERSON = { op: 'update', id: 'ws', fields: { fullName: 'Robin Sample', headline: 'Software engineer' } }
export const SAMPLE = [
  make('contact', 'k_mail', { kind: 'email', value: 'robin@example.com' }),
  make('contact', 'k_phone', { kind: 'phone', value: '(555) 010-0142' }),
  make('contact', 'k_place', { kind: 'place', value: 'Portland, Oregon' }),
  make('contact', 'k_web', { kind: 'website', value: 'robin.example.com' }),
  make('contact', 'k_git', { kind: 'github', value: 'robin-sample' }),
  make('summary', 's_back', { name: 'Backend', text: 'Engineer with eleven years of building services that other teams rely on. Likes small interfaces, honest numbers and systems that can be repaired at three in the morning.' }),
  make('summary', 's_lead', { name: 'Leading a team', text: 'Engineer who has led a team of six through two rewrites and still reads every incident report.' }),
  make('entry', 'e_harbor', { kind: 'job', title: 'Senior software engineer', org: 'Quayside Tracking', place: 'Remote', start: '2021-03', end: 'now', link: 'https://quayside.example.com', about: 'Tracks forty thousand containers a day for ports on three coasts.', note: 'Dana hired me. Story for interviews: the night of the leap second.' }),
  ...points('e_harbor', 'Rebuilt the position service in Go and cut its answer time from 900 to **110 milliseconds**', 'Led a team of six through the move from one large database to one for each region, without a minute of downtime', 'Wrote the on-call handbook that three other teams now use', 'Brought the monthly cloud bill down by 38 percent'),
  make('detail', 'd_h1', { entry: 'e_harbor', label: 'Team', value: '6 people' }),
  make('detail', 'd_h2', { entry: 'e_harbor', label: 'Tools', value: 'Go, PostgreSQL, Kafka, Terraform' }),
  make('detail', 'd_h3', { entry: 'e_harbor', label: 'Salary', value: '142,000 a year', own: true }),
  make('entry', 'e_mill', { kind: 'job', title: 'Software engineer', org: 'Mill & Lantern', place: 'Portland, Oregon', start: '2017-06', end: '2021-02', about: 'A web shop for lamps and workshop tools.' }),
  ...points('e_mill', 'Made the search four times faster by moving it to an index of its own', 'Introduced tests for the checkout: refunds caused by wrong prices went from weekly to none in a year', 'Looked after two interns, both of whom were hired'),
  make('detail', 'd_m1', { entry: 'e_mill', label: 'Tools', value: 'Python, Django, Elasticsearch' }),
  make('detail', 'd_m2', { entry: 'e_mill', label: 'Reason for leaving', value: 'No room to grow', own: true }),
  make('entry', 'e_tide', { kind: 'job', title: 'Junior developer', org: 'Puddle & Pine Software', place: 'Astoria, Oregon', start: '2015-01', end: '2017-05' }),
  ...points('e_tide', 'Built the booking calendar that 200 small hotels used every day', 'Answered support calls one day a week, and fixed what came up twice'),
  make('entry', 'e_school', { kind: 'education', title: 'B.Sc. Computer Science', org: 'Northfir State University', place: 'Eugene, Oregon', start: '2010', end: '2014' }),
  make('entry', 'e_tern', { kind: 'project', title: 'Tern', org: 'Author', start: '2019', link: 'github.com/robin-sample/tern', about: 'A small tool that finds dead links in documentation.' }),
  ...points('e_tern', 'Used by about 300 projects; reviews and releases are shared with two others'),
  make('entry', 'e_cert', { kind: 'certificate', title: 'Certified Database Administrator', org: 'Example Institute', start: '2022-10' }),
  ...[['go', 'Go'], ['python', 'Python'], ['sql', 'SQL'], ['ts', 'TypeScript']].map(([id, name]) => make('skill', 'b_' + id, { name, group: 'Languages' })),
  ...[['pg', 'PostgreSQL'], ['kafka', 'Kafka'], ['tf', 'Terraform'], ['docker', 'Docker']].map(([id, name]) => make('skill', 'b_' + id, { name, group: 'Tools' })),
  make('skill', 'b_es', { name: 'Spanish', group: 'Spoken', level: 'fluent' }),
  make('resume', 'r_back', {
    name: 'Backend jobs', role: 'Backend engineer', company: 'Bluelamp Data', summary: 's_back', template: 'modern', accent: 'navy', grows: true, contacts: ['k_mail', 'k_phone', 'k_place', 'k_git'], entries: ['e_harbor', 'e_mill', 'e_tide', 'e_school', 'e_tern'],
    points: ['p_harbor1', 'p_harbor2', 'p_harbor4', 'p_mill1', 'p_mill2', 'p_tide1', 'p_tern1'], details: ['d_h2', 'd_m1'], skills: ['b_go', 'b_python', 'b_sql', 'b_pg', 'b_kafka', 'b_tf', 'b_docker'],
  }),
  make('resume', 'r_lead', {
    name: 'A resume with a name that is long enough to need more room than a small screen has', summary: 's_lead', template: 'classic', fit: 'one', contacts: ['k_mail', 'k_phone'], entries: ['e_harbor', 'e_mill', 'e_school'], points: ['p_harbor2', 'p_harbor3', 'p_mill3'], details: ['d_h1'], skills: ['b_go', 'b_sql', 'b_es'],
  }),
]

/** Callbacks under an "on…" key in src/pages that are parameters: each was read and is a function (tests/lib/source-audit.mjs). */
export const CALLBACKS = {}
