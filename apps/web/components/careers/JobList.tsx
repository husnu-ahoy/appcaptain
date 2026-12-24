'use client'

import Link from '@/i18n/Link'
import { useState } from 'react'
import { ArrowRight, MapPin } from 'lucide-react'
import { JOBS } from '@/lib/careers'

/** Açık pozisyonlar: ekip düğmeleri + ilan satırları. */
export default function JobList() {
  const [team, setTeam] = useState<string | null>(null)
  const teams = [...new Set(JOBS.map(j => j.team))]
  const jobs = team ? JOBS.filter(j => j.team === team) : JOBS
  return (
    <>
      <div className="sh-kr-teams" role="group" aria-label="Ekibe göre süz">
        {[null, ...teams].map(t => (
          <button key={t ?? 'all'} type="button" aria-pressed={team === t} onClick={() => setTeam(t)}>
            {t ?? 'Tüm ekipler'}
          </button>
        ))}
      </div>
      <ul className="sh-kr-list">
        {jobs.map(j => (
          <li key={j.slug}>
            <Link href={`/kariyer/${j.slug}`} className="sh-kr-job">
              <span className="sh-kr-job-text">
                <b>{j.title}</b>
                <span>
                  {j.team}
                  <i aria-hidden="true" />
                  <MapPin size={16} strokeWidth={2} aria-hidden="true" />
                  {j.location}, {j.workplace.toLocaleLowerCase('tr')}
                </span>
              </span>
              <span className="sh-kr-go" aria-hidden="true">
                <ArrowRight size={20} strokeWidth={2} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
