import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { fetchBoats, fetchExperiences, fetchLocations } from '@/lib/api'
import { fetchAllBlogPosts, fetchBlogCategories } from '@/lib/blog'
import { categoryHref, postHref } from '@/lib/blogFormat'
import { SAMPLE_EXPERIENCES } from '@/lib/content/sampleExperiences'
import { EXPERIENCE_TYPES, typeHref } from '@/lib/content/experienceTypes'
import { CAPTAIN_APP_URL, CAPTAIN_SIGNUP_URL } from '@/lib/siteLinks'
import { cleanText } from '@/lib/boatFormat'
import { listingPathOf } from '@/lib/listingUrl'
import { CAPTAINS } from '../kaptanlar/data'
import { OWNERS } from '../tekne-sahipleri/data'

export const metadata: Metadata = {
  title: 'Site haritası — AhoyBoat',
  description: 'AhoyBoat sitesindeki tüm sayfalar: tekne kiralama, deneyimler, bölgeler, deniz rehberi, kaptanlar ve hesap sayfaları.',
}

// Tekneler, deneyimler ve bölgeler canlı API'den gelir.
export const dynamic = 'force-dynamic'

interface Item {
  href: string
  label: string
  note?: string
  external?: boolean
}
interface Group {
  id: string
  title: string
  desc?: string
  items: Item[]
}

export default async function SiteHaritasiPage() {
  const [boats, experiences, locations, posts, blogCategories] = await Promise.all([
    fetchBoats({ limit: 100 }),
    fetchExperiences({ limit: 100 }),
    fetchLocations(),
    fetchAllBlogPosts(),
    fetchBlogCategories(),
  ])
  const expItems: Item[] =
    experiences.items.length > 0
      ? experiences.items.map(e => ({ href: `/deneyimler/${e.id}`, label: e.title }))
      : SAMPLE_EXPERIENCES.map(e => ({ href: `/deneyimler/${e.id}`, label: e.title, note: 'Örnek' }))

  const groups: Group[] = [
    {
      id: 'kesfet',
      title: 'Keşfet',
      items: [
        { href: '/', label: 'Ana sayfa' },
        { href: '/tekne-kiralama', label: 'Tekne kiralama' },
        { href: '/tekne-kiralama?model=weekly_charter', label: 'Mavi yolculuk' },
        { href: '/deneyimler', label: 'Deneyimler' },
        { href: '/#lokasyonlar', label: 'Popüler lokasyonlar' },
        { href: '/rotalar', label: 'Rota haritaları' },
      ],
    },
    {
      id: 'bolgeler',
      title: 'Bölgelere göre tekne kiralama',
      items: locations.map(l => ({ href: `/tekne-kiralama?city=${encodeURIComponent(l.city)}`, label: `${cleanText(l.city)} tekne kiralama`, note: `${l.boatCount} tekne` })),
    },
    {
      id: 'tekneler',
      title: 'Tekneler',
      desc: 'Yayındaki tüm tekne ilanları',
      items: boats.items.map(b => ({ href: listingPathOf(b), label: cleanText(b.title ?? 'İsimsiz tekne'), note: b.city ? cleanText(b.city) : undefined })),
    },
    {
      id: 'deneyimler',
      title: 'Deneyimler',
      items: [
        { href: '/deneyimler', label: 'Tüm deneyimler' },
        ...EXPERIENCE_TYPES.filter(t => !t.hideWhenEmpty).map(t => ({ href: typeHref(t), label: t.label })),
        ...expItems,
      ],
    },
    {
      id: 'ahoy',
      title: 'AhoyBoat',
      items: [
        { href: '/neden-ahoy', label: 'Neden AhoyBoat' },
        { href: '/hakkimizda', label: 'Hakkımızda' },
        { href: '/iletisim', label: 'İletişim' },
        { href: '/yardim-merkezi', label: 'Yardım Merkezi' },
        { href: '/kariyer', label: 'Kariyer' },
        { href: '/tanitim-ortagi', label: 'Tanıtım ortaklığı' },
        { href: '/cashback', label: 'Cashback programı' },
        { href: '/hediye-karti', label: 'Hediye kartı' },
        { href: '/davet', label: 'Arkadaşını davet et' },
        { href: '/site-haritasi', label: 'Site haritası' },
        { href: '/gizlilik', label: 'Gizlilik politikası ve KVKK' },
      ],
    },
    {
      id: 'rehber',
      title: 'Topluluk ve deniz rehberi',
      items: [
        { href: '/forum', label: 'Denizci forumu' },
        { href: '/blog', label: 'Deniz Rehberi' },
        ...blogCategories.filter(c => posts.some(p => p.category === c.slug)).map(c => ({ href: categoryHref(c.slug), label: c.name, note: 'Kategori' })),
        ...posts.map(p => ({ href: postHref(p.slug), label: p.title, note: p.categoryLabel || undefined })),
      ],
    },
    {
      id: 'kaptanlar',
      title: 'Kaptanlar',
      items: [{ href: '/kaptanlar', label: 'Tüm kaptanlar' }, ...CAPTAINS.map(c => ({ href: `/kaptanlar/${c.slug}`, label: c.name }))],
    },
    {
      id: 'tekne-sahipleri',
      title: 'Tekne sahipleri',
      items: [
        { href: '/tekne-sahipleri', label: 'Tekne sahipleri için AhoyBoat' },
        { href: '/tekne-sahipleri/profiller', label: 'Tekne sahibi profilleri' },
        ...OWNERS.map(o => ({ href: `/tekne-sahipleri/${o.slug}`, label: o.name })),
        { href: '/partner', label: 'Teknesini AhoyBoat’ta listele' },
        { href: CAPTAIN_SIGNUP_URL, label: 'Kaptan hesabı oluştur', external: true },
        { href: CAPTAIN_APP_URL, label: 'Kaptan Paneli', external: true },
      ],
    },
    {
      id: 'hesabim',
      title: 'Hesabım',
      desc: 'Giriş yaptıktan sonra',
      items: [
        { href: '/favorilerim', label: 'Favoriler' },
        { href: '/mesajlarim', label: 'Mesajlar' },
        { href: '/rezervasyonlarim', label: 'Rezervasyonlarım' },
        { href: '/hesabim', label: 'Kişisel bilgiler' },
        { href: '/hesabim/giris-ve-guvenlik', label: 'Giriş ve güvenlik' },
        { href: '/hesabim/bildirimler', label: 'Bildirimler' },
      ],
    },
  ].filter(g => g.items.length > 0)

  return (
    <div className="sh-home sh-sm-page">
      <section className="sh-pg-hero" aria-labelledby="sm-title">
        <div className="sh-container sh-pg-hero-grid">
          <div>
            <p className="sh-cb-kicker">Site haritası</p>
            <h1 id="sm-title" className="sh-cb-title sh-pg-h1">
              AhoyBoat’taki her sayfa
              <span>tek yerde.</span>
            </h1>
          </div>
          <nav className="sh-sm-jump" aria-label="Bölümler">
            {groups.map(g => (
              <a key={g.id} href={`#${g.id}`}>
                {g.title}
              </a>
            ))}
          </nav>
        </div>
      </section>

      <section className="sh-sect sh-sect--white sh-pg-sect">
        <div className="sh-container">
          {groups.map(g => (
            <section key={g.id} id={g.id} className="sh-sm-group" aria-labelledby={`sm-${g.id}`}>
              <header>
                <h2 id={`sm-${g.id}`}>{g.title}</h2>
                <p>
                  {g.desc ? `${g.desc} · ` : ''}
                  {g.items.length} sayfa
                </p>
              </header>
              <ul>
                {g.items.map(item => (
                  <li key={`${g.id}-${item.href}`}>
                    {item.external ? (
                      <a href={item.href} target="_blank" rel="noopener noreferrer">
                        {item.label}
                        <ArrowUpRight size={15} strokeWidth={2} aria-label="(yeni sekmede açılır)" />
                      </a>
                    ) : (
                      <Link href={item.href}>{item.label}</Link>
                    )}
                    {item.note && <small>{item.note}</small>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {/* Ana sayfadaki Kadıköy fotoğrafı; CC BY 2.0 lisansının şartı: fotoğrafçının adı ve lisans bağlantısı */}
          <p className="sh-loc-credit">
            Haydarpaşa fotoğrafı:{' '}
            <a href="https://www.flickr.com/photos/wm_archiv/2719081625/" target="_blank" rel="noopener noreferrer">
              Allie_Caulfield
            </a>
            ,{' '}
            <a href="https://creativecommons.org/licenses/by/2.0/deed.tr" target="_blank" rel="noopener noreferrer">
              CC BY 2.0
            </a>{' '}
            (kırpıldı, renkleri düzenlendi)
          </p>
        </div>
      </section>
    </div>
  )
}
