import { Cpu } from 'lucide-react'
import { PageHeader } from '../../components/common/PageHeader'

export function MemoryManagementPage() {

  return (
    <>
      <PageHeader
        title="Memory Management Simulator"
        description="A space to explore page replacement and how memory frames change over time."
      />
      <section className="panel" aria-labelledby="simulator-title">
        <div className="section-heading">
          <Cpu aria-hidden="true" />
          <h2 id="simulator-title">Simulator workspace</h2>
        </div>
        <p className="section-description">
          Page replacement determines which page leaves memory when a new page
          needs space and all available frames are occupied.
        </p>
        <div className="development-note">
          <span className="badge">In development</span>
          <p>
            The workspace is ready for future implementation. Algorithm selection,
            memory visualizations, and step-by-step execution will be added in
            later phases. Simulations are not available yet.
          </p>
        </div>
      </section>
    </>
  )
}
