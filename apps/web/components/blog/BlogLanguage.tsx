import type { ReactNode } from 'react'
import { BLOG_TEXT } from '@/lib/blogText'
import type { CmsLanguage } from '@ahoy/shared'

/** The blog page's frame. The site itself is Turkish, so another language is marked for screen readers and browsers. */
export default function BlogLanguage({ language, className, children }: { language: CmsLanguage; className: string; children: ReactNode }) {
  return (
    <div className={className} lang={language === 'tr' ? undefined : BLOG_TEXT[language].htmlLang}>
      {children}
    </div>
  )
}
