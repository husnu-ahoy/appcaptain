import BlogArticle, { blogArticleMetadata, type BlogArticleProps } from '@/components/blog/pages/BlogArticle'
import type { Locale } from '@/i18n/config'

type Props = BlogArticleProps & { params: Promise<{ locale: Locale }> }

export async function generateMetadata(props: Props) {
  return blogArticleMetadata((await props.params).locale, props)
}

export default async function BlogArticlePage(props: Props) {
  return <BlogArticle language={(await props.params).locale} {...props} />
}
