import type { User } from '@supabase/supabase-js'
import { isPrivateRelayEmail } from '@ahoy/shared'
import type { Locale } from '@/i18n/config'
import type { Messages } from '@/i18n/messages'
import { supabase } from '@/lib/supabase'

/*
 * Müşteri hesabı yardımcıları. Profil bilgileri ayrı bir tabloda değil, Supabase
 * hesabının user_metadata alanında tutulur (favoriler gibi):
 *   first_name, last_name, full_name → API ve rezervasyon formu full_name'i okur
 *   phone                            → rezervasyon formunu doldurur
 *   marketing                        → kampanya izinleri { email, sms, updatedAt }
 * Bu alan oturum anahtarına da girer; kimlik numarası gibi hassas veriler buraya yazılmaz.
 */

/** Destek kanalları: sitenin alt bilgisi ve Hakkımızda sayfasıyla aynı. */
export const SUPPORT = {
  phone: { label: '0850 433 9070', href: 'tel:08504339070' },
  whatsapp: { label: '0850 433 9071', href: 'https://wa.me/908504339071' },
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

export interface Profile {
  firstName: string
  lastName: string
  phone: string
}

export function readProfile(user: User | null): Profile {
  const m = user?.user_metadata ?? {}
  let firstName = text(m.first_name)
  let lastName = text(m.last_name)
  if (!firstName && !lastName) {
    // Yalnızca tam ad varsa (eski kayıtlar, sosyal giriş): son kelime soyad sayılır.
    const parts = (text(m.full_name) || text(m.name)).split(' ').filter(Boolean)
    lastName = parts.length > 1 ? parts.pop()! : ''
    firstName = parts.join(' ')
  }
  return { firstName, lastName, phone: text(m.phone) }
}

export function fullName(user: User | null): string {
  const { firstName, lastName } = readProfile(user)
  return `${firstName} ${lastName}`.trim()
}

/** Apple'ın gizli adresi (…@privaterelay.appleid.com) rastgele harflerdir, ad yerine gösterilmez. */
const emailName = (user: User | null) => (isPrivateRelayEmail(user?.email) ? '' : (user?.email?.split('@')[0] ?? ''))

/** Ad soyad; yoksa e-postanın @ öncesi. */
export function displayName(user: User | null, guest: string): string {
  return fullName(user) || emailName(user) || guest
}

/** Selamlama için ilk ad. */
export function greetingName(user: User | null): string {
  return readProfile(user).firstName.split(' ')[0] || emailName(user)
}

export function initials(user: User | null, locale: Locale): string {
  const { firstName, lastName } = readProfile(user)
  const letters = (firstName.charAt(0) + lastName.charAt(0)).trim() || emailName(user).charAt(0) || 'A'
  return letters.toLocaleUpperCase(locale)
}

/** Üyelik tarihi; okunamıyorsa null. */
export function memberSince(user: User | null): Date | null {
  const d = new Date(user?.created_at ?? '')
  return Number.isNaN(d.getTime()) ? null : d
}

/** Hesabın giriş yöntemleri: "email", "google"… */
export function loginProviders(user: User | null): string[] {
  const list = user?.app_metadata?.providers
  if (Array.isArray(list)) return list.filter((p): p is string => typeof p === 'string')
  const one = user?.app_metadata?.provider
  return typeof one === 'string' ? [one] : []
}

export interface MarketingPrefs {
  email: boolean
  sms: boolean
  updatedAt: string | null
}

export function readMarketing(user: User | null): MarketingPrefs {
  const raw = user?.user_metadata?.marketing as Record<string, unknown> | undefined
  return {
    email: raw?.email === true,
    sms: raw?.sms === true,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : null,
  }
}

/** Hatanın dil dosyasındaki adı (account.errors). */
export type AccountErrorKey = keyof Messages['account']['errors']

export class AccountError extends Error {
  constructor(readonly key: AccountErrorKey) {
    super(key)
  }
}

/** user_metadata'ya yazar (anahtar bazında birleşir; null anahtarı siler). */
export async function saveMetadata(data: Record<string, unknown>): Promise<User> {
  const { data: res, error } = await supabase.auth.updateUser({ data })
  if (error) throw new AccountError(accountErrorKey(error.message))
  return res.user
}

/**
 * Ad değişince API'nin göreceği oturum anahtarını da yeniler: API müşterinin adını
 * anahtarın içinden okur, yenilenmezse eski ad bir saate kadar görünmeye devam eder.
 */
export async function refreshSessionQuietly(): Promise<void> {
  try {
    await supabase.auth.refreshSession()
  } catch {
    /* bir sonraki otomatik yenilemede güncellenir */
  }
}

export function accountErrorKey(message: string): AccountErrorKey {
  const m = message.toLowerCase()
  if (m.includes('should be different')) return 'samePassword'
  if (m.includes('at least')) return 'shortPassword'
  if (m.includes('weak') || m.includes('easy to guess') || m.includes('pwned')) return 'weakPassword'
  if (m.includes('reauthentication') || m.includes('nonce')) return 'reauth'
  if (m.includes('rate limit') || m.includes('too many')) return 'rateLimit'
  if (m.includes('captcha')) return 'captcha'
  if (m.includes('session') && (m.includes('missing') || m.includes('expired'))) return 'session'
  if (m.includes('fetch') || m.includes('network')) return 'network'
  return 'failed'
}
