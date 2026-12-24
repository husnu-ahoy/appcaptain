'use client'

import { useLocale } from 'next-intl'
import Link from '@/i18n/Link'
import { BLOG_TEXT } from '@/lib/blogText'

/** A post could not be read (the API did not answer and nothing was cached): a calm message instead of a crash. */
export default function BlogError() {
  const t = BLOG_TEXT[useLocale()]
  return (
    <div className="sh-mag">
      <div className="sh-container sh-mag-error">
        <h1 className="sh-mag-h1">{t.errorTitle}</h1>
        <p className="sh-mag-desc">{t.errorText}</p>
        <p className="sh-mag-error-links">
          <button type="button" onClick={() => window.location.reload()}>
            {t.errorRetry}
          </button>
          <Link href="/blog">{t.errorHome}</Link>
        </p>
      </div>
    </div>
  )
}
