import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth, getDashboardPathForRole } from './context/AuthContext';
import AppLayout from './layouts/AppLayout';
import LoginPage from './pages/LoginPage';
import FarmerDashboardPage from './pages/FarmerDashboardPage';
import DashboardPage from './pages/DashboardPage';
import WaterPredictionPage from './pages/WaterPredictionPage';
import ElectricityPredictionPage from './pages/ElectricityPredictionPage';
import FoodProductionPage from './pages/FoodProductionPage';
import AnalyticsPage from './pages/AnalyticsPage';
import CostPredictionPage from './pages/CostPredictionPage';
import ShortageAlertsPage from './pages/ShortageAlertsPage';
import SmartAllocationPage from './pages/SmartAllocationPage';
import SimulationPage from './pages/SimulationPage';
import LiveDataMonitoringPage from './pages/LiveDataMonitoringPage';
import ReportsDatasetsPage from './pages/ReportsDatasetsPage';
import DatasetManagementPage from './pages/DatasetManagementPage';
import NotificationsPage from './pages/NotificationsPage';
import ActivityLogsPage from './pages/ActivityLogsPage';
import CitizenResourcePage from './pages/CitizenResourcePage';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoute({ children, allowedRoles = null }) {
  const { isAuthenticated, loading, permissions } = useAuth();

  if (loading) {
    return (
      <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-secondary)' }}>
        Loading ResourceTwin...
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(permissions.role)) {
    return (
      <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
        <h2 style={{ marginTop: 0 }}>Access Restricted</h2>
        <p style={{ color: 'var(--text-secondary)' }}>
          Your current role ({permissions.role}) does not have permission to view this page.
        </p>
      </div>
    );
  }
  return children;
}

function RoleDashboardRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getDashboardPathForRole(user?.role)} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<RoleDashboardRedirect />} />
              <Route path="dashboard" element={<RoleDashboardRedirect />} />
              <Route path="farmer" element={<FarmerDashboardPage />} />
              <Route path="admin" element={<DashboardPage />} />
              <Route path="analyst" element={<DashboardPage />} />
              <Route path="citizen" element={<DashboardPage />} />

              <Route
                path="water"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                    <WaterPredictionPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="electricity"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                    <ElectricityPredictionPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="food"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                    <FoodProductionPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="analytics"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="model-performance"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="cost-prediction"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                    <CostPredictionPage />
                  </ProtectedRoute>
                }
              />
              <Route path="alerts" element={<ShortageAlertsPage />} />
              <Route path="dependencies" element={<Navigate to="/analytics" replace />} />
              <Route
                path="allocation"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <SmartAllocationPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="simulation"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <SimulationPage />
                  </ProtectedRoute>
                }
              />
              <Route path="live-data" element={<LiveDataMonitoringPage />} />
              <Route
                path="datasets"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                    <DatasetManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="reports"
                element={
                  <ProtectedRoute allowedRoles={['admin', 'analyst']}>
                    <ReportsDatasetsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route
                path="activity-logs"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <ActivityLogsPage />
                  </ProtectedRoute>
                }
              />

              {/* Citizen Public Pages */}
              <Route path="resource-availability" element={<CitizenResourcePage mode="availability" />} />
              <Route path="water-info" element={<CitizenResourcePage mode="water" />} />
              <Route path="electricity-info" element={<CitizenResourcePage mode="electricity" />} />
              <Route path="food-info" element={<CitizenResourcePage mode="food" />} />

              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<RoleDashboardRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
