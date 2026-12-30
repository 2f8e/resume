# Resume

Your work history in one HTML file that saves into itself, and as many resumes from it as you need. It works offline, and needs no server and no account. Two things need either, and both are up to you: an AI model, and sending email from the app itself.

![A resume: what stands on it is ticked at the left, and its page is at the right](docs/app/screenshots/resume.webp)

![An application with its cover letter, and the page of it at the right](docs/app/screenshots/letter.webp)

**[More screenshots](docs/app/screenshots/README.md)**: the templates, a job, dates, the list of applications, a kept posting, on a phone and more.

- **Write everything down once.** Jobs, education, projects, certificates and more, each with its bullet points and any details worth keeping: the team, the tools, the budget. What is only for you, such as a salary, can be marked so. It can never stand on a resume, and neither can your notes.
- **Know where you used a skill.** Link your skills to your jobs, or let the app find them in what you wrote. It adds up the years, and a resume can show below each job what you used there.
- **Make a resume for each job you apply for.** Tick what belongs on it, down to the single bullet point, detail and skill. Give it its own headline and summary, and begin a new one like an old one. Correct a job once, and it is correct on all of them.
- **Begin with the resume you have.** It reads a PDF, a Word file, a text, or the copy of your data from LinkedIn, and you take over what is right.
- **Say it in more than one way.** A bullet point can have several wordings, and each resume shows the one that fits the job.
- **Apply with nothing but an address.** When somebody gave you an email, that is all it asks for. It writes the email with the PDF attached, for your own mail program or sent straight from the app, and keeps what you sent.
- **Follow every application.** The company, the posting as it stood on its page, the cover letter, the resume you sent, and each step until they decide. What you sent is kept as it was, also when you change your resume later. You are told when a day has come, or when nobody has answered for two weeks.
- **See what fits and what does not.** Beside a posting stand your skills that it names: shown, not shown, or not written down. A check finds tenses, gaps, lists of tools and names written wrong, and corrects what is clear.
- **Let an AI model help, if you like.** With a key of your own for Claude, OpenAI or Gemini, or with a model on your own computer, it words a bullet point better, drafts a cover letter, or compares what they ask for with what you did. You see what goes out before it goes, your name, contacts and private notes never do, and nothing is changed until you take it.
- **Choose how it looks.** Five templates, eight colours, US Letter or A4, the order of the sections. It can be made to fit one page or two. The preview beside your ticks is what is printed.
- **Be ready for the interview.** Answers and stories you use again, questions both ways, notes on each round, and the date in your calendar.
- **Know how it goes.** Which resume and which source bring answers, whom to write to today, and offers side by side.
- **Save it as a PDF**, print it, save it for Word, or take it as text for a form that wants it typed in. The PDF holds real text that application systems can read, and its links can be pressed.

## Get it

Download `resume.html` from the newest of the [releases](https://github.com/2f8e/resume/releases) and open it. In Chrome and Edge it saves into that file; in other browsers you save by downloading a copy.

**The file holds everything, your private notes too.** For somebody else, use "Save as PDF" and send that.

**New versions:** Resume asks GitHub twice a day whether there is one, and says nothing about you when it does. When there is one, a notice offers it. "Update" puts the new app into your file and leaves what you wrote as it is. To look yourself, or to switch it off: Settings, "About and updates".

## From the command line

With Node, from the sources:

```sh
node tools/build.mjs        # writes dist/resume.html
node tools/planfile.mjs new me.html --name "My resume" --from dist/resume.html
node tools/planfile.mjs job me.html Engineer --at "Example Shop" --from 2021-03 --to now
node tools/planfile.mjs point me.html "Example Shop" "Made the search four times faster"
node tools/planfile.mjs used me.html "Example Shop" "Go, SQL"
node tools/planfile.mjs show me.html
node tools/planfile.mjs pdf me.html --resume "Backend jobs"
node tools/planfile.mjs application me.html Acme --role Engineer --posting saved-page.html
node tools/planfile.mjs pdf me.html --for Acme --letter
node tools/test.mjs         # builds, then runs the tests
node tests/app/screenshots.mjs   # makes the pictures in docs/app/screenshots anew
```

How it is meant to work: [docs/app/SPEC.md](docs/app/SPEC.md). It is built on the same skeleton as [Planfile](https://github.com/2f8e/planfile) and [Freelancer](https://github.com/2f8e/freelancer).

MIT licence.
