import React from 'react';
import {BrowserRouter, Navigate, Route, Routes} from 'react-router-dom';
import {AppShell} from '@/src/components/AppShell';
import {AppProvider, useApp} from '@/src/context/AppContext';
import {AirScene3DPage} from '@/src/pages/AirScene3DPage';
import {AssistantPage} from '@/src/pages/AssistantPage';
import {AuthPage} from '@/src/pages/AuthPage';
import {CommunityPage} from '@/src/pages/CommunityPage';
import {DailyPlanPage} from '@/src/pages/DailyPlanPage';
import {DashboardPage} from '@/src/pages/DashboardPage';
import {ImpactPage} from '@/src/pages/ImpactPage';
import {IndoorAirPage} from '@/src/pages/IndoorAirPage';
import {LandingPage} from '@/src/pages/LandingPage';
import {OnboardingPage} from '@/src/pages/OnboardingPage';
import {ProfilePage} from '@/src/pages/ProfilePage';

const AppRoutes: React.FC = () => {
  const {auth, profile} = useApp();

  const withShell = (node: React.ReactNode) => {
    if (auth.mode === 'none') {
      return <Navigate to="/auth" replace />;
    }
    if (!profile.onboardingCompleted) {
      return <Navigate to="/onboarding" replace />;
    }
    return <AppShell>{node}</AppShell>;
  };

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/onboarding" element={<OnboardingPage />} />
      <Route path="/dashboard" element={withShell(<DashboardPage />)} />
      <Route path="/assistant" element={withShell(<AssistantPage />)} />
      <Route path="/daily-plan" element={withShell(<DailyPlanPage />)} />
      <Route path="/indoor-air" element={withShell(<IndoorAirPage />)} />
      <Route path="/impact" element={withShell(<ImpactPage />)} />
      <Route path="/community" element={withShell(<CommunityPage />)} />
      <Route path="/profile" element={withShell(<ProfilePage />)} />
      <Route
        path="/3d-scene"
        element={
          auth.mode === 'none' ? (
            <Navigate to="/auth" replace />
          ) : !profile.onboardingCompleted ? (
            <Navigate to="/onboarding" replace />
          ) : (
            <AirScene3DPage />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
