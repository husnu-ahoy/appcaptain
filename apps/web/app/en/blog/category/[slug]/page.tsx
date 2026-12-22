import BlogCategory, { blogCategoryMetadata, type BlogCategoryProps } from '@/components/blog/pages/BlogCategory'

export const generateMetadata = (props: BlogCategoryProps) => blogCategoryMetadata('en', props)

export default function BlogCategoryPage(props: BlogCategoryProps) {
  return <BlogCategory language="en" {...props} />
}
