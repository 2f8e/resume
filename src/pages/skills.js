// The skills, by their groups.
import { groupsOf } from '../parts/resume-read.js'
import { listPage } from '../shell/listpage.js'
import { newSkill, openSkill } from './make.js'

export function mountSkills(ctx) {
  const { store } = ctx
  const move = (rec, to) => ctx.act('Move', () => store.tx('Move', (t) => t.move(rec.id, to)))
  return listPage(ctx, {
    test: 'skills', title: 'Skills', search: 'Search skills',
    action: { label: 'New skills', test: 'skills-new', run: () => newSkill(ctx) },
    lead: () => 'A group is one line on a resume.',
    read() {
      return { groups: groupsOf(store).map((group) => ({ id: group.name || 'none', title: group.name || 'Without a group', rows: group.skills.map((rec, i, all) => ({
        id: rec.id, title: store.value(rec, 'name'), facts: [store.value(rec, 'level')], open: () => openSkill(ctx, rec.id),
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
