// Dil dosyaları birbirini tutuyor mu? Anahtar, {değişken} ve <etiket> farkı ya da boş metin build'i durdurur.
import { readdirSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const flat = (value, path = '') =>
  value !== null && typeof value === 'object' ? Object.entries(value).flatMap(([k, v]) => flat(v, path ? `${path}.${k}` : k)) : [[path, value]]

/** Metnin içindeki {değişken} ve <etiket> adları; {count, plural, one {boat} …} içindeki dallar metin sayılır. */
function parts(text) {
  const found = new Set([...text.matchAll(/<(\w+)>/g)].map(m => `<${m[1]}>`))
  const read = (from, inText) => {
    for (let i = from; i < text.length; i++) {
      if (text[i] === '}') return i
      if (text[i] !== '{') continue
      const name = inText && /^\{\s*(\w+)/.exec(text.slice(i))
      if (name) found.add(`{${name[1]}}`)
      i = read(i + 1, !inText)
    }
    return text.length
  }
  read(0, true)
  return [...found].sort().join(' ')
}

export function compareMessages(tr, en) {
  const [a, b] = [new Map(flat(tr)), new Map(flat(en))]
  const problems = []
  for (const [key, text] of a) {
    if (!b.has(key)) problems.push(`en.json'da yok: ${key}`)
    else if (typeof text === 'string' && typeof b.get(key) === 'string' && parts(text) !== parts(b.get(key))) problems.push(`değişken ya da etiket farklı: ${key} (tr: ${parts(text) || '-'}, en: ${parts(b.get(key)) || '-'})`)
  }
  for (const key of b.keys()) if (!a.has(key)) problems.push(`tr.json'da yok: ${key}`)
  for (const [file, map] of [['tr', a], ['en', b]]) for (const [key, text] of map) if (typeof text !== 'string' || !text.trim()) problems.push(`${file}.json: boş ya da metin değil: ${key}`)
  return { problems, count: a.size }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = name => JSON.parse(readFileSync(new URL(`../messages/${name}.json`, import.meta.url), 'utf8'))
  const pages = compareMessages(read('tr'), read('en'))
  // Uzun içerikler (örnek deneyimler, yardım, rotalar, profiller, gizlilik) ayrı klasördedir; aynı kurala uyar.
  const folders = readdirSync(new URL('../messages/', import.meta.url), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)
  const long = folders.map(name => ({ name, ...compareMessages(read(`${name}/tr`), read(`${name}/en`)) }))
  const problems = [...pages.problems, ...long.flatMap(f => f.problems.map(p => `${f.name}: ${p}`))]
  const count = long.reduce((n, f) => n + f.count, pages.count)
  // Kaptan yardım yazılarının İngilizce adresi olmaz: i18n/routes.ts listesi lib/helpArticles.ts ile aynı kalmalı.
  const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
  const inHelp = [...source('lib/helpArticles.ts').matchAll(/slug: '([^']+)',\s*audience: 'kaptan'/g)].map(m => m[1])
  const inRoutes = [...(/CAPTAIN_HELP = \[([^\]]*)\]/.exec(source('i18n/routes.ts'))?.[1] ?? '').matchAll(/'([^']+)'/g)].map(m => m[1])
  if (inHelp.join() !== inRoutes.join()) problems.push(`i18n/routes.ts CAPTAIN_HELP, lib/helpArticles.ts ile aynı değil: ${inHelp.join(', ')}`)
  if (problems.length > 0) {
    console.error(`Dil dosyaları eşleşmiyor (${problems.length}):\n${problems.map(p => `  - ${p}`).join('\n')}`)
    process.exit(1)
  }
  console.log(`Dil dosyaları eşleşiyor: ${count} metin.`)
}
