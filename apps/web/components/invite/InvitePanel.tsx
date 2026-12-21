'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import type { User } from '@supabase/supabase-js'
import { Check, Copy, Share2 } from 'lucide-react'
import AuthModal from '@/components/auth/AuthModal'
import { supabase } from '@/lib/supabase'
import { inviteCodeFor, inviteLink, normalizeInviteCode, rememberInvite } from '@/lib/invite'

const ShareModal = dynamic(() => import('@/components/sh/ShareModal'), { ssr: false })

/**
 * /davet gövdesi (hediye kartı sayfasıyla aynı dil: beyaz zemin, ortalanmış sütun, çerçeveli satırlar).
 * Üye: kendi kodu + bağlantısı + paylaş. Ziyaretçi: giriş/üyelik ya da elindeki kodu yazma.
 * Davet bağlantısıyla gelen: karşılama + üye ol. Ödül vaat edilmez.
 */
export default function InvitePanel() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [code, setCode] = useState<string | null>(null)
  const [arrivedWith, setArrivedWith] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [typedError, setTypedError] = useState<string | null>(null)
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

  function applyTyped(e: FormEvent) {
    e.preventDefault()
    const c = normalizeInviteCode(typed)
    if (!c) return setTypedError('Davet kodu 6 karakterden oluşur; harf ve rakamları kontrol et.')
    setTypedError(null)
    rememberInvite(c)
    setArrivedWith(c)
  }

  if (!ready) return <div className="sh-iv-wait" role="status" aria-label="Yükleniyor" />

  // Davetle gelen, giriş yapmamış ziyaretçi
  if (!user && arrivedWith) {
    return (
      <div className="sh-iv-body">
        <p className="sh-gc-q">Bir arkadaşın seni Ahoy Boat’a davet etti</p>
        <div className="sh-iv-row sh-iv-row--static">
          <span className="sh-iv-row-label">Davet kodu</span>
          <b className="sh-iv-code">{arrivedWith}</b>
        </div>
        <p className="sh-gc-hint">Üye olduğunda bu davet hesabına kaydedilir; favorilerini, mesajlarını ve rezervasyonlarını tek yerden takip edersin.</p>
        <div className="sh-gc-actions">
          <button type="button" className="sh-btn--navy sh-gc-btn" onClick={() => setAuth('signup')}>
            Üye ol
          </button>
          <Link href="/tekne-kiralama" className="sh-btn--white sh-gc-btn">
            Tekneleri keşfet
          </Link>
        </div>
        {auth && <AuthModal initialMode={auth} reason="Davetinin hesabına kaydedilmesi için üye ol." onClose={closeAuth} />}
      </div>
    )
  }

  // Giriş yapmamış ziyaretçi
  if (!user) {
    return (
      <div className="sh-iv-body">
        <p className="sh-gc-q">Davet kodunu görmek için giriş yap</p>
        <p className="sh-gc-hint sh-iv-lead">Her üyenin kendine ait bir davet kodu ve bağlantısı var. Giriş yap ya da ücretsiz üye ol; kodun hemen hazır.</p>
        <div className="sh-gc-actions">
          <button type="button" className="sh-btn--navy sh-gc-btn" onClick={() => setAuth('signin')}>
            Giriş yap
          </button>
          <button type="button" className="sh-btn--white sh-gc-btn" onClick={() => setAuth('signup')}>
            Üye ol
          </button>
        </div>

        <div className="sh-gc-or" aria-hidden="true">
          <span>veya</span>
        </div>

        <form className="sh-iv-typed" onSubmit={applyTyped} noValidate>
          <label className="sh-gc-q" htmlFor="iv-typed">
            Bir arkadaşından davet kodu aldıysan buraya yaz
          </label>
          <div className="sh-iv-row">
            <input
              id="iv-typed"
              className="sh-iv-row-input"
              placeholder="ÖRN. K7M2QX"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={6}
              value={typed}
              onChange={e => setTyped(e.target.value.toUpperCase())}
              aria-invalid={typedError ? true : undefined}
            />
            <button type="submit" className="sh-btn--white sh-iv-row-btn">
              Uygula
            </button>
          </div>
          {typedError && (
            <p className="sh-gc-err" role="alert">
              {typedError}
            </p>
          )}
        </form>
        {auth && <AuthModal initialMode={auth} reason="Davet kodunu görmek için giriş yap." onClose={closeAuth} />}
      </div>
    )
  }

  const link = code ? inviteLink(code) : ''

  return (
    <div className="sh-iv-body">
      <p className="sh-gc-q">Davet kodun</p>
      <div className="sh-iv-row" aria-live="polite">
        <b className="sh-iv-code">{code ?? '······'}</b>
        <button type="button" className="sh-btn--white sh-iv-row-btn" disabled={!code} onClick={() => code && copy('code', code)}>
          {copied === 'code' ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          <span>{copied === 'code' ? 'Kopyalandı' : 'Kopyala'}</span>
        </button>
      </div>

      <label className="sh-gc-q" htmlFor="iv-link">
        Davet bağlantın
      </label>
      <div className="sh-iv-row">
        <input id="iv-link" className="sh-iv-row-input" readOnly value={link} onFocus={e => e.currentTarget.select()} />
        <button type="button" className="sh-btn--white sh-iv-row-btn" disabled={!code} onClick={() => copy('link', link)}>
          {copied === 'link' ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          <span>{copied === 'link' ? 'Kopyalandı' : 'Kopyala'}</span>
        </button>
      </div>
      <p className="sh-gc-hint">Bağlantınla üye olan arkadaşlarının hesabına davetin kaydedilir.</p>

      <div className="sh-gc-actions sh-gc-actions--one">
        <button type="button" className="sh-btn--navy sh-gc-btn" disabled={!code} onClick={() => setShareOpen(true)}>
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
    </div>
  )
}
