import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import HeaderUser from "../../components/HeaderUser";
import { useNotificationRefresh } from "../../hooks/use-notification-refresh";
import { updatePublicationSearchParams } from "../../lib/publication-search";
import { getAdminPublisherApplications } from "../../services/publisherApplicationService";
import { AdminStatisticsSection } from "./AdminStatisticsSection";
import { AdminPropertiesSection } from "./AdminPropertiesSection";
import { AdminUsersSection } from "./AdminSections";
import { AdminApplicationsSection } from "./AdminApplicationsSection";
import "../Publisher/HomePublisher.css";
import "./AdminDashboard.css";

const tabs = [
  ["statistics", "Estadísticas"],
  ["applications", "Solicitudes de publicadores"],
  ["users", "Usuarios"],
  ["publications", "Publicaciones"],
] as const;
type AdminTab = (typeof tabs)[number][0];

export default function AdminDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingRevision, setPendingRevision] = useState(0);
  const refreshPendingCount = useCallback(() => setPendingRevision((value) => value + 1), []);
  const requestedTab = searchParams.get("tab");
  const applicationId = searchParams.get("applicationId") || undefined;
  const activeTab = tabs.find(([tab]) => tab === requestedTab)?.[0] ?? "statistics";
  const selectTab = (tab: AdminTab) => setSearchParams(updatePublicationSearchParams(searchParams, { tab: tab === "statistics" ? "" : tab }));

  useNotificationRefresh(refreshPendingCount, { poll: true, onFocus: true });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void getAdminPublisherApplications("pending", signal, { limit: 1 }).then(({ pagination }) => {
      if (!signal.aborted) setPendingCount(pagination.total);
    }).catch(() => undefined);
    return () => controller.abort();
  }, [pendingRevision]);

  return <div className="publisher-dashboard-page admin-dashboard-page">
    <HeaderUser />
    <main className="page-content admin-dashboard">
      <section aria-label="Gestión del panel administrador">
        <div className="publisher-tabs" role="tablist" aria-label="Secciones del panel administrador">
          {tabs.map(([tab, label]) => <button
            key={tab}
            id={`admin-tab-${tab}`}
            type="button"
            className={`publisher-tab ${activeTab === tab ? "is-selected" : ""}`}
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls="admin-tabpanel"
            aria-describedby={tab === "applications" && pendingCount > 0 ? "admin-pending-applications" : undefined}
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => selectTab(tab)}
            onKeyDown={(event) => {
              const currentIndex = tabs.findIndex(([value]) => value === tab);
              const nextIndex = event.key === "ArrowRight" ? (currentIndex + 1) % tabs.length
                : event.key === "ArrowLeft" ? (currentIndex - 1 + tabs.length) % tabs.length
                  : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
              if (nextIndex !== -1) {
                event.preventDefault();
                const nextTab = tabs[nextIndex][0];
                selectTab(nextTab);
                document.getElementById(`admin-tab-${nextTab}`)?.focus();
              }
            }}
          >
            {label}
            {tab === "applications" && pendingCount > 0 && <>
              <span className="publisher-tab-count shrink-0 px-1 tabular-nums" aria-hidden="true">{pendingCount}</span>
              <span id="admin-pending-applications" hidden>{pendingCount === 1 ? "1 solicitud pendiente" : `${pendingCount} solicitudes pendientes`}</span>
            </>}
          </button>)}
        </div>
        <div className="publisher-tabpanel" id="admin-tabpanel" role="tabpanel" aria-labelledby={`admin-tab-${activeTab}`}>
          {activeTab === "publications" && <AdminPropertiesSection />}
          {activeTab === "users" && <AdminUsersSection />}
          {activeTab === "applications" && <AdminApplicationsSection key={applicationId} applicationId={applicationId} onApplicationResolved={refreshPendingCount} />}
          {activeTab === "statistics" && <AdminStatisticsSection />}
        </div>
      </section>
    </main>
  </div>;
}
