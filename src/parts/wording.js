// Other wordings of a bullet point (docs/app/SPEC.md, "Wordings"): the same thing said for another kind of job.
import { ref, set, text } from '../core/kinds.js'

export const WORDING = Object.freeze({
  name: 'wording',
  types: {
    // the usual wording is the bullet point itself. An older app shows that one
    wording: { prefix: 'v', parent: 'point', ordered: true, fields: { point: ref('point', true), text: { ...text, required: true } } },
  },
  // the ones a resume shows in place of the usual ones, at most one for each bullet point
  adds: { resume: { wordings: set('wording') } },
  contains: { point: [['wording', 'point']] },
  words: { wording: { one: 'wording', many: 'wordings', title: 'text' } },
  fieldWords: { point: 'bullet point', wordings: 'wordings' },
})
