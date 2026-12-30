// What this app is made of. The order counts: it is the order of the record types in a file (F9).
import { APPLY } from './apply.js'
import { AROUND } from './around.js'
import { RESUME } from './resume.js'
import { WORDING } from './wording.js'

export const PARTS = Object.freeze([RESUME, APPLY, WORDING, AROUND])
