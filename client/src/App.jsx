import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import DashboardLayout from './layouts/DashboardLayout';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import ServiceAdvisor from './pages/ServiceAdvisor';
import DeploymentAdvisor from './pages/DeploymentAdvisor';
import HowWeDecide from './pages/HowWeDecide';
import CostCalculator from './pages/CostCalculator';
import Simulator from './pages/Simulator';
import Reports from './pages/Reports';
import ScenarioDetail from './pages/ScenarioDetail';
import Compare from './pages/Compare';
import Concepts from './pages/Concepts';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';
import { useAuth } from './context/AuthContext';

function RequireAuth({ children }) {
  const { isAuthenticated, verifying } = useAuth();
  const location = useLocation();

  if (verifying) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050914] text-slate-300">
        <span className="inline-flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
          Restoring session…
        </span>
      </div>
    );
  }

  if (!isAuthenticated) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" state={{ from }} replace />;
  }

  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<DashboardLayout />}>
        <Route path="/" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/advisor" element={<RequireAuth><ServiceAdvisor /></RequireAuth>} />
        <Route path="/deployment" element={<RequireAuth><DeploymentAdvisor /></RequireAuth>} />
        <Route path="/how-we-decide" element={<RequireAuth><HowWeDecide /></RequireAuth>} />
        <Route path="/calculator" element={<RequireAuth><CostCalculator /></RequireAuth>} />
        <Route path="/simulator" element={<RequireAuth><Simulator /></RequireAuth>} />
        <Route path="/reports" element={<RequireAuth><Reports /></RequireAuth>} />
        <Route path="/compare" element={<RequireAuth><Compare /></RequireAuth>} />
        {/* Shareable scenario links remain directly viewable for evaluators */}
        <Route path="/scenario/:id" element={<ScenarioDetail />} />
        <Route path="/concepts" element={<RequireAuth><Concepts /></RequireAuth>} />
        <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
        <Route path="*" element={<RequireAuth><NotFound /></RequireAuth>} />
      </Route>
    </Routes>
  );
}
