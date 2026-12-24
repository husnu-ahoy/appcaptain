import BlogSearch, { blogSearchMetadata, type BlogSearchProps } from '@/components/blog/pages/BlogSearch'
import type { Locale } from '@/i18n/config'

type Props = BlogSearchProps & { params: Promise<{ locale: Locale }> }

export async function generateMetadata(props: Props) {
  return blogSearchMetadata((await props.params).locale, props)
}

export default async function BlogSearchPage(props: Props) {
  return <BlogSearch language={(await props.params).locale} {...props} />
}
