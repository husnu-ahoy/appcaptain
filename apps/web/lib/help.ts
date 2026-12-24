/** Yardım Merkezi'nin türleri ve listeleme yardımcıları. Makalelerin kendisi lib/helpArticles.ts'te (yalnız sunucuda). */
export type HelpAudience = 'misafir' | 'kaptan'
export type HelpTopic = 'booking' | 'payment' | 'safety' | 'account' | 'listing'
export type HelpBlock = string | { steps: string[] } | { list: string[] }

export interface HelpArticle {
  slug: string
  audience: HelpAudience
  /** Konunun sayfa dilindeki adı. */
  topic: string
  topicKey: HelpTopic
  title: string
  summary: string
  body: HelpBlock[]
  links?: { label: string; href: string }[]
}

export const helpHref = (slug: string) => `/yardim-merkezi/${slug}`

/** Konular, makalelerin sırasıyla. */
export function helpTopics(all: readonly HelpArticle[], audience: HelpAudience): { topic: string; key: HelpTopic; articles: HelpArticle[] }[] {
  const list = all.filter(a => a.audience === audience)
  return [...new Set(list.map(a => a.topicKey))].map(key => {
    const articles = list.filter(a => a.topicKey === key)
    return { topic: articles[0]!.topic, key, articles }
  })
}

const fold = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/** Her kelimesi geçen makaleler ("odeme iade" da "ödeme" bulur); başlıkta geçenler önce. */
export function searchHelp(query: string, articles: readonly HelpArticle[]): HelpArticle[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const has = (text: string) => words.every(w => fold(text).includes(w))
  const full = (a: HelpArticle) =>
    [a.title, a.summary, a.topic, ...a.body.map(b => (typeof b === 'string' ? b : ('steps' in b ? b.steps : b.list).join(' ')))].join(' ')
  return articles.filter(a => has(full(a))).sort((a, b) => Number(has(b.title)) - Number(has(a.title)))
}
