'use client'

import { useState } from 'react'
import { Check, Link2 } from 'lucide-react'

/** "İlan bağlantısını kopyala": pano izni yoksa düğme olduğu gibi kalır. */
export default function CopyJobLink() {
  const [done, setDone] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + window.location.pathname)
      setDone(true)
      setTimeout(() => setDone(false), 2000)
    } catch {
      setDone(false)
    }
  }
  return (
    <button type="button" className="sh-kr-copy" onClick={copy}>
      {done ? <Check size={17} aria-hidden="true" /> : <Link2 size={17} aria-hidden="true" />}
      <span aria-live="polite">{done ? 'Bağlantı kopyalandı' : 'İlan bağlantısını kopyala'}</span>
    </button>
  )
}
