import { ArrowRight, Cpu, HardDrive, ListOrdered } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { algorithmRegistry } from '../../features/memory-management/core/algorithms/algorithmRegistry'
import { ComingSoonCard } from './components/ComingSoonCard'
import './dashboard.css'

export function DashboardPage() {

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Explore interactive simulations and learn how operating systems work."
      />
      <section className="feature-card" aria-labelledby="memory-management-title">
        <div className="feature-icon">
          <Cpu aria-hidden="true" strokeWidth={1.75} />
        </div>
        <div className="feature-content">
          <h2 id="memory-management-title">Memory Management Simulator</h2>
          <p>
            Visualize page replacement algorithms, explore linked list operations,
            and understand how physical memory changes with every page reference.
          </p>
          <Link className="button button-primary" to="/memory-management">
            Open Simulator
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </section>
      <section className="supported-algorithms" aria-labelledby="algorithms-title">
        <h2 id="algorithms-title">Supported Algorithms</h2>
        <ul className="algorithm-list">
          {algorithmRegistry.map((algorithm) => (
            <li className="algorithm-chip" key={algorithm.id}>
              {algorithm.id === 'optimal' ? 'Optimal' : algorithm.shortName}
            </li>
          ))}
        </ul>
      </section>
      <div className="future-modules">
        <ComingSoonCard
          icon={ListOrdered}
          title="CPU Scheduling"
          description="Explore process scheduling algorithms and visualize CPU execution timelines."
        />
        <ComingSoonCard
          icon={HardDrive}
          title="Disk Scheduling"
          description="Understand disk scheduling strategies and visualize disk head movement."
        />
      </div>
    </>
  )
}
