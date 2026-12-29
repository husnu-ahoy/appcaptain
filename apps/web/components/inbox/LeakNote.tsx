'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { ShieldAlert } from 'lucide-react'
import { blockedLeak, type LeakBlockCode } from '@ahoy/shared'

const CODES: readonly string[] = ['CONTACT_BLOCKED', 'PAYMENT_BLOCKED']

/** Sunucunun durdurduğu mesajın kodu (telefon, hesap, IBAN, platform dışı ödeme); başka hatada null. */
export function leakCodeOf(e: unknown): LeakBlockCode | null {
  const code = (e as { code?: unknown } | null)?.code
  return typeof code === 'string' && CODES.includes(code) ? (code as LeakBlockCode) : null
}

/**
 * Yazı, gönderilince sunucunun durduracağı bir şey içeriyor mu? Sunucuyla aynı kural çalışır
 * (@ahoy/shared), yazmayı yavaşlatmamak için kısa bir aradan sonra bakılır.
 * `contactShared`: rezervasyon onaylandıysa iletişim ve ödeme bilgisi serbesttir, yalnız AhoyBoat dışına çıkma önerisi durur.
 */
export function useLeakWarning(text: string, contactShared = false): LeakBlockCode | null {
  const [code, setCode] = useState<LeakBlockCode | null>(null)
  useEffect(() => {
    if (text.trim().length < 3) return setCode(null)
    const timer = setTimeout(() => setCode(blockedLeak(text, { contactShared })?.code ?? null), 250)
    return () => clearTimeout(timer)
  }, [text, contactShared])
  return code
}

/** Mesaj kutusunun altındaki uyarı: yazarken görünür, gönderilen mesaj iletilmez. */
export default function LeakNote({ code, className = '' }: { code: LeakBlockCode | null; className?: string }) {
  const t = useTranslations('leak')
  if (!code) return null
  return (
    <p className={`sh-leak-note ${className}`.trim()} role="status">
      <ShieldAlert size={18} strokeWidth={1.8} aria-hidden="true" />
      <span>{t(code)}</span>
    </p>
  )
}
