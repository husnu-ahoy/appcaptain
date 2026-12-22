import BlogArticle, { blogArticleMetadata, type BlogArticleProps } from '@/components/blog/pages/BlogArticle'

export const generateMetadata = (props: BlogArticleProps) => blogArticleMetadata('en', props)

export default function BlogArticlePage(props: BlogArticleProps) {
  return <BlogArticle language="en" {...props} />
}
