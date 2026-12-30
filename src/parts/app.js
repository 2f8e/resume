// Who this app is (docs/PARTS.md).

export const APP = Object.freeze({
  name: 'Resume', // in the page, in messages, and as the title of a workspace without a name
  // The file format this app reads and writes. It is a family of its own: a resume is nobody's board or invoice, and no
  // other app opens these files. Never change this: the app would refuse its own files.
  family: 'resume',
  app: null, // the first app of its family
  file: 'resume', // the name of a new file, and of the file in a release, without .html
  repo: '2f8e/resume', // where its releases are (AGENTS.md, "A release")
  place: 'page', // "does not show on a page"
  holder: 'record', // "has lost the record it belongs to": a job, or an application
  // Said after "Download a copy", which holds everything.
  copyNote: 'It holds everything, your private notes too. For somebody else, open a resume and use \u201cSave as PDF\u201d.',
  // The note at the top of every file, for whoever opens it as text (src/core/guide.js puts it together).
  guide: Object.freeze({
    about: "somebody's work history and the resumes made from it, in one HTML file",
    examples: `
  {"id":"k_mail","type":"contact","kind":"email","value":"alex@example.com"}
  {"id":"s_short","type":"summary","name":"Short","text":"Ten years of building web shops."}
  {"id":"e_shop","type":"entry","kind":"job","title":"Engineer","org":"Example Shop","start":"2021-03","end":"now"}
  {"id":"p_fast","type":"point","entry":"e_shop","text":"Made the search **four times faster**"}
  {"id":"v_fast","type":"wording","point":"p_fast","text":"Cut search time to a quarter"}
  {"id":"d_team","type":"detail","entry":"e_shop","label":"Team","value":"6 people"}
  {"id":"d_pay","type":"detail","entry":"e_shop","label":"Salary","value":"60,000","own":true}
  {"id":"b_go","type":"skill","name":"Go","group":"Languages","level":"daily"}
  {"id":"r_acme","type":"resume","name":"Acme","template":"modern","entries":["e_shop"],"points":["p_fast"]}
  The record "ws" has the person's name in "fullName", and "headline", which stands below it.
  {"id":"a_acme","type":"application","company":"Acme","role":"Engineer","state":"applied","resume":"r_acme"}
  {"id":"h_call","type":"step","application":"a_acme","kind":"interview","day":"2027-01-08","open":true}
  The kind of an entry is job, education, project, certificate, award, publication, volunteer or other.
  start and end are "2021", "2021-03" or "2021-03-14"; end can be "now".
  An entry names the skills used there: "skills":["b_go"].
  A resume shows only what its lists name: entries, points, details, skills, contacts, and one summary.
  A wording is another way to say a point. A resume that names it in "wordings" shows it instead.
  A detail with "own":true, a note and an application are never on a resume.
  state: saved, applied, interview, offer, accepted, rejected, withdrawn. A step with "open" is still to come.
  "letter" is the cover letter, "posting" the job posting, "sent" a copy of what went out: do not change that one.
  template: classic, modern, compact, side, dates. accent: ink, navy, blue, teal, green, plum, red, brown.`,
    others: '',
    tool: `
THE SAFE WAY TO CHANGE IT is the command-line tool, in the source of this app:
  node tools/planfile.mjs job FILE "Engineer" --at "Example Shop" --from 2021-03 --to now
  node tools/planfile.mjs point FILE "Example Shop" "Made the search four times faster"
  node tools/planfile.mjs show FILE --resume "Acme"
  node tools/planfile.mjs help                        everything it can do
`,
    leaveOut: `Leave out c, fu and pos: Resume fills them in.`,
    change: `Change a value, or clear it with null, or delete a record with "deleted":true (then do the same to the points and
    details of an entry).`,
    field: 'title',
    alone: 'c, pos, the ids,',
    more: '',
  }),
})
