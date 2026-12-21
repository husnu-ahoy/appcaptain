import type { Metadata } from 'next'
import InvitePanel from '@/components/invite/InvitePanel'

export const metadata: Metadata = {
  title: 'Arkadaşını davet et | Ahoy Boat',
  description: 'Davet kodunu ve bağlantını arkadaşlarınla paylaş; denize birlikte açılın.',
  robots: { index: false, follow: false },
}

export default function DavetPage() {
  return (
    <div className="sh-home sh-iv">
      <div className="sh-container">
        <InvitePanel />
      </div>
    </div>
  )
}
