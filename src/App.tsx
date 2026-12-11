/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react";
import {
  BrowserRouter,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import { Toaster } from "sonner";
import { TopBar } from "@/src/components/TopBar";
import { AnalyzeJdDialog } from "@/src/components/AnalyzeJdDialog";
import { ProfileSheet } from "@/src/components/ProfileSheet";
import { DashboardPage } from "@/src/pages/DashboardPage";
import { JobWorkspacePage } from "@/src/pages/JobWorkspacePage";
import { api } from "@/src/lib/api";
import { getFollowUpState, type ApplicationRecord } from "@/src/lib/types";

function AppShell() {
  const navigate = useNavigate();
  const [applications, setApplications] = React.useState<ApplicationRecord[]>(
    []
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [analyzeOpen, setAnalyzeOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);

  const loadApplications = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listApplications();
      setApplications(res.applications);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load applications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const followUpCount = applications.filter(
    (a) => getFollowUpState(a).needsFollowUp
  ).length;

  function handleCreated(created: ApplicationRecord) {
    setApplications((prev) => [{ ...created, qaCount: 0 }, ...prev]);
    navigate(`/jobs/${created.id}`);
  }

  function handleUpdated(updated: ApplicationRecord) {
    setApplications((prev) =>
      prev.map((item) =>
        item.id === updated.id
          ? { ...updated, qaCount: updated.qaCount ?? item.qaCount }
          : item
      )
    );
  }

  function handleDeleted(id: number) {
    setApplications((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        followUpCount={followUpCount}
        onOpenAnalyze={() => setAnalyzeOpen(true)}
        onOpenProfile={() => setProfileOpen(true)}
      />

      <Routes>
        <Route
          path="/"
          element={
            <DashboardPage
              applications={applications}
              loading={loading}
              error={error}
              onRefresh={loadApplications}
              onOpenAnalyze={() => setAnalyzeOpen(true)}
              onOpenProfile={() => setProfileOpen(true)}
              onApplicationUpdated={handleUpdated}
              onApplicationDeleted={handleDeleted}
            />
          }
        />
        <Route
          path="/jobs/:id"
          element={
            <JobWorkspacePage onApplicationUpdated={handleUpdated} />
          }
        />
      </Routes>

      <AnalyzeJdDialog
        open={analyzeOpen}
        onOpenChange={setAnalyzeOpen}
        onCreated={handleCreated}
      />

      <ProfileSheet open={profileOpen} onOpenChange={setProfileOpen} />
      <Toaster position="bottom-right" richColors />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
