import Link from '@/i18n/Link'

export interface Crumb {
  name: string
  path: string
}

/** "Ahoy Boat › Deniz Rehberi › Kategori"; the last crumb is the current page unless `linkLast`. */
export default function BlogCrumbs({ items, linkLast = false, label = 'Sayfa yolu' }: { items: Crumb[]; linkLast?: boolean; label?: string }) {
  return (
    <nav className="sh-mag-crumbs" aria-label={label}>
      <ol>
        {items.map((c, i) => {
          const last = i === items.length - 1
          return (
            <li key={c.path}>
              {last && !linkLast ? <span aria-current="page">{c.name}</span> : <Link href={c.path}>{c.name}</Link>}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
