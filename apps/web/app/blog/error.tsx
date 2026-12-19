'use client'

import Link from 'next/link'

/** A post could not be read (the API did not answer and nothing was cached): a calm message instead of a crash. */
export default function BlogError() {
  return (
    <div className="sh-mag">
      <div className="sh-container sh-mag-error">
        <h1 className="sh-mag-h1">Bu sayfa şu an açılamadı</h1>
        <p className="sh-mag-desc">Yazıya şu an ulaşamıyoruz. Birkaç dakika sonra yeniden dene.</p>
        <p className="sh-mag-error-links">
          <button type="button" onClick={() => window.location.reload()}>
            Yeniden dene
          </button>
          <Link href="/blog">Deniz Rehberi ana sayfası</Link>
        </p>
      </div>
    </div>
  )
}
