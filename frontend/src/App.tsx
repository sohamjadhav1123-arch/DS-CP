import React, { Suspense, useState, ReactNode } from 'react';
import { Routes, Route } from 'react-router';
import { Sidebar } from './components/layout/Sidebar';
import { TopNavbar } from './components/layout/TopNavbar';
import { ToastContainer } from './components/common/Toast';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PrescriptionModal } from './components/prescription/PrescriptionModal';
import { PrescriptionView } from './components/prescription/PrescriptionView';
import { DashboardPage } from './pages/DashboardPage';
import { EmergencyQueuePage } from './pages/EmergencyQueuePage';
import { PatientsPage } from './pages/PatientsPage';
import { VisitsPage } from './pages/VisitsPage';
import { HospitalsPage } from './pages/HospitalsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { StaffPage } from './pages/StaffPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RequireAuth, RequireRole } from './auth/RouteGuards';

const LandingPage = React.lazy(() => import('./pages/LandingPage'));

const DashboardLayout: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  return (
    <div className="smarter-app">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Sidebar
        isOpen={isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
      />

      <div className="main-wrapper">
        <TopNavbar onOpenMobileNav={() => setIsMobileNavOpen(true)} />

        <main id="main-content" tabIndex={-1} className="content-area">
          <ErrorBoundary>
            <RequireRole>{children}</RequireRole>
          </ErrorBoundary>
        </main>
      </div>

      <ToastContainer />
      <PrescriptionModal />
      <PrescriptionView />
    </div>
  );
};

export const AppContent: React.FC = () => {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <Suspense
            fallback={
              <div
                style={{
                  minHeight: '100vh',
                  backgroundColor: '#F6F4EF',
                  color: '#18202A',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: "'Cormorant Garamond', Georgia, serif",
                  fontSize: '1.4rem',
                }}
              >
                SmartER
              </div>
            }
          >
            <LandingPage />
          </Suspense>
        }
      />

      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/dashboard"
        element={
          <RequireAuth>
            <DashboardLayout>
              <DashboardPage />
            </DashboardLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/dashboard/queue"
        element={
          <RequireAuth>
            <DashboardLayout>
              <EmergencyQueuePage />
            </DashboardLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/patients"
        element={
          <RequireAuth>
            <DashboardLayout>
              <PatientsPage />
            </DashboardLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/visits"
        element={
          <RequireAuth>
            <DashboardLayout>
              <VisitsPage />
            </DashboardLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/hospitals"
        element={
          <RequireAuth>
            <DashboardLayout>
              <HospitalsPage />
            </DashboardLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/reports"
        element={
          <RequireAuth>
            <DashboardLayout>
              <ReportsPage />
            </DashboardLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/settings"
        element={
          <RequireAuth>
            <DashboardLayout>
              <SettingsPage />
            </DashboardLayout>
          </RequireAuth>
        }
      />
      <Route
        path="/staff"
        element={
          <RequireAuth>
            <DashboardLayout>
              <StaffPage />
            </DashboardLayout>
          </RequireAuth>
        }
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};
