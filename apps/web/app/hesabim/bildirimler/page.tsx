import type { Metadata } from 'next'
import NotificationPrefs from '@/components/account/NotificationPrefs'

export const metadata: Metadata = { title: 'Bildirimler | AhoyBoat' }

export default function BildirimlerPage() {
  return <NotificationPrefs />
}
