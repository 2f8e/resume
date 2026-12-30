# Working on this app

It is one HTML file that saves into itself, built on the skeleton. Read `docs/PARTS.md` first: it says which files are this app's and which are the skeleton's. What the app is and why: `docs/app/SPEC.md`.

- **Never edit a file of the skeleton here**, nor one of its parts "ai", "mail" and "pdf" (`parts.json` names their files). `node tools/skeleton.mjs check` names every edit, and the tests fail with one. Put the change into the skeleton, with a test, then run `node tools/skeleton.mjs update --from <folder of the skeleton>`, or `take pdf --from <folder>`.
- Build with `node tools/build.mjs`, test with `node tools/test.mjs`. Both are needed before a commit, and `node tools/build.mjs --check`.
- The rules for pages are in `docs/PARTS.md`, "Rules". Those most easily broken: no HTML strings, one action one labelled `store.tx`, no browser dialogs, nothing wider than 320 px, 40 px to press by touch.
- A change in behaviour comes with a test in `tests/app/`, seen to fail without the change.
- Losing somebody's work is the worst thing this app can do. Showing a stranger what was marked "Only for me" is the second worst: everything that leaves the app goes through `contentOf()` (`src/parts/resume-read.js`), `letterContent()` for a cover letter (`src/parts/apply-read.js`), and `outline()` for the command line. None of them may name another company somebody applied to.
- **An email is sent once, or somebody is asked.** `src/pages/apply-send.js` sends only at a press, writes down what is about to leave before it does, and never takes a missing answer for a yes or a no. What is attached is what “Save the PDF” saves.
- **To an AI model goes only what `src/parts/ai-questions.js` gives.** A new question is a function there, and `tests/app/unit/ai.test.mjs` looks through it for what must stay. Everything has to work without a model. Try a changed question on a real one: one on your own computer costs nothing.
- **A posting comes from a stranger's page.** `src/parts/posting.js` only reads text. Nothing of it is ever built as HTML, and its tests hold it to a time that grows with the length of the page and no faster.
- **A list of words that may grow is `str`, not `oneOf`.** An older app refuses a record with a word that is not in its list.
- What nobody finds does not exist. Every feature has a way in on the page it concerns, as a button that says what it does.
- **The pictures show the app as it is.** If the interface looks different, build and run `node tests/app/screenshots.mjs` in the same commit. It is always the same day in them, so only what changed is made anew. A new page gets a picture in the list there, which also writes `docs/app/screenshots/README.md`.
- **No real person's data in this repository**, not in a test, a picture or a commit message. The sample is `tests/app/sample.mjs`, and nobody in it exists.
- **The version is year.month.number**, and the first in a month is 1. It is raised for a release and not for each change: changes are collected on `main`, under the next version in `CHANGELOG.md`, until together they are worth an update. The number stands in `package.json`, `src/core/version.js` and `CHANGELOG.md`.
- **A build that somebody gets to try before a release** has the number of the last release with `.1`, `.2` and so on behind it: `2026.12.1.1` comes after 2026.12.1 and before 2026.12.2 (before the first release: `2026.12.0.1`). An update is offered by the number alone, so a build with the number of the coming release would never get that release. That number is set in a copy for the build, and never committed.
- **A push never publishes, and only the maintainer says when a version does.**

## A release

People's copies offer a release as soon as it is there, and it cannot be called back from the files it went into. So it is made only when the maintainer has said yes to that version.

1. The section `## <version>` in `CHANGELOG.md` becomes the text of the release. Write it for the people who use Resume, and what they have to know first comes first.
2. The number stands in `package.json` and `src/core/version.js`, and is higher than that of every release before.
3. Build, make the pictures, and commit them if they changed. All checks pass on exactly that commit, and it is on `main`.
4. `gh workflow run release.yml -f version=<version>`. It refuses a number that is not the one on `main`, or that is released already, runs every test, and then makes the tag and the release (`.github/workflows/release.yml`). Without a version it tests and builds, and publishes nothing.
5. Compare the SHA-256 of the released `resume.html` with `dist/resume.html` built here from that commit. They are equal.
