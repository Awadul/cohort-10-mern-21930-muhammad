import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { PageTransitionProvider } from './context/PageTransitionContext';
import FogTransitionOverlay from './components/FogTransitionOverlay';
import ProtectedRoute from './components/ProtectedRoute';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const AuthSplitLayout = lazy(() => import('./pages/AuthSplitLayout'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ScratchpadPage = lazy(() => import('./pages/ScratchpadPage'));
const InsightsPage = lazy(() => import('./pages/InsightsPage'));
const ArchivePage = lazy(() => import('./pages/ArchivePage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PageTransitionProvider>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route element={<AuthSplitLayout />}>
                <Route path="/login" element={null} />
                <Route path="/signup" element={null} />
              </Route>
              <Route path="/register" element={<Navigate to="/signup" replace />} />
              <Route path="/scratchpad" element={<ScratchpadPage />} />

              <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/insights" element={<InsightsPage />} />
                <Route path="/archive" element={<ArchivePage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <FogTransitionOverlay />
        </PageTransitionProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
