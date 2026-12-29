# Resume: what it is

One person's work history in one file, and the resumes made from it.

## The two halves

**What there is.** Everything is written down once. An `entry` is a job, a school, a project, a certificate and so on (`kind`). Below it stand its `point`s (bullet points) and its `detail`s (a label and what about it: Team, Tools, Budget). Beside them are `skill`s with their group, `contact`s (ways to reach the person) and `summary`s. The name and the usual headline are fields of the workspace.

**What is shown.** A `resume` holds no text of these. It has a list for each of them (`entries`, `points`, `details`, `skills`, `contacts`), and one `summary`. What is in no list does not stand on it. So a correction is made once, and a resume that was sent does not change its choice when something is added later. A resume with `grows` takes new things by itself.

The order of the entries is by date, the newest first, always. The order of the points, details and skills is that of the history; the order of the sections is the resume's (`order`).

## What never leaves

- the `note` of an entry, and the `role`, `company`, `link`, `sent` and `note` of a resume. Only the company is in the name of the PDF file.
- a `detail` with `own`. It is left out where the content is put together (`contentOf()`), whatever the lists of a resume say, and it is not offered there.

A template, the text and the PDF are given what `contentOf()` returns and never a record. The file itself holds everything, and the app says so where a copy is downloaded.

## Pages

`layOut()` (`src/parts/resume-layout.js`) turns the content into pages: texts and lines with their places, for the preview, the print and the PDF alike. A template is an entry of `STYLE` there. The `pdf` part of the skeleton writes the file, with the fonts every reader has: Helvetica and Times. They hold the letters of western Europe. A page with others goes in as a picture with its words behind it, and the preview says so.

A resume is first read by a program. So the words are real text in reading order, sections have their usual names, and nothing is said by a picture or a colour alone. "Side column" is the one template with two columns, and says what that can mean.

"Fit one page" makes the text smaller, but never below 8.5 points. When that is not enough the resume keeps its size, and the page says what can be done.

Dates are a year, a month or a day, as somebody remembers them, typed or chosen on the calendar of the skeleton (`monthPick`). A resume shows the month, or only the year; the day only when that is ticked (`days`). The end can be `now`, which is a tick with the words of its kind: "I still work here".

## Not in it

Cover letters, a list of applications with their state, reading in an old resume, a photograph, resumes in several languages from one history. Each would be a decision of its own.
