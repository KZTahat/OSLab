import { HashRouter } from 'react-router-dom'
import { AppRoutes } from './app/router/AppRoutes'

function App() {

  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  )
}

export default App
