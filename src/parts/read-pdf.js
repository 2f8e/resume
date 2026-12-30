// The words of a PDF, line by line, for reading in an old resume (docs/app/SPEC.md, "Reading in"). Pure, but for unpacking.
//
// A PDF says where each letter stands and nothing of lines or words. So: the pages, the fonts with what their codes mean, every text
// with its place, and from the places the lines. Nothing in a PDF is run, and what is too large, locked or a picture is said in words.
// It reads what text programs, browsers and typesetters write; what it cannot read it leaves out and does not guess.

const MOST = 60e6 // unpacked, all of it together
const DEEP = 40

const fail = (why) => new Error(why)
const latin = (bytes) => {
  let out = ''
  for (let at = 0; at < bytes.length; at += 8192) out += String.fromCharCode.apply(null, bytes.subarray(at, at + 8192))
  return out
}
const isDict = (x) => x !== null && typeof x === 'object' && !Array.isArray(x) && x.dict !== undefined

// ---- the language a PDF is written in ----

const SPACE = /[\0\t\n\f\r ]/
const END = /[\0\t\n\f\r ()<>[\]{}/%]/
const ESCAPED = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }
/** Values out of `text` from `at` on: numbers, { name }, { str }, arrays, { dict }, { ref } and { word }. null at the end. */
function reader(text, at = 0) {
  function skip() {
    for (; at < text.length; at++) {
      if (text[at] === '%') while (at < text.length && text[at] !== '\n' && text[at] !== '\r') at++
      else if (!SPACE.test(text[at])) return
    }
  }
  const run = () => {
    const from = at
    while (at < text.length && !END.test(text[at])) at++
    return text.slice(from, at)
  }
  function string() {
    let out = ''
    let open = 1
    for (at++; at < text.length; at++) {
      const c = text[at]
      if (c === '\\') {
        const next = text[++at]
        const octal = /^[0-7]{1,3}/.exec(text.slice(at, at + 3))
        if (octal) {
          out += String.fromCharCode(parseInt(octal[0], 8) & 255)
          at += octal[0].length - 1
        } else if (next === '\r' || next === '\n') {
          if (next === '\r' && text[at + 1] === '\n') at++
        } else out += ESCAPED[next] || next || ''
        continue
      }
      if (c === '(') open++
      if (c === ')' && --open === 0) {
        at++
        break
      }
      out += c
    }
    return { str: out }
  }
  function hex() {
    const end = text.indexOf('>', at)
    const digits = text.slice(at + 1, end < 0 ? text.length : end).replace(/[^0-9a-f]/gi, '')
    at = end < 0 ? text.length : end + 1
    let out = ''
    for (let i = 0; i < digits.length; i += 2) out += String.fromCharCode(parseInt((digits.slice(i, i + 2) + '0').slice(0, 2), 16))
    return { str: out }
  }
  function next(deep = 0) {
    skip()
    if (at >= text.length) return null
    const c = text[at]
    if (c === '(') return string()
    if (c === '/') {
      at++
      return { name: run().replace(/#([0-9a-f]{2})/gi, (all, code) => String.fromCharCode(parseInt(code, 16))) }
    }
    if (c === '<' && text[at + 1] !== '<') return hex()
    if (c === '[' || c === '<') {
      const list = []
      at += c === '[' ? 1 : 2
      for (;;) {
        skip()
        if (at >= text.length) break
        if (c === '[' && text[at] === ']') {
          at++
          break
        }
        if (c === '<' && text[at] === '>') {
          at += 2
          break
        }
        if (deep > DEEP) throw fail('it is nested too deep')
        const one = next(deep + 1)
        if (one === null) break
        if (one.word === 'R' && list.length > 1) list.splice(-2, 2, { ref: list[list.length - 2] })
        else list.push(one)
      }
      if (c === '[') return list
      const dict = new Map()
      for (let i = 0; i + 1 < list.length; i += 2) if (list[i] && list[i].name !== undefined) dict.set(list[i].name, list[i + 1])
      return { dict }
    }
    if (c === ')' || c === '>' || c === ']' || c === '{' || c === '}') {
      at++
      return { word: c }
    }
    const said = run()
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(said) ? Number(said) : /^[+-]*\d/.test(said) && !Number.isNaN(parseFloat(said)) ? parseFloat(said) : { word: said }
  }
  return { next, skip, at: () => at, to: (place) => (at = place) }
}

// ---- packed parts ----

function ascii85(text) {
  const out = []
  let group = []
  for (const c of text.replace(/^\s*<~/, '')) {
    if (c === '~') break
    if (c === 'z' && group.length === 0) out.push(0, 0, 0, 0)
    else if (c >= '!' && c <= 'u') group.push(c.charCodeAt(0) - 33)
    if (group.length === 5) {
      const n = group.reduce((sum, digit) => sum * 85 + digit, 0)
      out.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255)
      group = []
    }
  }
  if (group.length > 1) {
    const n = [...group, 84, 84, 84, 84].slice(0, 5).reduce((sum, digit) => sum * 85 + digit, 0)
    out.push(...[(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255].slice(0, group.length - 1))
  }
  return Uint8Array.from(out)
}
const asciiHex = (text) => {
  const digits = text.split('>')[0].replace(/[^0-9a-f]/gi, '')
  return Uint8Array.from({ length: Math.ceil(digits.length / 2) }, (_, i) => parseInt((digits.slice(i * 2, i * 2 + 2) + '0').slice(0, 2), 16))
}
/** Unpacked; what came before a mistake at the end is kept, because some programs write a few bytes too many. */
async function inflate(bytes, room) {
  const unpack = new DecompressionStream('deflate')
  const writer = unpack.writable.getWriter()
  writer.write(bytes).catch(() => {})
  writer.close().catch(() => {})
  const from = unpack.readable.getReader()
  const parts = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await from.read()
      if (done) break
      size += value.length
      if (size > room) throw fail('it is too large')
      parts.push(value)
    }
  } catch (err) {
    if (/too large/.test(err.message)) throw err
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

// ---- what the codes of a font mean ----

const HIGH = { 128: 0x20ac, 130: 0x201a, 131: 0x192, 132: 0x201e, 133: 0x2026, 134: 0x2020, 135: 0x2021, 136: 0x2c6, 137: 0x2030, 138: 0x160, 139: 0x2039, 140: 0x152, 142: 0x17d, 145: 0x2018, 146: 0x2019, 147: 0x201c, 148: 0x201d, 149: 0x2022, 150: 0x2013, 151: 0x2014, 152: 0x2dc, 153: 0x2122, 154: 0x161, 155: 0x203a, 156: 0x153, 158: 0x17e, 159: 0x178 }
const windows = (code) => String.fromCharCode(HIGH[code] || code)
const MAC = '\u00c4\u00c5\u00c7\u00c9\u00d1\u00d6\u00dc\u00e1\u00e0\u00e2\u00e4\u00e3\u00e5\u00e7\u00e9\u00e8\u00ea\u00eb\u00ed\u00ec\u00ee\u00ef\u00f1\u00f3\u00f2\u00f4\u00f6\u00f5\u00fa\u00f9\u00fb\u00fc\u2020\u00b0\u00a2\u00a3\u00a7\u2022\u00b6\u00df\u00ae\u00a9\u2122\u00b4\u00a8\u2260\u00c6\u00d8\u221e\u00b1\u2264\u2265\u00a5\u00b5\u2202\u2211\u220f\u03c0\u222b\u00aa\u00ba\u03a9\u00e6\u00f8\u00bf\u00a1\u00ac\u221a\u0192\u2248\u2206\u00ab\u00bb\u2026\u00a0\u00c0\u00c3\u00d5\u0152\u0153\u2013\u2014\u201c\u201d\u2018\u2019\u00f7\u25ca\u00ff\u0178\u2044\u20ac\u2039\u203a\ufb01\ufb02'
const STANDARD = { 39: '\u2019', 96: '\u2018', 169: "'", 170: '\u201c', 171: '\u00ab', 172: '\u2039', 173: '\u203a', 174: 'fi', 175: 'fl', 177: '\u2013', 183: '\u2022', 184: '\u201a', 185: '\u201e', 186: '\u201d', 187: '\u00bb', 188: '\u2026', 208: '\u2014', 251: '\u00df' }
// the names of letters that are no letter themselves
const GLYPHS = Object.fromEntries(('space: |exclam:!|quotedbl:"|numbersign:#|dollar:$|percent:%|ampersand:&|quotesingle:\'|quoteright:\u2019|quoteleft:\u2018|parenleft:(|parenright:)|asterisk:*|plus:+|comma:,|hyphen:-|minus:-|period:.|slash:/|zero:0|one:1|two:2|three:3|four:4|five:5|six:6|seven:7|eight:8|nine:9|semicolon:;|less:<|equal:=|greater:>|question:?|at:@|bracketleft:[|backslash:\\|bracketright:]|underscore:_|braceleft:{|bar:\u007c|braceright:}|asciitilde:~|tilde:~|asciicircum:^|grave:`|bullet:\u2022|periodcentered:\u00b7|endash:\u2013|emdash:\u2014|quotedblleft:\u201c|quotedblright:\u201d|quotesinglbase:\u201a|quotedblbase:\u201e|ellipsis:\u2026|fi:fi|fl:fl|ff:ff|ffi:ffi|ffl:ffl|f_i:fi|f_l:fl|f_f:ff|f_f_i:ffi|f_f_l:ffl|germandbls:\u00df|ae:\u00e6|AE:\u00c6|oe:\u0153|OE:\u0152|oslash:\u00f8|Oslash:\u00d8|dotlessi:\u0131|lslash:\u0142|Lslash:\u0141|copyright:\u00a9|registered:\u00ae|trademark:\u2122|degree:\u00b0|section:\u00a7|Euro:\u20ac|sterling:\u00a3|yen:\u00a5|cent:\u00a2|nbspace: |mu:\u00b5').split('|').map((one) => [one.slice(0, one.indexOf(':')), one.slice(one.indexOf(':') + 1)]))
const ACCENT = { acute: '\u0301', grave: '\u0300', circumflex: '\u0302', dieresis: '\u0308', tilde: '\u0303', ring: '\u030a', cedilla: '\u0327', caron: '\u030c', macron: '\u0304', ogonek: '\u0328', breve: '\u0306', dotaccent: '\u0307', hungarumlaut: '\u030b' }
function glyph(name) {
  const base = name.split('.')[0]
  if (Object.hasOwn(GLYPHS, base)) return GLYPHS[base]
  if (/^[A-Za-z]$/.test(base)) return base
  const code = /^(?:uni([0-9A-F]{4})|u([0-9A-F]{4,6}))$/.exec(base)
  if (code) return String.fromCodePoint(Math.min(0x10ffff, parseInt(code[1] || code[2], 16)))
  const m = /^([A-Za-z])([a-z]+)$/.exec(base)
  return m && ACCENT[m[2]] ? (m[1] + ACCENT[m[2]]).normalize('NFC') : null
}
const wide = (text) => {
  let out = ''
  for (let i = 0; i + 1 < text.length; i += 2) out += String.fromCharCode(text.charCodeAt(i) * 256 + text.charCodeAt(i + 1))
  return out
}
const number = (text) => Array.from(text).reduce((sum, c) => sum * 256 + c.charCodeAt(0), 0)
/** The table that says which letters a code stands for (ToUnicode). → { size, map } */
function tableOf(text) {
  const map = new Map()
  const read = reader(text)
  let size = 0
  let list = []
  for (let one = read.next(); one !== null && map.size < 70000; one = read.next()) {
    if (one.word === undefined) {
      list.push(one)
      continue
    }
    if (one.word === 'endcodespacerange' && list[0] && list[0].str !== undefined) size = Math.max(...list.filter((each) => each.str !== undefined).map((each) => each.str.length))
    if (one.word === 'endbfchar') for (let i = 0; i + 1 < list.length; i += 2) if (list[i].str !== undefined && list[i + 1].str !== undefined) map.set(number(list[i].str), wide(list[i + 1].str))
    if (one.word === 'endbfrange') for (let i = 0; i + 2 < list.length; i += 3) {
      const [from, to] = [number(list[i].str || ''), number(list[i + 1].str || '')]
      for (let code = from; code <= to && code - from < 65536; code++) {
        const into = list[i + 2]
        if (Array.isArray(into)) {
          if (into[code - from] && into[code - from].str !== undefined) map.set(code, wide(into[code - from].str))
        } else if (into.str !== undefined) {
          const first = wide(into.str)
          map.set(code, first.slice(0, -1) + String.fromCharCode(first.charCodeAt(first.length - 1) + code - from))
        }
      }
    }
    list = []
  }
  return { size: size || 1, map }
}

// ---- the file ----

/** `bytes`: a Uint8Array → { lines: [{ text, size, bold, lead, x, end, y, page }], links: [address] }. `lead`: so many
 * letters at the beginning of the line are bold, and the others are not. It throws in words when there is nothing to read. */
export async function readPdf(bytes) {
  const text = latin(bytes)
  if (!/^[^]{0,1024}%PDF-/.test(text.slice(0, 1100))) throw fail('it is no PDF')
  const objects = new Map() // number → { value, from }: `from`, where its packed part begins
  const find = /(\d+)[ \t\r\n]+\d+[ \t\r\n]+obj\b/g
  let locked = false
  for (let m = find.exec(text); m; m = find.exec(text)) {
    const read = reader(text, find.lastIndex)
    const value = read.next()
    read.skip()
    let from = null
    if (isDict(value) && text.startsWith('stream', read.at())) {
      from = read.at() + 6
      if (text[from] === '\r') from++
      if (text[from] === '\n') from++
      const said = value.dict.get('Length')
      const end = typeof said === 'number' && /^\s*endstream/.test(text.slice(from + said, from + said + 20)) ? from + said : text.indexOf('endstream', from)
      value.end = end < 0 ? text.length : end
      find.lastIndex = value.end
    } else find.lastIndex = Math.max(find.lastIndex, read.at())
    objects.set(Number(m[1]), { value, from })
  }
  if (/\/Encrypt\b/.test(text.slice(-4096)) || Array.from(objects.values()).some(({ value }) => isDict(value) && value.dict.has('Encrypt'))) locked = true
  if (locked) throw fail('it is locked. Open it, copy the text, and paste that')

  let room = MOST
  const get = (one) => {
    let value = one
    for (let i = 0; i < 10 && value && value.ref !== undefined; i++) value = (objects.get(value.ref) || { value: null }).value
    return value === undefined ? null : value
  }
  const at = (dict, name) => (isDict(dict) ? get(dict.dict.get(name)) : null)
  const nameOf = (one) => (one && one.name !== undefined ? one.name : '')
  /** What is in a packed part, as text of one letter for each byte; '' when it is packed in a way that holds no text. */
  async function unpacked(value, from) {
    let data = bytes.subarray(from, value.end)
    const how = at(value, 'Filter')
    for (const each of Array.isArray(how) ? how.map(get) : how ? [how] : []) {
      const filter = nameOf(each)
      if (filter === 'FlateDecode' || filter === 'Fl') data = await inflate(data, room)
      else if (filter === 'ASCII85Decode' || filter === 'A85') data = ascii85(latin(data))
      else if (filter === 'ASCIIHexDecode' || filter === 'AHx') data = asciiHex(latin(data))
      else return ''
      room -= data.length
      if (room < 0) throw fail('it is too large')
    }
    return latin(data)
  }
  const streams = new Map(Array.from(objects.values()).filter((one) => one.from !== null).map((one) => [one.value, one.from]))
  const contentOf = async (one) => {
    const value = get(one)
    return value && streams.has(value) ? unpacked(value, streams.get(value)) : ''
  }
  // objects that are packed together
  for (const { value, from } of Array.from(objects.values())) {
    if (from === null || nameOf(at(value, 'Type')) !== 'ObjStm') continue
    const inside = await unpacked(value, from)
    const read = reader(inside)
    const heads = Array.from({ length: Math.min(at(value, 'N') || 0, 100000) }, () => [read.next(), read.next()])
    for (const [id, offset] of heads) {
      if (typeof id !== 'number' || objects.has(id)) continue
      read.to((at(value, 'First') || 0) + offset)
      objects.set(id, { value: read.next(), from: null })
    }
  }

  // ---- the pages, in their order ----
  const pages = []
  const walk = (node, given, deep, seen) => {
    const value = get(node)
    if (!isDict(value) || deep > DEEP || seen.has(value)) return
    seen.add(value)
    const resources = at(value, 'Resources') || given
    const kids = at(value, 'Kids')
    if (Array.isArray(kids)) for (const kid of kids) walk(kid, resources, deep + 1, seen)
    else pages.push({ value, resources })
  }
  const all = Array.from(objects.values()).map((one) => one.value).filter(isDict)
  const root = all.filter((one) => nameOf(at(one, 'Type')) === 'Catalog').pop()
  if (root) walk(root.dict.get('Pages'), null, 0, new Set())
  if (!pages.length) for (const one of all) if (nameOf(at(one, 'Type')) === 'Page') pages.push({ value: one, resources: at(one, 'Resources') })

  // ---- fonts ----
  const fonts = new Map()
  async function fontOf(value) {
    if (fonts.has(value)) return fonts.get(value)
    const under = Array.isArray(at(value, 'DescendantFonts')) ? get(at(value, 'DescendantFonts')[0]) : null
    const table = value.dict.has('ToUnicode') ? tableOf(await contentOf(value.dict.get('ToUnicode'))) : null
    const encoding = at(value, 'Encoding')
    const base = nameOf(encoding) || nameOf(at(encoding, 'BaseEncoding'))
    const own = new Map()
    let code = 0
    for (const one of at(encoding, 'Differences') || []) {
      const each = get(one)
      if (typeof each === 'number') code = each
      else own.set(code++, glyph(nameOf(each)))
    }
    const widths = new Map()
    if (under) {
      const list = (at(under, 'W') || []).map(get)
      for (let i = 0; i < list.length;) {
        if (Array.isArray(list[i + 1])) {
          list[i + 1].forEach((w, n) => widths.set(list[i] + n, get(w)))
          i += 2
        } else {
          for (let n = list[i]; n <= list[i + 1] && n - list[i] < 70000; n++) widths.set(n, list[i + 2])
          i += 3
        }
      }
    } else (at(value, 'Widths') || []).forEach((w, i) => widths.set((at(value, 'FirstChar') || 0) + i, get(w)))
    const usual = under ? (typeof at(under, 'DW') === 'number' ? at(under, 'DW') : 1000) : at(at(value, 'FontDescriptor'), 'MissingWidth') || 0
    const matrix = at(value, 'FontMatrix') // a font that is drawn has a scale of its own
    const scale = nameOf(at(value, 'Subtype')) === 'Type3' && Array.isArray(matrix) ? Math.abs(get(matrix[0])) || 0.001 : 0.001
    const size = under ? 2 : 1
    const letter = (n) => {
      if (table && table.map.has(n)) return table.map.get(n)
      if (under) return ''
      if (own.has(n)) return own.get(n) || ''
      if (n < 32) return ''
      if (base === 'MacRomanEncoding') return n < 128 ? String.fromCharCode(n) : MAC[n - 128] || ''
      if (base === 'WinAnsiEncoding' || n < 128 && !STANDARD[n]) return windows(n)
      return STANDARD[n] || windows(n)
    }
    const about = nameOf(at(value, 'BaseFont')) + ' ' + nameOf(at(at(under || value, 'FontDescriptor'), 'FontName'))
    const made = { bold: /bold|black|heavy|semibold|demi|cmbx|\bSFBX/i.test(about), *codes(str) {
      for (let i = 0; i + size <= str.length; i += size) {
        const n = size === 2 ? str.charCodeAt(i) * 256 + str.charCodeAt(i + 1) : str.charCodeAt(i)
        yield { text: letter(n), w: (widths.has(n) ? widths.get(n) || 0 : usual || (widths.size ? 0 : 500)) * scale, space: size === 1 && n === 32 }
      }
    } }
    fonts.set(value, made)
    return made
  }

  // ---- what is written on a page ----
  const times = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]]
  let steps = 0
  async function draw(content, resources, start, out, deep) {
    const read = reader(content)
    let state = { m: start, font: null, size: 1, char: 0, word: 0, wide: 1, lead: 0, rise: 0 }
    const kept = []
    let [text, line] = [[1, 0, 0, 1, 0, 0], [1, 0, 0, 1, 0, 0]]
    const move = (x, y) => (text = line = times([1, 0, 0, 1, x, y], line))
    const show = (str) => {
      if (!state.font) return
      for (const one of state.font.codes(str)) {
        const m = times([state.size * state.wide, 0, 0, state.size, 0, state.rise], times(text, state.m))
        const step = (one.w * state.size + state.char + (one.space ? state.word : 0)) * state.wide
        const height = Math.hypot(m[2], m[3])
        // what stands upright is no line of a resume
        if (one.text && Math.abs(m[1]) < Math.abs(m[0]) + 1e-6) out.push({ text: one.text, x: m[4], y: m[5], w: one.w * Math.hypot(m[0], m[1]), size: height, bold: state.font.bold })
        text = times([1, 0, 0, 1, step, 0], text)
      }
    }
    let args = []
    for (let one = read.next(); one !== null; one = read.next()) {
      if (++steps > 4e6) throw fail('it is too large')
      if (one.word === undefined) {
        args.push(one)
        continue
      }
      const n = args.map((each) => (typeof each === 'number' ? each : 0))
      const last = args[args.length - 1]
      switch (one.word) {
        case 'q': kept.push(state); state = { ...state }; break
        case 'Q': if (kept.length) state = kept.pop(); break
        case 'cm': if (n.length === 6) state.m = times(n, state.m); break
        case 'BT': text = line = [1, 0, 0, 1, 0, 0]; break
        case 'Tf': {
          const font = get(at(at(resources, 'Font'), nameOf(args[0])))
          state.font = isDict(font) ? await fontOf(font) : null
          state.size = n[1] || 1
          break
        }
        case 'Tc': state.char = n[0] || 0; break
        case 'Tw': state.word = n[0] || 0; break
        case 'Tz': state.wide = (n[0] || 100) / 100; break
        case 'TL': state.lead = n[0] || 0; break
        case 'Ts': state.rise = n[0] || 0; break
        case 'Td': move(n[0] || 0, n[1] || 0); break
        case 'TD': state.lead = -(n[1] || 0); move(n[0] || 0, n[1] || 0); break
        case 'Tm': if (n.length === 6) text = line = n; break
        case 'T*': move(0, -state.lead); break
        case 'Tj': if (last && last.str !== undefined) show(last.str); break
        case "'": case '"':
          if (one.word === '"') [state.word, state.char] = [n[0] || 0, n[1] || 0]
          move(0, -state.lead)
          if (last && last.str !== undefined) show(last.str)
          break
        case 'TJ':
          for (const each of Array.isArray(last) ? last : []) {
            if (each && each.str !== undefined) show(each.str)
            else if (typeof each === 'number') text = times([1, 0, 0, 1, (-each / 1000) * state.size * state.wide, 0], text)
          }
          break
        case 'Do': {
          const form = get(at(at(resources, 'XObject'), nameOf(last)))
          if (deep < 8 && isDict(form) && nameOf(at(form, 'Subtype')) === 'Form') {
            const own = (at(form, 'Matrix') || []).map(get)
            await draw(await contentOf(form), at(form, 'Resources') || resources, own.length === 6 ? times(own, state.m) : state.m, out, deep + 1)
          }
          break
        }
        case 'ID': { // a small picture stands in the middle of the text
          const end = /[\s]EI(?=[\s]|$)/g
          end.lastIndex = read.at()
          const m = end.exec(content)
          read.to(m ? m.index + 3 : content.length)
          break
        }
        default:
      }
      args = []
    }
  }

  const lines = []
  const links = []
  for (const [i, { value, resources }] of pages.slice(0, 40).entries()) {
    const parts = value.dict.get('Contents')
    const list = Array.isArray(get(parts)) ? get(parts) : [parts]
    let content = ''
    for (const one of list) content += (await contentOf(one)) + '\n'
    const letters = []
    await draw(content, resources, [1, 0, 0, 1, 0, 0], letters, 0)
    lines.push(...linesOf(letters).map((line) => ({ ...line, page: i })))
    for (const one of at(value, 'Annots') || []) {
      const to = at(at(get(one), 'A'), 'URI')
      if (to && to.str) links.push(to.str)
    }
  }
  if (!lines.length) throw fail('there are no words in it that can be read. Is it a scan, a picture of a page? Then open it, copy the text if you can, and paste that')
  return { lines, links: Array.from(new Set(links)) }
}

// ---- from places to lines ----

const LIGATURES = { '\ufb00': 'ff', '\ufb01': 'fi', '\ufb02': 'fl', '\ufb03': 'ffi', '\ufb04': 'ffl', '\u00a0': ' ', '\u00ad': '-' }
const tidy = (text) => text.replace(/[\ufb00-\ufb04\u00a0\u00ad]/g, (c) => LIGATURES[c]).normalize('NFC').replace(/[\0-\x08\x0b-\x1f\ue000-\uf8ff\ufffd]/g, (c) => (c >= '\ue000' && c <= '\uf8ff' ? '\u2022' : '')).replace(/ {2,}/g, ' ').replace(/ ?\t ?/g, '\t').trim()
function linesOf(letters) {
  const rows = []
  for (const one of letters.filter((each) => each.text.trim() && each.size > 1)) {
    const row = rows.find((each, i) => i > rows.length - 40 && Math.abs(each.y - one.y) < Math.min(each.size, one.size) * 0.35) || rows.find((each) => Math.abs(each.y - one.y) < Math.min(each.size, one.size) * 0.2)
    if (row) row.letters.push(one)
    else rows.push({ y: one.y, size: one.size, letters: [one] })
  }
  rows.sort((a, b) => b.y - a.y)
  // the pieces of a row that stand apart
  const pieces = rows.flatMap((row) => {
    const out = []
    for (const one of row.letters.sort((a, b) => a.x - b.x)) {
      const last = out[out.length - 1]
      const gap = last ? one.x - last.end : 0
      if (last && gap < one.size * 1.6) {
        if (last.bold === last.n && !one.bold) last.lead = last.text.trim().length // it begins with something bold: the name of a group
        last.text += (gap > one.size * 0.11 ? ' ' : '') + one.text
        last.end = Math.max(last.end, one.x + one.w)
        last.bold += one.bold ? 1 : 0
        last.n += 1
      } else out.push({ text: one.text, x: one.x, end: one.x + one.w, y: row.y, size: one.size, bold: one.bold ? 1 : 0, n: 1 })
    }
    return out
  })
  return columnsOf(pieces).flatMap((column) => {
    const made = []
    for (const one of column) {
      const last = made[made.length - 1]
      if (last && last.y === one.y) {
        last.text += '\t' + one.text // it is bold when its first piece is
        last.end = one.end
      }
      else made.push({ ...one })
    }
    return made.map(({ text, size, bold, n, lead, x, end, y }) => ({ text: tidy(text), size: Math.round(size * 10) / 10, bold: bold > n * 0.6, lead: lead || 0, x: Math.round(x), end: Math.round(end), y })).filter((one) => one.text)
  })
}
/**
 * Two columns are read one after the other: when a gap runs down the page that almost nothing crosses, and what stands at its right
 * begins at one edge. Dates at the right edge end at one edge, and are no column.
 */
function columnsOf(pieces) {
  if (pieces.length < 24) return [pieces]
  const [left, right] = [Math.min(...pieces.map((one) => one.x)), Math.max(...pieces.map((one) => one.end))]
  const starts = new Map()
  for (const one of pieces) if (one.x > left + (right - left) * 0.18 && one.x < left + (right - left) * 0.8) starts.set(Math.round(one.x), (starts.get(Math.round(one.x)) || 0) + 1)
  for (const [edge, n] of Array.from(starts).sort((a, b) => b[1] - a[1]).slice(0, 6)) {
    if (n < 6) break
    const cross = pieces.filter((one) => one.x < edge - 3 && one.end > edge - 3)
    const beside = pieces.filter((one) => one.x >= edge - 3)
    const before = pieces.filter((one) => one.end <= edge - 3)
    // a head over both columns is read first
    const top = cross.length ? Math.min(...cross.map((one) => one.y)) : Infinity
    const under = (one) => one.y < top
    if (cross.length > 4 || beside.filter(under).length < 8 || before.filter(under).length < 8 || beside.filter(under).length < pieces.length * 0.2) continue
    // years in front of each job are a table, and belong to the job they stand beside
    if (before.concat(cross).filter((one) => /\b(19|20)\d\d\b/.test(one.text)).length > before.length * 0.2) continue
    return [pieces.filter((one) => !under(one)), before.filter(under), beside.filter(under)]
  }
  return [pieces]
}
