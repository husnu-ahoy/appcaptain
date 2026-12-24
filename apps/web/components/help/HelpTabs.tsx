'use client'

import Image from 'next/image'
import { useTranslations } from 'next-intl'
import type { Translate } from '@/i18n/messages'
import Link from '@/i18n/Link'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { ChevronRight } from 'lucide-react'
import AuthModal from '@/components/auth/AuthModal'
import { CalendarDays, SecurePayment, Smile, Yacht, ShieldCheck, type AhoyIcon } from '@/components/icons/ahoyIcons'
import { helpHref, helpTopics, type HelpArticle, type HelpAudience, type HelpTopic } from '@/lib/help'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'
import { supabase } from '@/lib/supabase'

/* Fotoğraflar (public/help): Unsplash. misafir-ilk 4gMS5yfMvbU, misafir-odeme Nw-zEo99004, misafir-guvenlik I-5KSooH0lg,
   kaptan-ilan vGDgaB1SJlg, kaptan-talep hPWXtJsBzF8, kaptan-takvim 7xRYtIvtTvw */
const tabList = (t: Translate<'help'>): {
  id: HelpAudience
  label: string
  guides: { slug: string; img: string; label: string }[]
  common: string[]
}[] => [
  {
    id: 'misafir',
    label: t('tabs.guest.label'),
    guides: [
      { slug: 'tekne-kiralama-nasil-isler', img: '/help/misafir-ilk.webp', label: t('tabs.guest.guides.iAmRentingBoat.label') },
      { slug: 'odeme-ne-zaman-alinir', img: '/help/misafir-odeme.webp', label: t('tabs.guest.guides.howDoesPaymentWork.label') },
      { slug: 'guvenlik', img: '/help/misafir-guvenlik.webp', label: t('tabs.guest.guides.goingOutSeaSafely.label') },
    ],
    common: [
      'rezervasyonum-ne-zaman-kesinlesir',
      'iptal-politikasi',
      'fiyata-neler-dahil',
      'rezervasyonumu-degistirmek-istiyorum',
      'kaptana-nasil-soru-sorarim',
      'giris-yapamiyorum',
    ],
  },
  {
    id: 'kaptan',
    label: t('tabs.captainBoatOwner.label'),
    guides: [
      { slug: 'ilan-nasil-verilir', img: '/help/kaptan-ilan.webp', label: t('tabs.captainBoatOwner.guides.iAmCreatingMy.label') },
      { slug: 'talepleri-yanitlama', img: '/help/kaptan-talep.webp', label: t('tabs.captainBoatOwner.guides.managingRequests.label') },
      { slug: 'takvim-ve-fiyat', img: '/help/kaptan-takvim.webp', label: t('tabs.captainBoatOwner.guides.calendarPrices.label') },
    ],
    common: ['ilanim-ne-zaman-yayinlanir', 'indirim-tanimlama', 'iptal-politikasi-secimi'],
  },
]

const TOPIC_ICONS: Record<HelpTopic, AhoyIcon> = {
  booking: CalendarDays,
  payment: SecurePayment,
  safety: ShieldCheck,
  account: Smile,
  listing: Yacht,
}

/** Misafir / Kaptan sekmeleri: hesap kutusu, rehber kartları, sık sorulanlar ve bütün konular. Yazısı olmayan sekme (İngilizcede kaptan) görünmez. */
export default function HelpTabs({ articles }: { articles: HelpArticle[] }) {
  const t = useTranslations('help')
  const tabs = tabList(t).filter(x => articles.some(a => a.audience === x.id))
  const [tab, setTab] = useState<HelpAudience>('misafir')
  const [user, setUser] = useState<User | null>(null)
  const [auth, setAuth] = useState(false)
  const closeAuth = useCallback(() => setAuth(false), [])
  const refs = useRef<Partial<Record<HelpAudience, HTMLButtonElement | null>>>({})

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const next = tab === 'misafir' ? 'kaptan' : 'misafir'
    setTab(next)
    refs.current[next]?.focus()
  }

  return (
    <div className="sh-hp-col">
      {tabs.length > 1 && (
        <div className="sh-hp-tabs" role="tablist" aria-label={t('whoHelp')} onKeyDown={onKey}>
          {tabs.map(x => (
            <button
              key={x.id}
              ref={el => {
                refs.current[x.id] = el
              }}
              type="button"
              role="tab"
              id={`hp-tab-${x.id}`}
              aria-controls={`hp-panel-${x.id}`}
              aria-selected={tab === x.id}
              tabIndex={tab === x.id ? 0 : -1}
              onClick={() => setTab(x.id)}
            >
              {x.label}
            </button>
          ))}
        </div>
      )}

      {tabs.map(x => (
        <div key={x.id} role="tabpanel" id={`hp-panel-${x.id}`} aria-labelledby={tabs.length > 1 ? `hp-tab-${x.id}` : undefined} hidden={tab !== x.id}>
          <div className="sh-hp-account">
            {x.id === 'kaptan' ? (
              <>
                <div>
                  <h2>{t('listingRequestsPanel')}</h2>
                  <p>{t('manageCalendarPricesGuest')}</p>
                </div>
                <a href={CAPTAIN_APP_URL} className="sh-btn sh-btn--navy">{t('goCaptainPanel')}</a>
              </>
            ) : user ? (
              <>
                <div>
                  <h2>{t('aboutBooking')}</h2>
                  <p>{t('seeStatusRequestsWrite')}</p>
                </div>
                <Link href="/rezervasyonlarim" className="sh-btn sh-btn--navy">{t('myBookings')}</Link>
              </>
            ) : (
              <>
                <div>
                  <h2>{t('doHaveBooking')}</h2>
                  <p>{t('signSeeRequestsWrite')}</p>
                </div>
                <button type="button" className="sh-btn sh-btn--navy" onClick={() => setAuth(true)}>{t('signSignUp')}</button>
              </>
            )}
          </div>

          <h2 className="sh-hp-h">{t('startHere')}</h2>
          <ul className="sh-hp-guides">
            {x.guides.map(g => (
              <li key={g.slug}>
                <Link href={helpHref(g.slug)}>
                  <span className="sh-hp-photo">
                    <Image src={g.img} alt="" fill sizes="(max-width: 700px) 70vw, 340px" />
                  </span>
                  <b>{g.label}</b>
                </Link>
              </li>
            ))}
          </ul>

          <h2 className="sh-hp-h">{t('frequentlyAsked')}</h2>
          <ul className="sh-hp-common">
            {x.common.map(slug => {
              const a = articles.find(y => y.slug === slug)!
              return (
                <li key={slug}>
                  <Link href={helpHref(slug)}>{a.title}</Link>
                  <p>{a.summary}</p>
                </li>
              )
            })}
          </ul>

          <h2 className="sh-hp-h">{t('allTopics')}</h2>
          <div className="sh-hp-topics">
            {helpTopics(articles, x.id).map(({ topic, key, articles: list }) => {
              const Icon = TOPIC_ICONS[key]
              return (
                <section key={topic} aria-label={topic}>
                  <h3>
                    <Icon size={28} tone="blob" /> {topic}
                  </h3>
                  <ul>
                    {list.map(a => (
                      <li key={a.slug}>
                        <Link href={helpHref(a.slug)}>
                          {a.title} <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        </div>
      ))}
      {auth && <AuthModal reason={t('signSeeBookingsWrite')} onClose={closeAuth} />}
    </div>
  )
}
