import { Cpu, House, Layers } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'

export function Sidebar() {

  return (
    <aside className="sidebar">
      <Link className="brand" to="/" aria-label="OS Lab dashboard">
        <Layers aria-hidden="true" strokeWidth={2} />
        <span>OS Lab</span>
      </Link>
      <nav className="sidebar-nav" aria-label="Main navigation">
        <NavLink className="nav-link" to="/" end>
          <House aria-hidden="true" />
          <span>Dashboard</span>
        </NavLink>
        <NavLink className="nav-link" to="/memory-management">
          <Cpu aria-hidden="true" />
          <span>Memory Management</span>
        </NavLink>
      </nav>
    </aside>
  )
}
