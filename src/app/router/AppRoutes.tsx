import { Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '../../components/layout/AppLayout'
import { DashboardPage } from '../../pages/dashboard/DashboardPage'
import { MemoryManagementPage } from '../../pages/memory-management/MemoryManagementPage'

export function AppRoutes() {

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="memory-management" element={<MemoryManagementPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
