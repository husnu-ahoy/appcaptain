'use client'

import { useCallback, useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import type { User } from '@supabase/supabase-js'
import { Check, Copy, Share2, UserPlus } from 'lucide-react'
import AuthModal from '@/components/auth/AuthModal'
import { AccountLoading } from '@/components/account/AccountGate'
import { supabase } from '@/lib/supabase'
import { inviteCodeFor, inviteLink, normalizeInviteCode, rememberInvite } from '@/lib/invite'

const ShareModal = dynamic(() => import('@/components/sh/ShareModal'), { ssr: false })

/**
 * /davet: üyenin kendi davet kodu ve bağlantısı; davet bağlantısıyla gelen ziyaretçiye karşılama.
 * Ödül vaat edilmez (davet ödülleri ayrıca konuşulacak).
 */
export default function InvitePanel() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [code, setCode] = useState<string | null>(null)
  const [arrivedWith, setArrivedWith] = useState<string | null>(null)
  const [auth, setAuth] = useState<'signin' | 'signup' | null>(null)
  const [shareOpen, setShareOpen] = useState(false)
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)
  const closeAuth = useCallback(() => setAuth(null), [])
  const closeShare = useCallback(() => setShareOpen(false), [])

  // Davet bağlantısıyla gelindiyse kodu sakla (üye olunca hesaba yazılır).
  useEffect(() => {
    const incoming = normalizeInviteCode(new URLSearchParams(window.location.search).get('kod'))
    if (incoming) {
      rememberInvite(incoming)
      setArrivedWith(incoming)
    }
  }, [])

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) return setCode(null)
    let live = true
    inviteCodeFor(user.id).then(c => live && setCode(c))
    return () => {
      live = false
    }
  }, [user])

  async function copy(what: 'code' | 'link', text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      setTimeout(() => setCopied(c => (c === what ? null : c)), 2000)
    } catch {
      /* pano izni yoksa kullanıcı metni elle seçebilir */
    }
  }

  if (!ready) return <AccountLoading />

  // Davetle gelen ve giriş yapmamış ziyaretçi
  if (!user && arrivedWith) {
    return (
      <section className="sh-iv-card sh-iv-card--welcome" aria-labelledby="iv-title">
        <span className="sh-iv-ico" aria-hidden="true">
          <UserPlus size={26} strokeWidth={1.8} />
        </span>
        <h1 id="iv-title">Bir arkadaşın seni Ahoy Boat’a davet etti</h1>
        <p>
          Türkiye’nin koylarında tekne kiralama ve deniz deneyimleri tek yerde. Üye olunca davetin hesabına kaydedilir; favorilerini, mesajlarını ve
          rezervasyonlarını buradan takip edersin.
        </p>
        <p className="sh-iv-code-chip">
          Davet kodu <b>{arrivedWith}</b>
        </p>
        <div className="sh-iv-actions">
          <button type="button" className="sh-btn--navy sh-iv-btn" onClick={() => setAuth('signup')}>
            Üye ol
          </button>
          <Link href="/tekne-kiralama" className="sh-btn--white sh-iv-btn">
            Tekneleri keşfet
          </Link>
        </div>
        {auth && <AuthModal initialMode={auth} reason="Davetinin hesabına kaydedilmesi için üye ol." onClose={closeAuth} />}
      </section>
    )
  }

  // Giriş yapmamış ziyaretçi
  if (!user) {
    return (
      <section className="sh-iv-card" aria-labelledby="iv-title">
        <span className="sh-iv-ico" aria-hidden="true">
          <UserPlus size={26} strokeWidth={1.8} />
        </span>
        <h1 id="iv-title">Arkadaşını davet et</h1>
        <p>Her üyenin kendine ait bir davet kodu ve bağlantısı var. Kodunu görmek için giriş yap ya da ücretsiz üye ol.</p>
        <div className="sh-iv-actions">
          <button type="button" className="sh-btn--navy sh-iv-btn" onClick={() => setAuth('signin')}>
            Giriş yap
          </button>
          <button type="button" className="sh-btn--white sh-iv-btn" onClick={() => setAuth('signup')}>
            Üye ol
          </button>
        </div>
        {auth && <AuthModal initialMode={auth} reason="Davet kodunu görmek için giriş yap." onClose={closeAuth} />}
      </section>
    )
  }

  const link = code ? inviteLink(code) : ''

  return (
    <section className="sh-iv-card" aria-labelledby="iv-title">
      <span className="sh-iv-ico" aria-hidden="true">
        <UserPlus size={26} strokeWidth={1.8} />
      </span>
      <h1 id="iv-title">Arkadaşını davet et</h1>
      <p>Denize birlikte açılmak istediğin arkadaşlarına kodunu ya da bağlantını gönder. Bağlantınla üye olanların hesabına davetin kaydedilir.</p>

      <div className="sh-iv-code" aria-live="polite">
        <span>Davet kodun</span>
        <b>{code ?? '······'}</b>
        <button type="button" className="sh-btn--white sh-iv-copy" disabled={!code} onClick={() => code && copy('code', code)}>
          {copied === 'code' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          <span>{copied === 'code' ? 'Kopyalandı' : 'Kodu kopyala'}</span>
        </button>
      </div>

      <label className="sh-iv-link">
        <span>Davet bağlantın</span>
        <div>
          <input readOnly value={link} onFocus={e => e.currentTarget.select()} aria-label="Davet bağlantın" />
          <button type="button" className="sh-btn--white sh-iv-copy" disabled={!code} onClick={() => copy('link', link)}>
            {copied === 'link' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            <span>{copied === 'link' ? 'Kopyalandı' : 'Kopyala'}</span>
          </button>
        </div>
      </label>

      <div className="sh-iv-actions">
        <button type="button" className="sh-btn--navy sh-iv-btn" disabled={!code} onClick={() => setShareOpen(true)}>
          <Share2 size={18} aria-hidden="true" />
          <span>Bağlantını paylaş</span>
        </button>
      </div>

      {shareOpen && code ? (
        <ShareModal
          heading="Arkadaşını davet et"
          url={link}
          title="Ahoy Boat"
          subtitle="Türkiye’de tekne kiralama ve deniz deneyimleri"
          image="/og-default.jpg"
          onClose={closeShare}
        />
      ) : null}
    </section>
  )
}
