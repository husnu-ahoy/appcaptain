import BlogHome, { blogHomeMetadata } from '@/components/blog/pages/BlogHome'

/** The English blog: only posts written in English (Sanity) show here. */
export const revalidate = 300

export const generateMetadata = () => blogHomeMetadata('en')

export default function BlogHomePage() {
  return <BlogHome language="en" />
}
