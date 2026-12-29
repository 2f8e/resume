// The skills, by their groups.
import { groupsOf } from '../parts/resume-read.js'
import { listPage } from '../shell/listpage.js'
import { notice } from '../shell/pieces.js'
import { linkMentioned, makeOne, mentioned, monthsAt, placesOf, twinsOf } from '../parts/skill-use.js'
import { count, todayOf } from './common.js'
import { newSkill, openSkill } from './make.js'

export function mountSkills(ctx) {
  const { store } = ctx
  const move = (rec, to) => ctx.act('Move', () => store.tx('Move', (t) => t.move(rec.id, to)))
  /** "3 jobs, 8 years": where it was used, and how many full years that was. */
  const used = (id) => {
    const places = placesOf(store, id)
    if (!places.length) return ''
    const months = monthsAt(store, places, todayOf(ctx))
    const jobs = places.every((rec) => store.value(rec, 'kind') === 'job')
    return count(places.length, jobs ? 'job' : 'entry', jobs ? 'jobs' : 'entries') + (months ? ', ' + (months < 12 ? count(months, 'month', 'months') : count(Math.floor(months / 12), 'year', 'years')) : '')
  }
  // one skill that was written down twice is a slip, and the page says so before anything else
  const twice = notice('skills-twice')
  return listPage(ctx, {
    above: twice.el,
    paintAbove() {
      const twins = ctx.frozen() ? [] : twinsOf(store)
      const names = twins.map(({ name }) => name)
      twice.paint(twins.length ? { text: (names.length > 1 ? names.slice(0, 5).join(', ').replace(/, ([^,]*)$/, ' and $1') + ' are' : names[0] + ' is') + ' here more than once. ' + (names.length > 1 ? 'Each is' : 'It is') + ' one skill, whatever group it stands in.', tone: 'warn', actions: [{ label: names.length > 1 ? 'Make one of each' : 'Make it one', test: 'skills-make-one', icon: 'merge', run: () => ctx.act('Make one skill of each', () => {
        makeOne(store)
        ctx.sayUndo('One of each now, with all its jobs and resumes', 'skills')
      }) }] } : null)
    },
    test: 'skills', title: 'Skills', search: 'Search skills',
    action: { label: 'New skills', test: 'skills-new', run: () => newSkill(ctx) },
    others: [{ label: 'Link to your jobs', icon: 'link', test: 'skills-link', when: () => mentioned(store).length > 0, run: () => ctx.act('Link skills', () => {
      const found = mentioned(store)
      const n = linkMentioned(store, found)
      ctx.sayUndo(n + (n === 1 ? ' link' : ' links') + ' made, where ' + count(found.length, 'entry mentions', 'entries mention') + ' a skill', 'skills')
    }) }],
    lead: () => (mentioned(store).length ? 'A group is one line on a resume. Some of your jobs mention skills that are not linked to them.' : 'A group is one line on a resume. Press a skill to say where you used it.'),
    read() {
      return { groups: groupsOf(store).map((group) => ({ id: group.name || 'none', title: group.name || 'Without a group', rows: group.skills.map((rec, i, all) => ({
        id: rec.id, title: store.value(rec, 'name'), facts: [used(rec.id), store.value(rec, 'level')].filter(Boolean), open: () => openSkill(ctx, rec.id),
        menu: () => [
          { label: 'Change it', icon: 'pen', test: 'skill-change', run: () => openSkill(ctx, rec.id) },
          i > 0 && { label: 'Move up', icon: 'up', test: 'skill-up', run: () => move(rec, { before: all[i - 1].id }) },
          i < all.length - 1 && { label: 'Move down', icon: 'down', test: 'skill-down', run: () => move(rec, { after: all[i + 1].id }) },
        ],
      })) })) }
    },
    empty: () => ({ title: 'No skills yet', text: 'Write several at once, with commas between them.', actions: [{ label: 'Add skills', icon: 'plus', test: 'skills-first', run: () => newSkill(ctx) }] }),
  })
}
