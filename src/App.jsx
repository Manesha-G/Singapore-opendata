import { NavLink, Route, Routes } from 'react-router-dom'
import './App.css'
import TrafficCameras from './components/TrafficCameras'
import MalaysianData from './components/MalaysianData'
import Dashboard from './components/Dashboard'

function App() {
  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      <header className="topbar">
        <div className="brand">Open Data Viewer</div>
        <nav className="nav">
          <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : undefined}>Dashboard</NavLink>
          <NavLink to="/singapore" className={({ isActive }) => isActive ? 'active' : undefined}>Singapore</NavLink>
          <NavLink to="/malaysia" className={({ isActive }) => isActive ? 'active' : undefined}>Malaysia</NavLink>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/singapore" element={<TrafficCameras />} />
          <Route path="/malaysia" element={<MalaysianData />} />
        </Routes>
      </main>
      <footer style={{ marginTop: 32, fontSize: 12, color: '#666' }}>
        <div>Singapore data subject to Singapore Open Data Licence v1.0.</div>
        <div>Malaysia data subject to Government Open Data Malaysia 1.0. Attribute: data.gov.my</div>
      </footer>
    </div>
  )
}

export default App
