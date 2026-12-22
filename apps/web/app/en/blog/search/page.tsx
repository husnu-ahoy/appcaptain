import BlogSearch, { blogSearchMetadata, type BlogSearchProps } from '@/components/blog/pages/BlogSearch'

export const generateMetadata = (props: BlogSearchProps) => blogSearchMetadata('en', props)

export default function BlogSearchPage(props: BlogSearchProps) {
  return <BlogSearch language="en" {...props} />
}
