'use client'

import Image from 'next/image'
import Link from '@/i18n/Link'
import { usePathname, useRouter } from '@/i18n/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import AuthModal from '@/components/auth/AuthModal'
import { BoatIcon, ExperienceIcon, type LineIconProps } from '@/components/MenuIcons'
import PhoneSearch, { type SearchMode } from '@/components/PhoneSearch'
import { NearMeRow } from '@/components/search/NearMe'
import RangeCalendar, { type DateRangeValue } from '@/components/sh/RangeCalendar'
import {
  BadgePercent,
  CalendarDays,
  ChevronRight,
  CircleUserRound,
  Handshake,
  Heart,
  Info,
  LifeBuoy,
  LogIn,
  LogOut,
  Luggage,
  MapPin,
  Menu,
  MessageSquare,
  Search,
  Settings,
  Gift,
  UserPlus,
  type LucideIcon,
} from 'lucide-react'
import { MenuLanguage } from '@/components/language/LanguageSwitcher'
import { INTL_LOCALE, type Locale } from '@/i18n/config'
import { foldText } from '@/i18n/text'
import { Logo } from '@/components/home/Logo'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'
import { applyPendingInvite } from '@/lib/invite'
import { displayName, initials } from '@/lib/account'
import { kindBySlug } from '@/lib/listingUrl'
import { toISODate } from '@/lib/boatFormat'
import { NEAR_PARAM } from '@/lib/myLocation'


function fmtShort(d: Date, locale: Locale) {
  return d.toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'short' })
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
const NAV_LINKS: { href: string; label: 'boats' | 'experiences' | 'why'; match: (path: string) => boolean }[] = [
  { href: '/tekne-kiralama', label: 'boats', match: isBoatPath },
  { href: '/deneyimler', label: 'experiences', match: isExperiencePath },
  { href: '/neden-ahoy', label: 'why', match: p => p.startsWith('/neden-ahoy') },
]

type MenuIcon = LucideIcon | ((props: LineIconProps) => JSX.Element)

/** Telefonda header'daki bağlantılar gizli: Tekneler ve Deneyimler menüde (sahibin isteği, 12-21). */
const PHONE_NAV_LINKS: { href: string; label: 'boats' | 'experiences'; icon: MenuIcon; match: (path: string) => boolean }[] = [
  { href: '/tekne-kiralama', label: 'boats', icon: BoatIcon, match: isBoatPath },
  { href: '/deneyimler', label: 'experiences', icon: ExperienceIcon, match: isExperiencePath },
]

/**
 * Hamburger menü (ikonlu, sağda ok); hesapla ilgili her şey profil menüsünde. Neden Ahoy Boat, Forum, Deniz Rehberi, Rota Haritası, Kaptanlar ve
 * Kaptan Paneli menüde yok (sahibin isteği, 12-20); Tekneler ve Deneyimler yalnız telefonda var (12-21).
 */
const USER_MENU_LINKS = [
  { href: '/davet', label: 'invite', icon: Handshake },
  { href: '/cashback', label: 'cashback', icon: BadgePercent },
  { href: '/hediye-karti', label: 'giftCard', icon: Gift },
  { href: '/hakkimizda', label: 'about', icon: Info },
] as const
/** Profil menüsü (yalnız giriş yapmışken): hamburgerin yanındaki yuvarlak düğme (sahibin isteği, 12-23). */
const PROFILE_LINKS = [
  { href: '/mesajlarim', label: 'messages', icon: MessageSquare },
  { href: '/rezervasyonlarim', label: 'bookings', icon: Luggage },
  { href: '/favorilerim', label: 'wishlist', icon: Heart },
  { href: '/hesabim', label: 'settings', icon: Settings },
] as const

/** Menü satırının içi: solda ikon, yazı, istenirse sağda ok. */
function MenuRow({ icon: Icon, label, chevron = false }: { icon: MenuIcon; label: string; chevron?: boolean }) {
  return (
    <>
      <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
      <span className="nav-ud-label">{label}</span>
      {chevron && <ChevronRight className="nav-ud-chev" size={20} strokeWidth={1.8} aria-hidden="true" />}
    </>
  )
}

/** Header yüksekliği (ahoy.css --sh-nav-h ile aynı); sayfadaki büyük arama bunun altına kayınca kompakt arama görünür. */
const NAV_HEIGHT = 84
/** Telefon düzeni (ahoy.css ile aynı kırılım): menü tam genişlikte bir panel olur. */
const MOBILE = '(max-width: 860px)'

type Field = 'location' | 'date' | null

interface NavProps {
  logoUrl?: string | null
  locationSuggestions?: LocationSuggestion[]
}

export default function Nav({ logoUrl = null, locationSuggestions = DEFAULT_SUGGESTIONS }: NavProps) {
  const t = useTranslations('nav')
  const common = useTranslations('common')
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()
  // Kapsül başlık (.sh-nav--home) artık her sayfada: sahibin isteği (2026-12-21, "ana sayfadaki header'ı
  // diğer tüm sayfalarda da kullanalım"). Sınıf adı eski kaldı; yalnız ana sayfaya özel bir şey yok.
  const [openMenu, setOpenMenu] = useState<'profile' | 'more' | null>(null)
  const closeMenu = () => setOpenMenu(null)
  const [user, setUser] = useState<User | null>(null)
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup' | null>(null)
  const closeAuth = useCallback(() => setAuthModalMode(null), [])

  // üstteyken bağlantılar, kaydırınca kompakt arama
  const [compact, setCompact] = useState(false)
  // genişletilmiş arama
  const [searchOpen, setSearchOpen] = useState(false)
  /** Telefonda aynı arama tam ekran açılır (PhoneSearch). */
  const [phoneSearch, setPhoneSearch] = useState(false)
  const closePhoneSearch = useCallback(() => setPhoneSearch(false), [])
  const [mode, setMode] = useState<SearchMode>('rental')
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
    setPhoneSearch(false)
    setOpenMenu(null)
  }, [pathname, closeSearch])

  // Telefonda menü açıkken sayfa kaymasın (panel ekranı kaplar)
  useEffect(() => {
    if (!openMenu || !window.matchMedia(MOBILE).matches) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [openMenu])

  // Dışarı tıklama ve Escape
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!userMenuRef.current?.contains(e.target as Node)) setOpenMenu(null)
      if (!navRef.current?.contains(e.target as Node)) closeSearch()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      closeSearch()
      setOpenMenu(null)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [closeSearch])

  /** Deneyimde tek gün seçilir: tekne için seçilmiş aralığın ilk günü kalır. */
  const changeMode = (m: SearchMode) => {
    setMode(m)
    if (m === 'experience') setRange(r => ({ start: r.start, end: r.start }))
  }

  const openSearch = (f: Field = 'location') => {
    if (window.matchMedia(MOBILE).matches) {
      changeMode(isExperiencePath(pathname) ? 'experience' : 'rental')
      setOpenMenu(null)
      setPhoneSearch(true)
      return
    }
    setSearchOpen(true)
    setField(f)
    if (f === 'location') requestAnimationFrame(() => locationInputRef.current?.focus())
  }

  /** "Konumun" seçildi: yer adı yerine misafirin konumuna göre aranır. */
  const nearLabel = t('near.value')
  const isNear = location === nearLabel

  const submit = (dates: DateRangeValue = range) => {
    const q = location.trim()
    const qs = new URLSearchParams()
    if (isNear) qs.set(NEAR_PARAM, '1')
    else if (q) qs.set('city', q)
    if (mode === 'rental') {
      if (dates.start) qs.set('start', toISODate(dates.start))
      if (dates.end) qs.set('end', toISODate(dates.end))
    } else if (dates.start) qs.set('tarih', toISODate(dates.start))
    setRange(dates)
    closeSearch()
    setPhoneSearch(false)
    const path = mode === 'rental' ? '/tekne-kiralama' : '/deneyimler'
    router.push(qs.size ? `${path}?${qs}` : path)
  }

  const suggestions = locationSuggestions.filter(
    s => !location || isNear || foldText(s.label, locale).includes(foldText(location, locale)),
  )
  const oneDay = !!range.start && range.end?.getTime() === range.start.getTime()
  /** Kısa tarih: "25 Ara" ya da "25 Ara – 27 Ara". */
  const shortDates = range.start ? `${fmtShort(range.start, locale)}${range.end && !oneDay ? ` – ${fmtShort(range.end, locale)}` : ''}` : null
  const dateText = oneDay ? shortDates : range.start ? `${fmtShort(range.start, locale)} — ${range.end ? fmtShort(range.end, locale) : '?'}` : null

  return (
    <>
      {searchOpen && <div className="nav-search-overlay" onClick={closeSearch} aria-hidden="true" />}
      <nav
        ref={navRef}
        className={`sh-nav sh-nav--home${compact ? ' sh-nav--compact' : ''}${searchOpen ? ' sh-nav--open' : ''}`}
        role="navigation"
        aria-label={t('label')}
      >
        <div className="sh-container sh-nav-inner">
          {/* Logo */}
          <div className="sh-nav-left">
            <Link
              href="/"
              className="sh-nav-logo"
              aria-label={common('homeLabel')}
              onClick={e => {
                // Ana sayfadayken logo sayfanın başına götürür (aynı adrese gitmek hiçbir şey yapmıyordu).
                if (pathname !== '/') return
                e.preventDefault()
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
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
              <div className="sh-nav-modes" role="tablist" aria-label={t('searchType')}>
                {(
                  [
                    ['rental', t('boatRental')],
                    ['experience', t('experiences')],
                  ] as const
                ).map(([key, label]) => (
                  <button key={key} type="button" role="tab" aria-selected={mode === key} className={mode === key ? 'is-active' : undefined} onClick={() => changeMode(key)}>
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="sh-nav-links" aria-hidden={compact}>
                  {NAV_LINKS.map(l => (
                    <Link key={l.label} href={l.href} className={l.match(pathname) ? 'is-active' : undefined} tabIndex={compact ? -1 : undefined}>
                      {t(l.label)}
                    </Link>
                  ))}
                </div>
                <button
                  type="button"
                  className="sh-search-pill"
                  onClick={() => openSearch('location')}
                  aria-label={t('openSearch')}
                  aria-hidden={!compact}
                  tabIndex={compact ? undefined : -1}
                >
                  <span className="sh-sp-field">
                    <MapPin size={18} fill="currentColor" stroke="#fff" strokeWidth={1.5} aria-hidden="true" />
                    <span>{location || t('whereShort')}</span>
                  </span>
                  <span className="sh-sp-div" aria-hidden="true" />
                  <span className="sh-sp-field">
                    <CalendarDays size={18} aria-hidden="true" />
                    <span>{shortDates ?? t('whenShort')}</span>
                  </span>
                  <span className="sh-sp-btn" aria-hidden="true">
                    <Search size={20} strokeWidth={2} />
                  </span>
                </button>
              </>
            )}
          </div>

          {/* Sağ: Tekneni kaydet (kaptan paneline gider; telefonda gizli, 12-24) + profil + menü */}
          <div className="sh-nav-right">
            <a href={CAPTAIN_APP_URL} className="sh-btn sh-captain-btn">
              {t('listYourBoat')}
            </a>

            <div className="nav-user-wrap" ref={userMenuRef}>
              {openMenu && <div className="nav-menu-overlay" onClick={closeMenu} aria-hidden="true" />}
              <button
                type="button"
                className={`sh-nav-round${user ? ' sh-nav-round--user' : ''}${openMenu === 'profile' ? ' open' : ''}`}
                onClick={() => setOpenMenu(m => (m === 'profile' ? null : 'profile'))}
                aria-haspopup="true"
                aria-expanded={openMenu === 'profile'}
                aria-label={user ? t('profileMenu') : t('signInOrUp')}
              >
                {user ? initials(user, locale) : <CircleUserRound size={22} strokeWidth={1.8} aria-hidden="true" />}
              </button>
              <button
                type="button"
                className={`sh-nav-round${openMenu === 'more' ? ' open' : ''}`}
                onClick={() => setOpenMenu(m => (m === 'more' ? null : 'more'))}
                aria-haspopup="true"
                aria-expanded={openMenu === 'more'}
                aria-label={t('menu')}
              >
                <Menu size={20} strokeWidth={2} aria-hidden="true" />
              </button>

              {openMenu === 'profile' && (
                <div className="nav-user-dropdown" role="menu" aria-label={t('profile')}>
                  {user ? (
                    <>
                      <div className="nav-ud-me" role="none">
                        <span className="nav-ud-me-ava" aria-hidden="true">
                          {initials(user, locale)}
                        </span>
                        <span>
                          <b>{displayName(user, t('guest'))}</b>
                          {user.email && <small>{user.email}</small>}
                        </span>
                      </div>
                      <div className="nav-ud-divider" aria-hidden="true" />
                      <div className="nav-ud-section">
                        {PROFILE_LINKS.map(({ href, label, icon }) => (
                          <Link key={href} href={href} className={`nav-ud-item${pathname === href ? ' is-current' : ''}`} role="menuitem" onClick={closeMenu}>
                            <MenuRow icon={icon} label={t(label)} chevron />
                          </Link>
                        ))}
                      </div>
                      <div className="nav-ud-divider" aria-hidden="true" />
                      <div className="nav-ud-section">
                        <button
                          type="button"
                          className="nav-ud-item nav-ud-item--button"
                          role="menuitem"
                          onClick={() => {
                            closeMenu()
                            void supabase.auth.signOut()
                          }}
                        >
                          <MenuRow icon={LogOut} label={t('signOut')} />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="nav-ud-section">
                      {(
                        [
                          ['signin', t('signIn'), LogIn],
                          ['signup', t('signUp'), UserPlus],
                        ] as const
                      ).map(([mode, label, icon]) => (
                        <button
                          key={mode}
                          type="button"
                          className="nav-ud-item nav-ud-item--button"
                          role="menuitem"
                          onClick={() => {
                            closeMenu()
                            setAuthModalMode(mode)
                          }}
                        >
                          <MenuRow icon={icon} label={label} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {openMenu === 'more' && (
                <div className="nav-user-dropdown" role="menu" aria-label={t('menu')}>
                  {/* nav-ud-phone yalnız telefonda görünür (ahoy.css): orada başlıktaki bağlantılar gizli. */}
                  <div className="nav-ud-section nav-ud-phone">
                    {PHONE_NAV_LINKS.map(({ href, label, icon, match }) => (
                      <Link key={href} href={href} className={`nav-ud-item${match(pathname) ? ' is-current' : ''}`} role="menuitem" onClick={closeMenu}>
                        <MenuRow icon={icon} label={t(label)} chevron />
                      </Link>
                    ))}
                  </div>
                  <div className="nav-ud-divider nav-ud-phone" aria-hidden="true" />
                  <div className="nav-ud-section">
                    {USER_MENU_LINKS.map(({ href, label, icon }) => (
                      <Link key={href} href={href} className={`nav-ud-item${pathname === href ? ' is-current' : ''}`} role="menuitem" onClick={closeMenu}>
                        <MenuRow icon={icon} label={t(label)} chevron />
                      </Link>
                    ))}
                  </div>
                  <div className="nav-ud-divider" aria-hidden="true" />
                  <div className="nav-ud-section">
                    <Link href="/iletisim" className="nav-ud-item" role="menuitem" onClick={closeMenu}>
                      <MenuRow icon={LifeBuoy} label={t('help')} />
                    </Link>
                  </div>
                  <div className="nav-ud-divider" aria-hidden="true" />
                  <MenuLanguage />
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
                  <span className="sh-nsf-label">{t('where')}</span>
                  <input
                    ref={locationInputRef}
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    onFocus={e => {
                      setField('location')
                      if (isNear) e.currentTarget.select()
                    }}
                    placeholder={mode === 'rental' ? t('placeholderRental') : t('placeholderExperience')}
                    aria-label={t('where')}
                  />
                </label>
                <button type="button" className={`sh-nsf${field === 'date' ? ' is-active' : ''}`} onClick={() => setField(f => (f === 'date' ? null : 'date'))}>
                  <span className="sh-nsf-label">{t('when')}</span>
                  <span className={`sh-nsf-value${dateText ? '' : ' is-empty'}`}>{dateText ?? t('addDate')}</span>
                </button>
                <button type="submit" className="sh-nsb-go" aria-label={mode === 'rental' ? t('searchBoats') : t('searchExperiences')}>
                  <Search size={20} strokeWidth={2.4} aria-hidden="true" />
                  <span>{t('search')}</span>
                </button>

                {field === 'location' && (!location || suggestions.length > 0) && (
                  <div className="sh-pop sh-pop-list sh-nsb-pop sh-nsb-pop--loc">
                    {(!location || isNear) && (
                      <NearMeRow
                        mode={mode}
                        onLocated={() => {
                          setLocation(nearLabel)
                          setField('date')
                        }}
                      />
                    )}
                    <p className="sh-nsb-pop-title">{t('suggested')}</p>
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
                      single={mode === 'experience'}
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

      {phoneSearch && (
        <PhoneSearch
          mode={mode}
          onMode={changeMode}
          location={location}
          onLocation={setLocation}
          range={range}
          onRange={setRange}
          dateText={shortDates}
          suggestions={suggestions}
          onClose={closePhoneSearch}
          onSubmit={submit}
        />
      )}

      {authModalMode ? <AuthModal initialMode={authModalMode} onClose={closeAuth} /> : null}
    </>
  )
}
