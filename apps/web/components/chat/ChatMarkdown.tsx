import Link from '@/i18n/Link'
import { Fragment, type ReactNode } from 'react'

/**
 * Asistan yanıtları için küçük ve güvenli bir Markdown çizici: paragraf, madde
 * listesi, **kalın**, *italik*, `kod` ve [bağlantı](adres). HTML hiç
 * yorumlanmaz (dangerouslySetInnerHTML yok); bağlantılar yalnızca site içi
 * yollar, Ahoy'un kendi alan adları ile WhatsApp destek hattı (https), tel: ve
 * mailto: olabilir, gerisi düz metin kalır: bir ilan metni modele başka bir
 * site adresi yazdırsa bile tıklanabilir bir oltalama bağlantısı oluşmaz.
 */

const EXTERNAL_HOSTS = new Set(['ahoyboat.com', 'www.ahoyboat.com', 'wa.me', 'api.whatsapp.com'])

function allowedHttps(href: string): boolean {
  try {
    const url = new URL(href)
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && EXTERNAL_HOSTS.has(url.hostname.toLowerCase())
  } catch {
    return false
  }
}

type LinkTarget = { kind: 'internal' | 'external'; href: string }

export function safeHref(raw: string): LinkTarget | null {
  const href = raw.trim()
  if (/^\/(?![/\\])[^\s\\]*$/.test(href) || /^#[\w-]*$/.test(href)) return { kind: 'internal', href }
  if ((/^https:\/\/[^\s]+$/i.test(href) && allowedHttps(href)) || /^tel:\+?[\d\s-]+$/i.test(href) || /^mailto:[^\s@]+@[^\s@]+$/i.test(href)) {
    return { kind: 'external', href }
  }
  return null
}

// [metin](adres) | **kalın** | `kod` | *italik* | çıplak https adresi. Alt çizgili italik
// yok: adreslerde ve kimliklerde geçer. Geriye bakan (lookbehind) ifade de yok: iOS 16.3
// ve öncesindeki Safari onu tanımaz ve tüm sayfanın betiği yüklenmez.
const INLINE = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`|\*([^*\n]+)\*|(https:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g

function inline(text: string, onNavigate: (() => void) | undefined, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let n = 0
  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0
    if (index > last) out.push(text.slice(last, index))
    const key = `${keyPrefix}-${n++}`
    const [, linkText, linkHref, bold, code, italic, bareUrl] = match
    if (linkText !== undefined && linkHref !== undefined) {
      out.push(renderLink(linkText, linkHref, key, onNavigate))
    } else if (bold !== undefined) {
      out.push(<strong key={key}>{inline(bold, onNavigate, key)}</strong>)
    } else if (code !== undefined) {
      out.push(<code key={key}>{code}</code>)
    } else if (italic !== undefined) {
      out.push(<em key={key}>{italic}</em>)
    } else if (bareUrl !== undefined) {
      out.push(renderLink(bareUrl.replace(/^https:\/\//, ''), bareUrl, key, onNavigate))
    }
    last = index + match[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function renderLink(label: string, rawHref: string, key: string, onNavigate?: () => void): ReactNode {
  const target = safeHref(rawHref)
  if (!target) return <Fragment key={key}>{label}</Fragment>
  if (target.kind === 'internal') {
    return (
      <Link key={key} href={target.href} onClick={onNavigate}>
        {label}
      </Link>
    )
  }
  return (
    <a key={key} href={target.href} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  )
}

type Block = { type: 'p'; lines: string[] } | { type: 'ul' | 'ol'; items: string[] }

function blocks(text: string): Block[] {
  const out: Block[] = []
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line)
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    const last = out[out.length - 1]
    if (bullet || numbered) {
      const type = bullet ? 'ul' : 'ol'
      const item = (bullet ?? numbered)![1]!
      if (last && last.type === type) last.items.push(item)
      else out.push({ type, items: [item] })
    } else if (line.trim() === '') {
      out.push({ type: 'p', lines: [] })
    } else {
      // "# Başlık" gibi satırlar düz (kalın) paragrafa döner.
      const heading = /^#{1,6}\s+(.*)$/.exec(line)
      const content = heading ? `**${heading[1]}**` : line
      if (last && last.type === 'p' && last.lines.length > 0) last.lines.push(content)
      else out.push({ type: 'p', lines: [content] })
    }
  }
  return out.filter(b => (b.type === 'p' ? b.lines.length > 0 : b.items.length > 0))
}

export default function ChatMarkdown({ text, onNavigate }: { text: string; onNavigate?: () => void }) {
  return (
    <>
      {blocks(text).map((block, i) => {
        const key = `b${i}`
        if (block.type === 'p') {
          return (
            <p key={key}>
              {block.lines.map((line, j) => (
                <Fragment key={j}>
                  {j > 0 && <br />}
                  {inline(line, onNavigate, `${key}-${j}`)}
                </Fragment>
              ))}
            </p>
          )
        }
        const List = block.type
        return (
          <List key={key}>
            {block.items.map((item, j) => (
              <li key={j}>{inline(item, onNavigate, `${key}-${j}`)}</li>
            ))}
          </List>
        )
      })}
    </>
  )
}
