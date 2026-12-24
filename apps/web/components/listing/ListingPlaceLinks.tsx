import Link from '@/i18n/Link'
import type { ListingLinkGroup } from '@/lib/listingLinks'

/**
 * The very bottom of a listing: nearest destination pages ("Arnavutköy · Tekne kiralama
 * Arnavutköy") and the boat-type pages of the listing's place ("Gulet kiralama Bodrum").
 */
export default function ListingPlaceLinks({ nearby, types }: { nearby: ListingLinkGroup | null; types: ListingLinkGroup | null }) {
  if (!nearby && !types) return null
  return (
    <section className="sh-ld-sec sh-ld-wide sh-ld-places">
      {nearby && (
        <nav aria-labelledby="ld-near-title">
          <h2 className="sh-ld-h2" id="ld-near-title">
            {nearby.title}
          </h2>
          <ul className="sh-ld-near">
            {nearby.items.map(i => (
              <li key={i.href}>
                <b>{i.name}</b>
                <Link href={i.href}>{i.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {types && (
        <nav aria-labelledby="ld-kinds-title">
          <h2 className="sh-ld-h2" id="ld-kinds-title">
            {types.title}
          </h2>
          <ul className="sh-ld-kinds">
            {types.items.map(i => (
              <li key={i.href}>
                <Link href={i.href}>{i.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </section>
  )
}
