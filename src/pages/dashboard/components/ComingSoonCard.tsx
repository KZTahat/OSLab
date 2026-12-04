import { useId } from 'react'
import type { LucideIcon } from 'lucide-react'

interface ComingSoonCardProps {
  icon: LucideIcon
  title: string
  description: string
}

export function ComingSoonCard({ icon: Icon, title, description }: ComingSoonCardProps) {
  const titleId = useId()

  return (
    <section className="coming-soon-card panel" aria-labelledby={titleId}>
      <div className="coming-soon-icon">
        <Icon aria-hidden="true" strokeWidth={1.75} />
      </div>
      <div className="coming-soon-content">
        <div className="coming-soon-heading">
          <h2 id={titleId}>{title}</h2>
          <span className="badge">Coming Soon</span>
        </div>
        <p>{description}</p>
      </div>
    </section>
  )
}
