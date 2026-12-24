import { notFound } from 'next/navigation'

/** Hiçbir sayfaya uymayan adres: aktif dilin 404 sayfası. */
export default function UnknownPage() {
  notFound()
}
