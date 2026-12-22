import BlogHome, { blogHomeMetadata } from '@/components/blog/pages/BlogHome'

export const revalidate = 300

export const generateMetadata = () => blogHomeMetadata('tr')

export default function BlogHomePage() {
  return <BlogHome language="tr" />
}
