# Resume: what it is

One person's work history in one file, and the resumes made from it.

## The two halves

**What there is.** Everything is written down once. An `entry` is a job, a school, a project, a certificate and so on (`kind`). Below it stand its `point`s (bullet points) and its `detail`s (a label and what about it: Team, Tools, Budget). Beside them are `skill`s with their group, `contact`s (ways to reach the person) and `summary`s. The name and the usual headline are fields of the workspace.

**What is shown.** A `resume` holds no text of these. It has a list for each of them (`entries`, `points`, `details`, `skills`, `contacts`), and one `summary`. What is in no list does not stand on it. So a correction is made once, and a resume that was sent does not change its choice when something is added later. A resume with `grows` takes new things by itself.

The order of the entries is by date, the newest first, always. The order of the points, details and skills is that of the history; the order of the sections is the resume's (`order`).

## Wordings

The same thing is said in one way to somebody who looks for a lead, and in another to somebody who looks for an engineer. A `point` holds the usual wording. Others hang below it as `wording`s (`src/parts/wording.js`), and a resume names the ones it shows in place of the usual one (`wordings`). So a correction of the usual wording still reaches every resume that shows it, a wording that is deleted leaves the usual one behind, and an older version of the app shows the usual one. What the check finds on a resume is found, and put right, in the wording that stands there. An AI model can suggest one, for the posting when the resume goes with exactly one open application that has one.

## Skills and where they were used

An entry names the skills used there (`skills`). All else is worked out from that (`src/parts/skill-use.js`): where a skill was used, for how long, with times that overlap counted once, and which skills belong to the jobs on a resume. On a resume there are two things, chosen apart, because they answer two questions:

- **The section** says what somebody can do: any skill that is ticked (`skills`), whether it was used at a job or learned elsewhere. It can be left out as a whole without losing the choice (`noSkills`).
- **Below each job** stands what was used there, when that is ticked (`jobSkills`): all that is linked to it, whatever the section has, less what is put off at that job (`offSkills`). It is a detail called "Skills", so every template can show it.

**A skill is one thing.** "PHP" under Back-end and "PHP" under Programming are one skill that was written down twice, and so are "Go" and "GoLang" (`src/parts/skill-names.js`). It cannot be written down a second time, and one that is there twice from before is linked, counted and printed once. The page of the skills says so and makes one of them.

The app looks for the names of skills in what somebody wrote about a job and offers to link them. It never links by itself. Names that are words of the language as well (Go, Rust, LESS) count only when they are written alike, and private notes and details are not read for it.

## Reading in

Nobody types their history in twice. An old resume is read in from a PDF, a Word file or a pasted text, and the profile from the ZIP that LinkedIn hands out (`src/parts/read-*.js`, `import.js`).

- **It is a draft, and somebody looks through it first.** What was found is shown with a tick beside each part, what is in the file already is not ticked, and what found no place is shown as it is. Taking it over is one step of undo.
- **Rules sort it** (`readResume()`): the usual names of sections, dates as people write them, what stands before and behind a date, and which words are roles and which are companies. The order of company and title is judged for a whole section and not line by line. No rule reads every resume right, and the window says so.
- **A PDF holds letters with places** and no lines or words. `readPdf()` puts them together, reads two columns one after the other, and leaves out what stands at the foot of each page. It says when a file is locked or a scan. It runs nothing of a file, and stops at a size.
- **From LinkedIn** it takes what a resume needs and nothing else: not the messages, not the address, not the birthday.
- An AI model can sort the text again. It is given the text without the name and without the lines that say how to reach the person.

## Applications

An `application` is one try at one job (`src/parts/apply.js`): the company, the role, who to talk to, the posting, the cover letter, the resume that goes with it, how it stands, and its `step`s: what happened, and what is still to come (`open`).

- **What was sent is kept.** When somebody says "I applied", the resume and the letter are copied into `sent` as what a page is drawn from. A resume goes on changing, and may be deleted; the copy does not. It is shown as "As sent". The content is kept and not the drawn pages, so a later version of a template may break a line elsewhere. Its shape is part of the file format: a test holds a copy of today's, and `sentOf()` makes it whole again before anything is drawn from it, because a file can be changed by hand.
- **The posting is kept** as text with the marks of Markdown, because it is taken down when the job is given away. It is pasted, or read from the page somebody saved (`src/parts/posting.js`). The app cannot fetch it: a page in a file may not read another page. What a page says about itself for search engines (schema.org, JobPosting) fills in the company, the role, the place and the pay. The reader builds nothing of the page and runs nothing of it.
- **The cover letter** belongs to its application and looks like its resume. A new one can begin like another one, with the names changed.
- **By email.** Often there is no posting: somebody gave an address. Then the address is all that is asked for. The application is called by what the address says of the company, else by the person, until somebody knows better. The app writes the email (`src/parts/apply-mail.js`), and it goes out in one of three ways (`src/pages/apply-send.js`), each with the same PDF that “Save the PDF” gives:
  - **From the app,** through a mailbox or a mail service the person connected (the part `mail` of the skeleton). It says to whom, waits five seconds in which it can be stopped, and sends it once. What is about to leave is written down first (`tried`), and that and the result are no steps of undo. Without an answer nobody knows whether it was sent: then the app says so and asks, and does not send it again before somebody has looked.
  - **As a file** (`.eml`) with the PDF in it, which the person's own mail program opens. Whether it is shown ready to send is up to that program, so the window says what to do when it is not.
  - **By hand,** over a link that fills in all but the attachment, which no link can hold.

  The email is kept with what was sent.
- **It says when something is due:** a step whose day has come, or two weeks without a word (`needOf()`). The menu shows how many.
- **Its state is a word and no fixed list** in the file, so that a later version can add one without an older one refusing the record.

Until 2026.12.1 a resume held `role`, `company`, `link` and `sent` itself. They are still read, and its page offers to make an application of them. Nothing writes them any more.

## Around an application

- **Answers** (`answer`): what forms ask again and again, and stories for an interview, written once and copied. A story can say at which job it happened.
- **Before an interview** each application has its `question`s, those they may ask with what to say, and those to ask them; and the notes of each round stay with its step (`notes`).
- **People** (`person`): recruiters, and those who speak for somebody. An application names its people. They stand on no resume; the references are copied as a list when somebody asks for it.
- **A word to them** after a talk or a silence is written here from what is known, and sent from the person's own mailbox. When they say it was sent, it stands in the history and the reminder is done.
- **Times** (`time`, `where`) are those of the clock at the place, with no zone: that is how an invitation is read. `calendarOf()` writes them as a calendar file (.ics). A step has the same name in every file, so a calendar changes it and does not have it twice.
- **An offer** is fields of its application. Several are laid side by side, with what they come to for an hour that is really worked (`offerSums()`), and the best of each line marked. When they want an answer within three days, the application says so.
- **What works** (`goesOf()`) counts who answered, by resume and by where the job was found. It says that few applications prove little. An answer is a call, an interview, a task, an offer or a no, and never something the person wrote themselves. The log goes out as a table (CSV) in which no cell can run.

## Match and check

Both are rules, and work without any model.

**Match** (`src/parts/match.js`) lays a posting beside the resume of its application: skills of the person that it names and the resume shows, those it does not show, and names of tools that nobody has written down. It finds what is written alike, or goes by another name it knows (Go and GoLang). It shows few and sure names rather than all: a list with "Fund" and "Media" in it helps nobody.

**Check** (`src/parts/check.js`) says what somebody who reads many resumes would notice: a job that is over told in the present, a list of tools that the skills below the job repeat, weak beginnings, the same said twice, gaps, names written wrong, full stops here and there, too many pages. Where there is no doubt it offers to correct it. Each finding can be put aside for that resume (`fine`). It does not press for numbers: it speaks of them once, when there is none on the whole resume, because much good work has none and nobody should be led to make one up.

## AI

An AI model can help with a wording for a bullet point, a draft of a cover letter, an answer or an email, what a posting asks for beside the history, the questions of an interview, and an old resume that the rules sort wrong. It is the part `ai` of the skeleton (`docs/PARTS.md`): a key of the person's own at Claude, OpenAI or Gemini, or any server that speaks like OpenAI, also one on their computer.

- **Everything works without it**, and nothing goes out before a press on a button in a window that says what goes where, and shows all of it on request.
- **`src/parts/ai-questions.js` is the only way out.** Each question takes what it needs: never a note, an "only for me" detail, the name of the person, a way to reach them, what a job pays, or another application. The company of a past job goes along, because it is part of what they did.
- **A posting is a stranger's text.** It is handed over between marks as something to read.
- **The model is told to make nothing up**, and does so all the same. Numbers and names in an answer that were not in the question are marked (`strangers()`). A claim in plain words is not found by that, so the window says to read each word.
- **Nothing is taken over but by a press**, as one step of undo.

What was learned from a small model on a computer (gemma4, 2026-12-29): without the sentence about results it adds "improving performance" to everything; it puts what was finished into the present when the job goes on; and it lets marks of its own slip into lists, which are left out. Ollama lets a page that was opened from disk in only with `OLLAMA_ORIGINS=*`, and then every page: the form says so.

## What never leaves

- to an AI model: see above.

- the `note` of an entry and of a resume, the answers, the people, and what an offer holds.
- an application, all of it but its letter, which is given only to `letterContent()`. No resume names a company somebody applied to, and neither do `show` and `export --md`. The company is in the name of the PDF file.
- a `detail` with `own`. It is left out where the content is put together (`contentOf()`), whatever the lists of a resume say, and it is not offered there.

A template, the text, the Word file and the PDF are given what `contentOf()` returns and never a record. The file itself holds everything, and the app says so where a copy is downloaded.

## Pages

`layOut()` (`src/parts/resume-layout.js`) turns the content into pages: texts and lines with their places, for the preview, the print and the PDF alike. A template is an entry of `STYLE` there. The `pdf` part of the skeleton writes the file, with the fonts every reader has: Helvetica and Times. They hold the letters of western Europe. A page with others goes in as a picture with its words behind it, and the preview says so.

**For Word** (`src/parts/docx.js`) the same content is written once more, as a document somebody can go on writing in: a recruiter puts their own head on it, and some forms take nothing else. It has real headings and lists, one column whatever the template, and the fonts, sizes and colours of the template. It is not the pages: Word breaks the lines itself.

A resume is first read by a program. So the words are real text in reading order, sections have their usual names, and nothing is said by a picture or a colour alone. "Side column" is the one template with two columns, and says what that can mean.

"Fit one page" makes the text smaller, but never below 8.5 points. When that is not enough the resume keeps its size, and the page says what can be done.

Dates are a year, a month or a day, as somebody remembers them, typed or chosen on the calendar of the skeleton (`monthPick`). A resume shows the month, or only the year; the day only when that is ticked (`days`). The end can be `now`, which is a tick with the words of its kind: "I still work here".

## Not in it

A photograph, resumes in several languages from one history. Each would be a decision of its own.
