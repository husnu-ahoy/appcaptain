import type { Metadata } from 'next'
import OwnersClient from '../OwnersClient'

export const metadata: Metadata = {
  title: 'Tekne Sahibi Profilleri — AhoyBoat',
  description: 'Tekne sahiplerinin profillerini, filolarını ve rotalarını ülkeye ve şehre göre incele, karşılaştır.',
  alternates: { canonical: '/tekne-sahipleri/profiller' },
}

export default function OwnersPage() {
  return <OwnersClient />
}
