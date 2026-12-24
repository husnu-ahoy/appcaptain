import BlogCategory, { blogCategoryMetadata, type BlogCategoryProps } from '@/components/blog/pages/BlogCategory'
import type { Locale } from '@/i18n/config'

type Props = BlogCategoryProps & { params: Promise<{ locale: Locale }> }

export async function generateMetadata(props: Props) {
  return blogCategoryMetadata((await props.params).locale, props)
}

export default async function BlogCategoryPage(props: Props) {
  return <BlogCategory language={(await props.params).locale} {...props} />
}
