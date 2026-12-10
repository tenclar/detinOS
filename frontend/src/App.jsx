import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import NewTicket from './pages/NewTicket';
import TechQueue from './pages/TechQueue';
import TicketDetails from './pages/TicketDetails';
import MyTickets from './pages/MyTickets';
import ManagerDashboard from './pages/ManagerDashboard';
import KnowledgeBase from './pages/KnowledgeBase';
import Settings from './pages/Settings';
import Layout from './components/Layout';
import './index.css';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/tickets/new" element={<NewTicket />} />
              <Route path="/tickets/:id" element={<TicketDetails />} />
              <Route path="/tickets" element={<MyTickets />} />
              <Route path="/kb" element={<KnowledgeBase />} />

              <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'GESTOR', 'TECNICO']} />}>
                <Route path="/team" element={<TechQueue />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'GESTOR']} />}>
                <Route path="/manager" element={<ManagerDashboard />} />
                <Route path="/settings" element={<Settings />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
