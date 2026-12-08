import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Tutor = lazy(() => import('./pages/Tutor'));
const Academy = lazy(() => import('./pages/Academy'));
const ModuleDetail = lazy(() => import('./pages/ModuleDetail'));
const Lab = lazy(() => import('./pages/Lab'));
const Exercise = lazy(() => import('./pages/Exercise'));
const InterviewHome = lazy(() => import('./pages/Interview'));
const InterviewSession = lazy(() => import('./pages/InterviewSession'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Knowledge = lazy(() => import('./pages/Knowledge'));
const Settings = lazy(() => import('./pages/Settings'));

function AppRoutes() {
  const { session, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!session) return <Login />;
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="tutor" element={<Tutor />} />
          <Route path="tutor/:conversationId" element={<Tutor />} />
          <Route path="academy" element={<Academy />} />
          <Route path="academy/:slug" element={<ModuleDetail />} />
          <Route path="lab" element={<Lab />} />
          <Route path="lab/:id" element={<Exercise />} />
          <Route path="interview" element={<InterviewHome />} />
          <Route path="interview/session/:conversationId" element={<InterviewSession />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="knowledge" element={<Knowledge />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
