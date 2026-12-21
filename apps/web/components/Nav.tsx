'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import AuthModal from '@/components/auth/AuthModal'
import RangeCalendar, { type DateRangeValue } from '@/components/sh/RangeCalendar'
import {
  BadgePercent,
  CalendarDays,
  ChevronRight,
  Compass,
  Heart,
  Info,
  LifeBuoy,
  LogIn,
  LogOut,
  Luggage,
  MapPin,
  Menu,
  MessageSquare,
  Sailboat,
  Search,
  Settings,
  Gift,
  UserPlus,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { Logo } from '@/components/home/Logo'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'
import { applyPendingInvite } from '@/lib/invite'
import { displayName, initials } from '@/lib/account'
import { kindBySlug } from '@/lib/listingUrl'


function fmtShort(d: Date) {
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
}

interface LocationSuggestion {
  label: string
  sub: string
}

const DEFAULT_SUGGESTIONS: LocationSuggestion[] = [
  { label: 'Göcek', sub: 'Muğla, Türkiye' },
  { label: 'Bodrum', sub: 'Muğla, Türkiye' },
  { label: 'Marmaris', sub: 'Muğla, Türkiye' },
  { label: 'Çeşme', sub: 'İzmir, Türkiye' },
  { label: 'Antalya', sub: 'Antalya, Türkiye' },
]

/** Tekne sayfaları: liste, tip sayfaları (/motoryat-kiralama/...) ve ilanlar. */
const isBoatPath = (p: string) =>
  p.startsWith('/tekne-kiralama') || p.startsWith('/listing') || kindBySlug(p.split('/')[1] ?? '') !== null
const isExperiencePath = (p: string) => p.startsWith('/deneyimler')

/** Masaüstü header'ın ortasındaki sayfa bağlantıları (sayfa en üstteyken). */
const NAV_LINKS: { href: string; label: string; match: (path: string) => boolean }[] = [
  { href: '/tekne-kiralama', label: 'Tekneler', match: isBoatPath },
  { href: '/deneyimler', label: 'Deneyimler', match: isExperiencePath },
  { href: '/neden-ahoy', label: 'Neden AhoyBoat', match: p => p.startsWith('/neden-ahoy') },
]

/** Telefonda header'daki bağlantılar gizli: Tekneler ve Deneyimler menüde (sahibin isteği, 12-21). */
const PHONE_NAV_LINKS: { href: string; label: string; icon: LucideIcon; match: (path: string) => boolean }[] = [
  { href: '/tekne-kiralama', label: 'Tekneler', icon: Sailboat, match: isBoatPath },
  { href: '/deneyimler', label: 'Deneyimler', icon: Compass, match: isExperiencePath },
]

/**
 * Menünün orta bölümü (ikonlu, sağda ok). Neden Ahoy Boat, Forum, Deniz Rehberi, Rota Haritası, Kaptanlar ve
 * Kaptan Paneli menüde yok (sahibin isteği, 12-20); Tekneler ve Deneyimler yalnız telefonda var (12-21).
 */
const USER_MENU_LINKS = [
  { href: '/cashback', label: 'Cashback Programı', icon: BadgePercent },
  { href: '/hediye-karti', label: 'Hediye kartı', icon: Gift },
  { href: '/hakkimizda', label: 'Hakkımızda', icon: Info },
]
/** Giriş yapmış müşterinin hesap bağlantıları (menünün üstünde, ikonlu). */
const USER_MENU_ACCOUNT = [
  { href: '/favorilerim', label: 'İstek listesi', icon: Heart },
  { href: '/mesajlarim', label: 'Mesajlar', icon: MessageSquare },
  { href: '/rezervasyonlarim', label: 'Rezervasyonlarım', icon: Luggage },
]

/** Menü satırının içi: solda ikon, yazı, istenirse sağda ok. */
function MenuRow({ icon: Icon, label, chevron = false }: { icon: LucideIcon; label: string; chevron?: boolean }) {
  return (
    <>
      <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
      <span className="nav-ud-label">{label}</span>
      {chevron && <ChevronRight className="nav-ud-chev" size={20} strokeWidth={1.8} aria-hidden="true" />}
    </>
  )
}

/** Header yüksekliği; sayfadaki büyük arama bunun altına kayınca kompakt arama görünür. */
const NAV_HEIGHT = 96
/** Telefon düzeni (ahoy.css ile aynı kırılım): menü tam genişlikte bir panel olur. */
const MOBILE = '(max-width: 860px)'

type Mode = 'rental' | 'experience'
type Field = 'location' | 'date' | null

interface NavProps {
  logoUrl?: string | null
  locationSuggestions?: LocationSuggestion[]
}

export default function Nav({ logoUrl = null, locationSuggestions = DEFAULT_SUGGESTIONS }: NavProps) {
  const router = useRouter()
  const pathname = usePathname() ?? '/'
  // Kapsül başlık (.sh-nav--home) artık her sayfada: sahibin isteği (2026-12-21, "ana sayfadaki header'ı
  // diğer tüm sayfalarda da kullanalım"). Sınıf adı eski kaldı; yalnız ana sayfaya özel bir şey yok.
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup' | null>(null)
  const closeAuth = useCallback(() => setAuthModalMode(null), [])

  // üstteyken bağlantılar, kaydırınca kompakt arama
  const [compact, setCompact] = useState(false)
  // genişletilmiş arama
  const [searchOpen, setSearchOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('rental')
  const [field, setField] = useState<Field>(null)
  const [location, setLocation] = useState('')
  const [range, setRange] = useState<DateRangeValue>({ start: null, end: null })

  const navRef = useRef<HTMLElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const locationInputRef = useRef<HTMLInputElement>(null)

  // Giriş yapmış müşteri oturumu
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user))
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      // davet bağlantısıyla gelip yeni üye olduysa kodu bir kez kaydet (lib/invite.ts; eski hesap ve kendi kodu yazılmaz)
      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') void applyPendingInvite(session?.user)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Sayfada büyük arama kutusu varsa (ana sayfa hero'su) o header'ın altına kayınca,
  // yoksa biraz kaydırınca kompakt aramaya geç.
  useEffect(() => {
    const onScroll = () => {
      const hero = document.querySelector('[data-hero-search]') as HTMLElement | null
      setCompact(hero ? hero.getBoundingClientRect().bottom < NAV_HEIGHT : window.scrollY > 80)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [pathname])

  const closeSearch = useCallback(() => {
    setSearchOpen(false)
    setField(null)
  }, [])

  // Sayfa değişince açık panelleri kapat
  useEffect(() => {
    closeSearch()
    setUserMenuOpen(false)
  }, [pathname, closeSearch])

  // Telefonda menü açıkken sayfa kaymasın (panel ekranı kaplar)
  useEffect(() => {
    if (!userMenuOpen || !window.matchMedia(MOBILE).matches) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [userMenuOpen])

  // Dışarı tıklama ve Escape
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!userMenuRef.current?.contains(e.target as Node)) setUserMenuOpen(false)
      if (!navRef.current?.contains(e.target as Node)) closeSearch()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      closeSearch()
      setUserMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [closeSearch])

  const openSearch = (f: Field = 'location') => {
    setSearchOpen(true)
    setField(f)
    if (f === 'location') requestAnimationFrame(() => locationInputRef.current?.focus())
  }

  const submit = () => {
    const q = location.trim()
    const path = mode === 'rental' ? '/tekne-kiralama' : '/deneyimler'
    closeSearch()
    router.push(q ? `${path}?city=${encodeURIComponent(q)}` : path)
  }

  const suggestions = locationSuggestions.filter(
    s => !location || s.label.toLocaleLowerCase('tr').includes(location.toLocaleLowerCase('tr')),
  )
  const dateText = range.start ? `${fmtShort(range.start)} — ${range.end ? fmtShort(range.end) : '?'}` : null

  return (
    <>
      {searchOpen && <div className="nav-search-overlay" onClick={closeSearch} aria-hidden="true" />}
      <nav
        ref={navRef}
        className={`sh-nav sh-nav--home${compact ? ' sh-nav--compact' : ''}${searchOpen ? ' sh-nav--open' : ''}`}
        role="navigation"
        aria-label="Ana navigasyon"
      >
        <div className="sh-container sh-nav-inner">
          {/* Logo */}
          <div className="sh-nav-left">
            <Link href="/" className="sh-nav-logo" aria-label="AhoyBoat ana sayfa">
              {logoUrl ? (
                <Image src={logoUrl} alt="AhoyBoat" width={220} height={44} className="nav-logo-mark" unoptimized priority />
              ) : (
                <Logo priority />
              )}
            </Link>
          </div>

          {/* Orta: sayfa bağlantıları ↔ kompakt arama ↔ (açıkken) arama türü sekmeleri */}
          <div className="sh-nav-center">
            {searchOpen ? (
              <div className="sh-nav-modes" role="tablist" aria-label="Arama türü">
                {(
                  [
                    ['rental', 'Tekne kiralama'],
                    ['experience', 'Deneyimler'],
                  ] as const
                ).map(([key, label]) => (
                  <button key={key} type="button" role="tab" aria-selected={mode === key} className={mode === key ? 'is-active' : undefined} onClick={() => setMode(key)}>
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="sh-nav-links" aria-hidden={compact}>
                  {NAV_LINKS.map(l => (
                    <Link key={l.label} href={l.href} className={l.match(pathname) ? 'is-active' : undefined} tabIndex={compact ? -1 : undefined}>
                      {l.label}
                    </Link>
                  ))}
                </div>
                <button
                  type="button"
                  className="sh-search-pill"
                  onClick={() => openSearch('location')}
                  aria-label="Arama formunu aç"
                  aria-hidden={!compact}
                  tabIndex={compact ? undefined : -1}
                >
                  <span className="sh-sp-field">
                    <MapPin size={18} fill="currentColor" stroke="#fff" strokeWidth={1.5} aria-hidden="true" />
                    {location || 'Nereye?'}
                  </span>
                  <span className="sh-sp-div" aria-hidden="true" />
                  <span className="sh-sp-field">
                    <CalendarDays size={18} aria-hidden="true" />
                    {range.start && range.end ? `${fmtShort(range.start)} – ${fmtShort(range.end)}` : 'Ne zaman?'}
                  </span>
                  <span className="sh-sp-btn" aria-hidden="true">
                    <Search size={20} strokeWidth={2} />
                  </span>
                </button>
              </>
            )}
          </div>

          {/* Sağ: Kaptan Paneli + menü */}
          <div className="sh-nav-right">
            <a href={CAPTAIN_APP_URL} className="sh-btn sh-captain-btn">
              Kaptan Paneli
            </a>

            <div className="nav-user-wrap" ref={userMenuRef}>
              {userMenuOpen && <div className="nav-menu-overlay" onClick={() => setUserMenuOpen(false)} aria-hidden="true" />}
              <button
                className={`sh-menu-pill${userMenuOpen ? ' open' : ''}`}
                onClick={() => setUserMenuOpen(o => !o)}
                aria-haspopup="true"
                aria-expanded={userMenuOpen}
                aria-label="Kullanıcı menüsü"
              >
                <Menu size={18} strokeWidth={2} aria-hidden="true" />
                {user ? (
                  <span className="sh-menu-avatar" aria-hidden="true">
                    {initials(user)}
                  </span>
                ) : (
                  <span className="sh-menu-avatar sh-menu-avatar--guest" aria-hidden="true">
                    <UserRound size={18} strokeWidth={2} />
                  </span>
                )}
              </button>

              {userMenuOpen && (
                <div className="nav-user-dropdown" role="menu" aria-label="Kullanıcı menüsü">
                  {/* nav-ud-phone yalnız telefonda, nav-ud-desk yalnız masaüstünde görünür (ahoy.css). Telefonda
                      İstek listesi, Mesajlar ve Rezervasyonlarım "Profil" başlığının altında (sahibin isteği, 12-21);
                      oturum yoksa bu sayfalar giriş ister (AccountGate). */}
                  {user ? (
                    <>
                      <p className="nav-ud-title nav-ud-phone" role="none">
                        Profil
                      </p>
                      <div className="nav-ud-me" role="none">
                        <span className="nav-ud-me-ava" aria-hidden="true">
                          {initials(user)}
                        </span>
                        <span>
                          <b>{displayName(user)}</b>
                          {user.email && <small>{user.email}</small>}
                        </span>
                      </div>
                      <div className="nav-ud-divider nav-ud-desk" aria-hidden="true" />
                      <div className="nav-ud-section">
                        {USER_MENU_ACCOUNT.map(({ href, label, icon }) => (
                          <Link
                            key={href}
                            href={href}
                            className={`nav-ud-item${pathname === href ? ' is-current' : ''}`}
                            role="menuitem"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <MenuRow icon={icon} label={label} chevron />
                          </Link>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="nav-ud-title" role="none">
                        Profil
                      </p>
                      <div className="nav-ud-section">
                        <button
                          type="button"
                          className="nav-ud-item nav-ud-item--button"
                          role="menuitem"
                          onClick={() => {
                            setUserMenuOpen(false)
                            setAuthModalMode('signin')
                          }}
                        >
                          <MenuRow icon={LogIn} label="Giriş yap veya kayıt ol" />
                        </button>
                        {USER_MENU_ACCOUNT.map(({ href, label, icon }) => (
                          <Link
                            key={href}
                            href={href}
                            className={`nav-ud-item nav-ud-phone${pathname === href ? ' is-current' : ''}`}
                            role="menuitem"
                            onClick={() => setUserMenuOpen(false)}
                          >
                            <MenuRow icon={icon} label={label} chevron />
                          </Link>
                        ))}
                      </div>
                    </>
                  )}
                  <div className="nav-ud-divider nav-ud-phone" aria-hidden="true" />
                  <div className="nav-ud-section nav-ud-phone">
                    {PHONE_NAV_LINKS.map(({ href, label, icon, match }) => (
                      <Link
                        key={href}
                        href={href}
                        className={`nav-ud-item${match(pathname) ? ' is-current' : ''}`}
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <MenuRow icon={icon} label={label} chevron />
                      </Link>
                    ))}
                  </div>
                  <div className="nav-ud-divider" aria-hidden="true" />
                  <div className="nav-ud-section">
                    {user && (
                      <Link
                        href="/hesabim"
                        className={`nav-ud-item${pathname === '/hesabim' ? ' is-current' : ''}`}
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <MenuRow icon={Settings} label="Hesap ayarları" chevron />
                      </Link>
                    )}
                    {!user && (
                      <Link
                        href="/favorilerim"
                        className={`nav-ud-item nav-ud-desk${pathname === '/favorilerim' ? ' is-current' : ''}`}
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <MenuRow icon={Heart} label="İstek listesi" chevron />
                      </Link>
                    )}
                    <Link
                      href="/davet"
                      className={`nav-ud-item${pathname === '/davet' ? ' is-current' : ''}`}
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <MenuRow icon={UserPlus} label="Arkadaşını davet et" chevron />
                    </Link>
                    {USER_MENU_LINKS.map(({ href, label, icon }) => (
                      <Link
                        key={href}
                        href={href}
                        className={`nav-ud-item${pathname === href ? ' is-current' : ''}`}
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <MenuRow icon={icon} label={label} chevron />
                      </Link>
                    ))}
                  </div>
                  <div className="nav-ud-divider" aria-hidden="true" />
                  <div className="nav-ud-section">
                    <Link href="/iletisim" className="nav-ud-item" role="menuitem" onClick={() => setUserMenuOpen(false)}>
                      <MenuRow icon={LifeBuoy} label="Yardım ve iletişim" />
                    </Link>
                    {user && (
                      <button
                        type="button"
                        className="nav-ud-item nav-ud-item--button"
                        role="menuitem"
                        onClick={() => {
                          setUserMenuOpen(false)
                          void supabase.auth.signOut()
                        }}
                      >
                        <MenuRow icon={LogOut} label="Çıkış yap" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Genişletilmiş arama çubuğu (ikinci satır) */}
          {searchOpen && (
            <div className="sh-nsb-wrap">
              <form
                className={`sh-nsb${field ? ' has-active' : ''}`}
                role="search"
                onSubmit={e => {
                  e.preventDefault()
                  submit()
                }}
              >
                <label className={`sh-nsf sh-nsf--loc${field === 'location' ? ' is-active' : ''}`} onClick={() => setField('location')}>
                  <span className="sh-nsf-label">Nereye</span>
                  <input
                    ref={locationInputRef}
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    onFocus={() => setField('location')}
                    placeholder={mode === 'rental' ? 'Liman veya bölge ara' : 'Deneyim veya bölge ara'}
                    aria-label="Nereye"
                  />
                </label>
                <button type="button" className={`sh-nsf${field === 'date' ? ' is-active' : ''}`} onClick={() => setField(f => (f === 'date' ? null : 'date'))}>
                  <span className="sh-nsf-label">Ne zaman</span>
                  <span className={`sh-nsf-value${dateText ? '' : ' is-empty'}`}>{dateText ?? 'Tarih ekle'}</span>
                </button>
                <button type="submit" className="sh-nsb-go" aria-label={mode === 'rental' ? 'Tekne ara' : 'Deneyim ara'}>
                  <Search size={20} strokeWidth={2.4} aria-hidden="true" />
                  <span>Ara</span>
                </button>

                {field === 'location' && suggestions.length > 0 && (
                  <div className="sh-pop sh-pop-list sh-nsb-pop sh-nsb-pop--loc">
                    <p className="sh-nsb-pop-title">Önerilen yerler</p>
                    {suggestions.map(s => (
                      <button
                        key={s.label}
                        type="button"
                        className="sh-pop-item sh-nsb-sug"
                        onClick={() => {
                          setLocation(s.label)
                          setField('date')
                        }}
                      >
                        <span className="sh-nsb-sug-ico" aria-hidden="true">
                          <MapPin size={18} strokeWidth={1.8} />
                        </span>
                        <span>
                          <b>{s.label}</b>
                          <span>{s.sub}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {field === 'date' && (
                  <div className="sh-pop sh-nsb-pop sh-nsb-pop--cal">
                    <RangeCalendar
                      value={range}
                      onChange={v => {
                        setRange(v)
                        if (v.start && v.end) setField(null)
                      }}
                    />
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      </nav>

      {authModalMode ? <AuthModal initialMode={authModalMode} onClose={closeAuth} /> : null}
    </>
  )
}
