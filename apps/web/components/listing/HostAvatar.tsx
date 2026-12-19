import Image from 'next/image'

/**
 * next/image only accepts this project's Supabase Storage (next.config.mjs
 * `images.remotePatterns`, audit A-21). Any other avatar URL — an old record, a
 * tampered profile — would make <Image> throw during render, so such URLs fall
 * back to the initial instead. Same derivation as the config, at build time.
 */
const FALLBACK_SUPABASE_HOST = 'jihihjaamotedaizksdy.supabase.co'
const SUPABASE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname || FALLBACK_SUPABASE_HOST
  } catch {
    return FALLBACK_SUPABASE_HOST
  }
})()

export function isAllowedAvatarUrl(src: string | null | undefined): src is string {
  if (!src) return false
  try {
    const url = new URL(src)
    return url.protocol === 'https:' && url.hostname === SUPABASE_HOST && url.pathname.startsWith('/storage/v1/object/public/')
  } catch {
    return false
  }
}

/** Kaptan fotoğrafı; yoksa adın baş harfiyle renkli daire. */
export default function HostAvatar({ name, src, size = 56 }: { name: string; src: string | null; size?: number }) {
  return (
    <span className="sh-host-ava" style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }} aria-hidden="true">
      {isAllowedAvatarUrl(src) ? <Image src={src} alt="" fill sizes={`${size}px`} /> : name.charAt(0).toLocaleUpperCase('tr')}
    </span>
  )
}
