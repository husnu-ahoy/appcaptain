'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { ChevronRight } from 'lucide-react'
import AuthModal from '@/components/auth/AuthModal'
import { CalendarDays, FileText, SecurePayment, Smile, Yacht, ShieldCheck, type AhoyIcon } from '@/components/icons/ahoyIcons'
import { helpBySlug, helpHref, helpTopics, type HelpAudience } from '@/lib/help'
import { CAPTAIN_APP_URL } from '@/lib/siteLinks'
import { supabase } from '@/lib/supabase'

/* Fotoğraflar (public/help): Unsplash. misafir-ilk 4gMS5yfMvbU, misafir-odeme Nw-zEo99004, misafir-guvenlik I-5KSooH0lg,
   kaptan-ilan vGDgaB1SJlg, kaptan-talep hPWXtJsBzF8, kaptan-takvim 7xRYtIvtTvw */
const TABS: {
  id: HelpAudience
  label: string
  guides: { slug: string; img: string; label: string }[]
  common: string[]
}[] = [
  {
    id: 'misafir',
    label: 'Misafir',
    guides: [
      { slug: 'tekne-kiralama-nasil-isler', img: '/help/misafir-ilk.webp', label: 'İlk kez tekne kiralıyorum' },
      { slug: 'odeme-ne-zaman-alinir', img: '/help/misafir-odeme.webp', label: 'Ödeme nasıl işler?' },
      { slug: 'guvenlik', img: '/help/misafir-guvenlik.webp', label: 'Güvenle denize çıkmak' },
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
    label: 'Kaptan ve tekne sahibi',
    guides: [
      { slug: 'ilan-nasil-verilir', img: '/help/kaptan-ilan.webp', label: 'İlk ilanımı veriyorum' },
      { slug: 'talepleri-yanitlama', img: '/help/kaptan-talep.webp', label: 'Talepleri yönetmek' },
      { slug: 'takvim-ve-fiyat', img: '/help/kaptan-takvim.webp', label: 'Takvim ve fiyatlar' },
    ],
    common: ['ilanim-ne-zaman-yayinlanir', 'indirim-tanimlama', 'iptal-politikasi-secimi'],
  },
]

const TOPIC_ICONS: Record<string, AhoyIcon> = {
  Rezervasyon: CalendarDays,
  Rezervasyonlar: CalendarDays,
  'Ödeme ve fiyat': SecurePayment,
  'Koşullar ve ödeme': SecurePayment,
  'İptal ve güvenlik': ShieldCheck,
  Hesabım: Smile,
  İlan: Yacht,
}

/** Misafir / Kaptan sekmeleri: hesap kutusu, rehber kartları, sık sorulanlar ve bütün konular. */
export default function HelpTabs() {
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
      <div className="sh-hp-tabs" role="tablist" aria-label="Kim için yardım?" onKeyDown={onKey}>
        {TABS.map(t => (
          <button
            key={t.id}
            ref={el => {
              refs.current[t.id] = el
            }}
            type="button"
            role="tab"
            id={`hp-tab-${t.id}`}
            aria-controls={`hp-panel-${t.id}`}
            aria-selected={tab === t.id}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {TABS.map(t => (
        <div key={t.id} role="tabpanel" id={`hp-panel-${t.id}`} aria-labelledby={`hp-tab-${t.id}`} hidden={tab !== t.id}>
          <div className="sh-hp-account">
            {t.id === 'kaptan' ? (
              <>
                <div>
                  <h2>İlanın ve taleplerin panelde</h2>
                  <p>Takvimini, fiyatlarını ve misafir mesajlarını Kaptan Paneli’nden yönet.</p>
                </div>
                <a href={CAPTAIN_APP_URL} className="sh-btn sh-btn--navy">Kaptan Paneli’ne git</a>
              </>
            ) : user ? (
              <>
                <div>
                  <h2>Bir rezervasyonla mı ilgili?</h2>
                  <p>Taleplerinin durumunu gör ya da doğrudan kaptanına yaz.</p>
                </div>
                <Link href="/rezervasyonlarim" className="sh-btn sh-btn--navy">Rezervasyonlarım</Link>
              </>
            ) : (
              <>
                <div>
                  <h2>Rezervasyonun mu var?</h2>
                  <p>Giriş yap; taleplerini gör ve kaptanına yaz.</p>
                </div>
                <button type="button" className="sh-btn sh-btn--navy" onClick={() => setAuth(true)}>Giriş yap ya da üye ol</button>
              </>
            )}
          </div>

          <h2 className="sh-hp-h">Buradan başla</h2>
          <ul className="sh-hp-guides">
            {t.guides.map(g => (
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

          <h2 className="sh-hp-h">Sık sorulanlar</h2>
          <ul className="sh-hp-common">
            {t.common.map(slug => {
              const a = helpBySlug(slug)!
              return (
                <li key={slug}>
                  <Link href={helpHref(slug)}>{a.title}</Link>
                  <p>{a.summary}</p>
                </li>
              )
            })}
          </ul>

          <h2 className="sh-hp-h">Tüm konular</h2>
          <div className="sh-hp-topics">
            {helpTopics(t.id).map(({ topic, articles }) => {
              const Icon = TOPIC_ICONS[topic] ?? FileText
              return (
                <section key={topic} aria-label={topic}>
                  <h3>
                    <Icon size={28} tone="blob" /> {topic}
                  </h3>
                  <ul>
                    {articles.map(a => (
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
      {auth && <AuthModal reason="Rezervasyonlarını görmek ve kaptanına yazmak için giriş yap." onClose={closeAuth} />}
    </div>
  )
}
