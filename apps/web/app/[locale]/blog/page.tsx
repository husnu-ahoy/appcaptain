import BlogHome, { blogHomeMetadata } from '@/components/blog/pages/BlogHome'
import type { Locale } from '@/i18n/config'

type Props = { params: Promise<{ locale: Locale }> }

export const revalidate = 300

export async function generateMetadata({ params }: Props) {
  return blogHomeMetadata((await params).locale)
}

export default async function BlogHomePage({ params }: Props) {
  return <BlogHome language={(await params).locale} />
}
