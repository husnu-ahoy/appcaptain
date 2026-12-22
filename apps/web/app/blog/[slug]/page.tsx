import BlogArticle, { blogArticleMetadata, type BlogArticleProps } from '@/components/blog/pages/BlogArticle'

export const generateMetadata = (props: BlogArticleProps) => blogArticleMetadata('tr', props)

export default function BlogArticlePage(props: BlogArticleProps) {
  return <BlogArticle language="tr" {...props} />
}
