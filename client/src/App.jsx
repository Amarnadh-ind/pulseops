import { Routes, Route, Link } from 'react-router-dom';
import Dashboard from './pages/Dashboard.jsx';
import ServiceDetail from './pages/ServiceDetail.jsx';

// Routes only — each page owns its own data.
export default function App() {
  return (
    <main className="page">
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/services/:id" element={<ServiceDetail />} />
        <Route
          path="*"
          element={
            <div>
              <h1>Page not found</h1>
              <p>
                <Link to="/">Back to the dashboard</Link>
              </p>
            </div>
          }
        />
      </Routes>
    </main>
  );
}
