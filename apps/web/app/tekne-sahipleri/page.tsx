import type { Metadata } from 'next'
import OwnersClient from './OwnersClient'

export const metadata: Metadata = {
  title: 'Tekne Sahipleri — AhoyBoat',
  description: 'Tekne sahiplerini ve filolarını ülkeye, şehre ve rotaya göre keşfet; profillerini karşılaştır.',
  alternates: { canonical: '/tekne-sahipleri' },
}

export default function OwnersPage() {
  return <OwnersClient />
}
