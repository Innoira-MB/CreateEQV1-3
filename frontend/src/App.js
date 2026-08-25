import React from "react";
import "@/index.css";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { Image, BarChart3, Lightbulb, Settings } from "lucide-react";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import AppShell from "@/components/AppShell";
import AuthCallback from "@/components/AuthCallback";

import Home from "@/pages/Home";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import ExpressMode from "@/pages/ExpressMode";
import CampaignStudio from "@/pages/CampaignStudio";
import Projects from "@/pages/Projects";
import ProjectView from "@/pages/ProjectView";
import BrandKits from "@/pages/BrandKits";
import TemplateLibrary from "@/pages/TemplateLibrary";
import TemplateDetail from "@/pages/TemplateDetail";
import TemplateGenerate from "@/pages/TemplateGenerate";
import AdminTemplates from "@/pages/AdminTemplates";
import Repurpose from "@/pages/Repurpose";
import ImageStudio from "@/pages/ImageStudio";
import Calendar from "@/pages/Calendar";
import Pricing from "@/pages/Pricing";
import Billing from "@/pages/Billing";
import Clients from "@/pages/Clients";
import AdminAnalytics from "@/pages/AdminAnalytics";
import AdminPricing from "@/pages/AdminPricing";
import ComingSoon from "@/pages/ComingSoon";

const shell = (el) => (
  <ProtectedRoute>
    <AppShell>{el}</AppShell>
  </ProtectedRoute>
);

function AppRouter() {
  const location = useLocation();
  // Emergent OAuth: handle session_id fragment before any routing
  if (location.hash?.includes("session_id=")) {
    return <AuthCallback />;
  }
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/dashboard" element={shell(<Dashboard />)} />
      <Route path="/settings/billing" element={shell(<Billing />)} />
      <Route path="/clients" element={shell(<Clients />)} />
      <Route path="/admin/analytics" element={shell(<AdminAnalytics />)} />
      <Route path="/admin/pricing" element={shell(<AdminPricing />)} />
      <Route path="/create" element={shell(<ExpressMode />)} />
      <Route path="/campaign-studio" element={shell(<CampaignStudio />)} />
      <Route path="/projects" element={shell(<Projects />)} />
      <Route path="/projects/:id" element={shell(<ProjectView />)} />
      <Route path="/brand-kits" element={shell(<BrandKits />)} />
      <Route path="/image-studio" element={shell(<ImageStudio />)} />
      <Route path="/repurpose" element={shell(<Repurpose />)} />
      <Route path="/templates" element={shell(<TemplateLibrary />)} />
      <Route path="/templates/generate" element={shell(<TemplateGenerate />)} />
      <Route path="/templates/:slug" element={shell(<TemplateDetail />)} />
      <Route path="/admin/templates" element={shell(<AdminTemplates />)} />
      <Route path="/assets" element={shell(<ComingSoon title="Asset Library" description="Store logos, product images, generated visuals and campaign assets with folders and tags." icon={Image} features={["Folders", "Tags", "Search", "Generated images"]} />)} />
      <Route path="/calendar" element={shell(<Calendar />)} />
      <Route path="/analytics" element={shell(<ComingSoon title="Analytics" description="Track impressions, engagement and winning patterns once your accounts are connected." icon={BarChart3} features={["Engagement", "Reach", "Winning patterns"]} />)} />
      <Route path="/ideas" element={shell(<ComingSoon title="Inspirations & Ideas" description="Generate content ideas and 30-day content plans tailored to your industry." icon={Lightbulb} features={["Idea engine", "30-day plan"]} />)} />
      <Route path="/settings" element={shell(<ComingSoon title="Settings" description="Workspace, team, billing and integration settings." icon={Settings} features={["Workspace", "Billing", "Team"]} />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <AppRouter />
          <Toaster position="top-center" richColors />
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
