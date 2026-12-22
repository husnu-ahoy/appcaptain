'use client'

import Link from 'next/link'

/** The English twin of app/blog/error.tsx. */
export default function BlogError() {
  return (
    <div className="sh-mag" lang="en">
      <div className="sh-container sh-mag-error">
        <h1 className="sh-mag-h1">This page could not be opened</h1>
        <p className="sh-mag-desc">We cannot reach the article right now. Please try again in a few minutes.</p>
        <p className="sh-mag-error-links">
          <button type="button" onClick={() => window.location.reload()}>
            Try again
          </button>
          <Link href="/en/blog">Sea Guide</Link>
        </p>
      </div>
    </div>
  )
}
