// When two names are one skill, and whether a text names it. Pure.
//
// A skill is one thing. "PHP" under Back-end and "PHP" under Programming are not two skills but one that was written down twice,
// and "Go" and "GoLang" are one as well: nothing in the app may count, link or print them twice.
// Names that are words of the language as well: "we go far" is no Go, and "less" no LESS. These have to be written alike
const WORDS = new Set('access apex assembly backbone basic chef consul crystal dart elm ember excel express flask go helm illustrator julia less next nomad notion outlook packer puppet react ruby rust salt scheme scratch sketch slack spring swift teams unity vault word'.split(' '))
// one thing under several names
const ALIKE = [['go', 'golang'], ['javascript', 'js'], ['typescript', 'ts'], ['kubernetes', 'k8s'], ['postgresql', 'postgres'], ['node.js', 'node', 'nodejs'], ['react', 'react.js', 'reactjs'], ['vue', 'vue.js', 'vuejs'], ['next.js', 'nextjs'], ['aws', 'amazon web services'], ['gcp', 'google cloud', 'google cloud platform'], ['azure', 'microsoft azure'], ['html', 'html5'], ['css', 'css3'], ['c#', 'csharp'], ['rails', 'ruby on rails'], ['excel', 'microsoft excel'], ['ci/cd', 'cicd'], ['rest api', 'rest apis', 'restful api', 'restful apis']]
const lower = (text) => String(text || '').toLowerCase().trim()
const familyOf = (name) => ALIKE.find((all) => all.includes(lower(name))) || [lower(name)]
export const sameSkill = (a, b) => familyOf(a).includes(lower(b))

/** Whether a text names a skill, as a word of its own, by this name or another one it goes by. */
export function namesSkill(text, name) {
  return names(text, name) || familyOf(name).some((other) => other !== lower(name) && names(text, WORDS.has(other) ? other.charAt(0).toUpperCase() + other.slice(1) : other))
}
function names(text, name) {
  const alike = name.length < 3 || WORDS.has(lower(name))
  const [here, what] = alike ? [text, name] : [lower(text), lower(name)]
  for (let at = here.indexOf(what); at >= 0; at = here.indexOf(what, at + 1)) {
    const [before, after] = [here[at - 1] || ' ', here[at + what.length] || ' ']
    // "C" is no part of "C++" or "C#", but "SQL." at the end of a sentence is SQL
    if (!/[\p{L}\p{N}_]/u.test(before) && !/[\p{L}\p{N}_+#]/u.test(after) && !(after === '.' && /[\p{L}\p{N}]/u.test(here[at + what.length + 1] || ' '))) return true
  }
  return false
}

/** The same list with each skill once, the first of them. `nameOf(one)` → its name. */
export const once = (all, nameOf = (one) => one) => all.filter((one, i) => all.findIndex((other) => sameSkill(nameOf(other), nameOf(one))) === i)
