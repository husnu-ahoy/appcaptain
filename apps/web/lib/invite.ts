import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { SITE_URL } from '@/lib/siteLinks'

/*
 * Davet kodu (2026-12-21). Veritabanı tablosu yok: kod üyenin Supabase kimliğinden türetilir,
 * her seferinde aynı çıkar. Davetle gelen kişi üye olunca kodu Supabase kullanıcı bilgisine
 * (user_metadata.invited_by) yazılır; ödül sistemi kurulunca buradan okunabilir.
 * Şu an davete bağlı bir ödül yok, sayfalarda ödül vaat edilmez.
 */

/** Karışan harfler (0/O, 1/I/L) yok. */
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const CODE = /^[2-9A-HJKMNP-Z]{6}$/
const STORAGE_KEY = 'ahoy:invite'
const KEEP_MS = 30 * 24 * 60 * 60 * 1000
/** Hesabı bundan daha önce açılmış biri "davetle geldi" sayılmaz. */
const NEW_ACCOUNT_MS = 30 * 60 * 1000

/** Üyenin 6 harfli davet kodu (ör. "K7M2QX"), kimliğinden türetilir. */
export async function inviteCodeFor(userId: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`ahoy-invite:${userId}`)))
  let out = ''
  for (let i = 0; i < 6; i++) out += ALPHABET[(digest[i] ?? 0) % ALPHABET.length]
  return out
}

export function inviteLink(code: string): string {
  return `${SITE_URL}/davet?kod=${code}`
}

/** "k7m2qx", " K7M2QX " → "K7M2QX"; geçersizse null. */
export function normalizeInviteCode(raw: string | null | undefined): string | null {
  const code = (raw ?? '').trim().toUpperCase()
  return CODE.test(code) ? code : null
}

/** Davet bağlantısıyla gelen kodu 30 gün saklar (üye olana kadar). */
export function rememberInvite(code: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ code, at: Date.now() }))
  } catch {
    /* gizli sekme */
  }
}

export function pendingInvite(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const { code, at } = JSON.parse(raw) as { code?: string; at?: number }
    if (!at || Date.now() - at > KEEP_MS) {
      localStorage.removeItem(STORAGE_KEY)
      return null
    }
    return normalizeInviteCode(code)
  } catch {
    return null
  }
}

function forgetInvite(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* gizli sekme */
  }
}

/**
 * Oturum açılınca çağrılır: bekleyen bir davet varsa ve hesap yeni açıldıysa (Google ile kayıt
 * dahil) kodu kullanıcı bilgisine bir kez yazar. Kendi kodu, eski hesaplar ve zaten kayıtlı
 * davetler yazılmaz. Hatalar sessizce geçilir; giriş akışını hiç bozmaz.
 */
export async function applyPendingInvite(user: User | null | undefined): Promise<void> {
  if (!user) return
  const code = pendingInvite()
  if (!code) return
  if (user.user_metadata?.invited_by) return forgetInvite()
  const created = Date.parse(user.created_at ?? '')
  if (!Number.isFinite(created) || Date.now() - created > NEW_ACCOUNT_MS) return forgetInvite()
  if ((await inviteCodeFor(user.id)) === code) return forgetInvite()
  try {
    const { error } = await supabase.auth.updateUser({ data: { invited_by: code } })
    if (!error) forgetInvite()
  } catch {
    /* bir sonraki girişte yeniden denenir */
  }
}
