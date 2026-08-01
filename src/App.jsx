import { useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PopupProvider } from './context/PopupContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import Layout from './components/Layout';
import WelcomeSplash from './components/WelcomeSplash';
import AssemblePage from './pages/AssemblePage';
import DashboardPage from './pages/DashboardPage';
import ReportsPage from './pages/ReportsPage';
import EditAssemblePage from './pages/EditAssemblePage';
import MasterDataPage from './pages/MasterDataPage';
import LoginPage from './pages/LoginPage';
import OperatorsPage from './pages/OperatorsPage';

import { playWelcomeSpeech } from './utils/sound';

import ServiceDashboardPage from './pages/service/ServiceDashboardPage';
import NewServiceTicketPage from './pages/service/NewServiceTicketPage';
import ServiceTicketsListPage from './pages/service/ServiceTicketsListPage';
import ServiceTicketDetailPage from './pages/service/ServiceTicketDetailPage';
import ServiceSparePartsPage from './pages/service/ServiceSparePartsPage';
import ServiceReportsPage from './pages/service/ServiceReportsPage';

import ModuleSelectionPage from './pages/ModuleSelectionPage';

const ProtectedRoute = ({ children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

const AdminRoute = ({ children }) => {
  const { user } = useAuth();
  if (!user || user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
};

function App() {

  const [showSplash, setShowSplash] = useState(false);

  const handleStartSession = () => {
    playWelcomeSpeech();
    setShowSplash(false);
  };

  if (showSplash) {
    return <WelcomeSplash onStart={handleStartSession} />;
  }

  return (
    <ErrorBoundary>
      <HashRouter>
        <PopupProvider>
          <AuthProvider>
            <Routes>
            <Route path="/login" element={<LoginPage />} />
            {/* Full-screen module selection page - NO sidebar */}
            <Route
              path="/select-module"
              element={
                <ProtectedRoute>
                  <ModuleSelectionPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/select-module" replace />} />
              <Route path="assemble" element={<AssemblePage />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="config" element={<MasterDataPage />} />
              <Route path="edit/:id" element={<EditAssemblePage />} />
              <Route
                path="operators"
                element={
                  <AdminRoute>
                    <OperatorsPage />
                  </AdminRoute>
                }
              />

              {/* PRINTER SERVICE MODULE ROUTES */}
              <Route path="service/dashboard" element={<ServiceDashboardPage />} />
              <Route path="service/new" element={<NewServiceTicketPage />} />
              <Route path="service/tickets" element={<ServiceTicketsListPage />} />
              <Route path="service/tickets/:id" element={<ServiceTicketDetailPage />} />
              <Route path="service/spare-parts" element={<ServiceSparePartsPage />} />
              <Route path="service/reports" element={<ServiceReportsPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </PopupProvider>
    </HashRouter>
    </ErrorBoundary>
  );
}

export default App;
