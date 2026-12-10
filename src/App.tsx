import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ConfirmProvider } from "@/lib/confirm";
import Layout from "@/components/Layout";
import Loading from "@/components/Loading";
import Login from "@/pages/Login";
import ChangePassword from "@/pages/ChangePassword";
import Dashboard from "@/pages/Dashboard";
import ViewCases from "@/pages/ViewCases";
import AddCase from "@/pages/AddCase";
import ByDate from "@/pages/ByDate";
import StatusPage from "@/pages/StatusPage";
import SearchPage from "@/pages/SearchPage";

const Cleanup = lazy(() => import("@/pages/Cleanup"));
const AIAssistant = lazy(() => import("@/pages/AIAssistant"));
const Settings = lazy(() => import("@/pages/Settings"));
const HistoryPage = lazy(() => import("@/pages/HistoryPage"));
const Trash = lazy(() => import("@/pages/Trash"));
const ImportPage = lazy(() => import("@/pages/ImportPage"));
const Admin = lazy(() => import("@/pages/Admin"));
const AdminCases = lazy(() => import("@/pages/AdminCases"));

const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: true, retry: 1 } } });

function AdvocateOnly({ children }: { children: JSX.Element }) {
  return useAuth().role === "advocate" ? children : <Navigate to="/" replace />;
}

function ProOnly({ children }: { children: JSX.Element }) {
  return useAuth().isPro ? children : <Navigate to="/" replace />;
}

function Gate() {
  const { loading, session, role, profile } = useAuth();
  if (loading) return <Loading />;
  if (!session || !role) return <Login />;
  if (profile?.must_change_password) return <ChangePassword />;
  if (role === "admin") {
    return (
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/admin" element={<Admin />} />
            <Route path="/admin/:id" element={<AdminCases />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Routes>
      </Suspense>
    );
  }
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/cases" element={<ViewCases />} />
          <Route path="/by-date" element={<ByDate />} />
          <Route path="/reserved" element={<StatusPage key="r" status="reserved" />} />
          <Route path="/declared" element={<StatusPage key="d" status="declared" />} />
          <Route path="/missing" element={<StatusPage key="m" status="missing" />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/ai" element={<ProOnly><AIAssistant /></ProOnly>} />
          <Route path="/add" element={<AdvocateOnly><AddCase /></AdvocateOnly>} />
          <Route path="/import" element={<AdvocateOnly><ImportPage /></AdvocateOnly>} />
          <Route path="/trash" element={<AdvocateOnly><Trash /></AdvocateOnly>} />
          <Route path="/history" element={<AdvocateOnly><HistoryPage /></AdvocateOnly>} />
          <Route path="/cleanup" element={<AdvocateOnly><Cleanup /></AdvocateOnly>} />
          <Route path="/settings" element={<AdvocateOnly><Settings /></AdvocateOnly>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <AuthProvider>
          <ConfirmProvider>
            <Toaster richColors position="top-center" toastOptions={{ style: { borderRadius: "14px" } }} />
            <Gate />
          </ConfirmProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
