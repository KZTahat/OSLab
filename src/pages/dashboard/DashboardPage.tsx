import { Cpu } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import './dashboard.css'

export function DashboardPage() {

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Explore operating system concepts, one module at a time."
      />
      <section className="feature-card" aria-labelledby="memory-management-title">
        <div className="feature-icon">
          <Cpu aria-hidden="true" strokeWidth={1.75} />
        </div>
        <div className="feature-content">
          <span className="badge">In development</span>
          <h2 id="memory-management-title">Memory Management Simulator</h2>
          <p>
            Explore how operating systems manage memory. Future interactive
            simulations will make page replacement and memory frames easier to
            understand, step by step.
          </p>
          <Link className="button button-primary" to="/memory-management">
            Open memory management
          </Link>
        </div>
      </section>
    </>
  )
}
