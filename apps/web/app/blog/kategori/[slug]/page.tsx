import BlogCategory, { blogCategoryMetadata, type BlogCategoryProps } from '@/components/blog/pages/BlogCategory'

export const generateMetadata = (props: BlogCategoryProps) => blogCategoryMetadata('tr', props)

export default function BlogCategoryPage(props: BlogCategoryProps) {
  return <BlogCategory language="tr" {...props} />
}
