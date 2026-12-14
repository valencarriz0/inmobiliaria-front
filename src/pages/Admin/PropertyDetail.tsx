import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import HeaderUser from "../../components/HeaderUser";
import ManagedPropertyDetail from "../../components/ManagedPropertyDetail";
import PropertyChangeHistory from "../../components/PropertyChangeHistory";
import PublicationActionsMenu from "../../components/PublicationActionsMenu";
import { ManagedPropertyDetailSkeleton } from "../../components/LoadingSkeletons";
import { Button } from "../../components/ui/button";
import { mapPublisherProperty } from "../../lib/publisher-property";
import { publicationListPath } from "../../lib/publication-search";
import { adminService } from "../../services/adminService";
import type { AdminPropertyDetailResponse, AdminPropertyState } from "../../types/admin";
import PublicationModerationDialog, { type AdminPublicationAction } from "./PublicationModerationDialog";

export default function AdminPropertyDetail() {
  const { id } = useParams();
  return <AdminPublicationDetail key={id} id={id} />;
}

function AdminPublicationDetail({ id }: { id?: string }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const publicationsTab = publicationListPath("/admin", state);
  const adminUserId: unknown = state?.adminUserId;
  const userDetailPath = typeof adminUserId === "string" && adminUserId
    ? `/admin/users/${encodeURIComponent(adminUserId)}`
    : undefined;
  const [detail, setDetail] = useState<AdminPropertyDetailResponse>();
  const property = detail?.property;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyRevision, setHistoryRevision] = useState(0);
  const [action, setAction] = useState<AdminPublicationAction["kind"] | null>(null);
  const actionsTrigger = useRef<HTMLButtonElement>(null);

  const focusActions = (event: Event) => {
    event.preventDefault();
    actionsTrigger.current?.focus({ preventScroll: true });
  };

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!id) { setLoading(false); return; }
    setLoading(true);
    try {
      const result = await adminService.property(id, signal);
      if (signal?.aborted) return;
      setDetail(result);
      setError("");
    } catch {
      if (!signal?.aborted) setError("No se pudo cargar la publicación.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function onModerated(updated: AdminPropertyState) {
    if (action === "delete") {
      navigate(publicationsTab);
      return;
    }
    setDetail((current) => current && {
      ...current,
      property: { ...current.property, ...updated, publisher: current.property.publisher },
    });
    setHistoryRevision((revision) => revision + 1);
  }

  if (loading) return <div className="min-h-screen bg-background"><HeaderUser /><ManagedPropertyDetailSkeleton /></div>;
  if (!property) return <div className="min-h-screen bg-background"><HeaderUser /><main className="page-content"><p role="alert">{error || "Publicación no encontrada."}</p><Button className="mt-4" variant="outline" onClick={() => void load()}>Reintentar</Button></main></div>;

  const agencyName = property.publisher?.agencyName?.trim();
  const fullName = [property.publisher?.firstName?.trim(), property.publisher?.lastName?.trim()].filter(Boolean).join(" ");
  const publisher = {
    name: fullName || agencyName || "Nombre no disponible",
    agencyName: fullName && agencyName !== fullName ? agencyName : undefined,
  };
  const reactivationBlocked = property.publicationStatus === "paused" && !property.publisherCanPublish;

  return <>
    <ManagedPropertyDetail
      property={mapPublisherProperty(property)}
      backTo={userDetailPath ? undefined : publicationsTab}
      backFallbackTo={userDetailPath}
      statisticsTo="/admin"
      activity={detail?.activity}
      publisher={publisher}
      activityPanels={<PropertyChangeHistory version={historyRevision} propertyId={property.id} loadHistory={adminService.propertyHistory} />}
      actionFeedback={reactivationBlocked && <p className="text-sm text-muted-foreground">La cuenta del publicador debe estar activa y habilitada para reactivar esta publicación.</p>}
      actions={
        <PublicationActionsMenu
          status={property.publicationStatus}
          triggerRef={actionsTrigger}
          onStatusChange={reactivationBlocked ? undefined : () => setAction(property.publicationStatus === "active" ? "pause" : "reactivate")}
          onDelete={() => setAction("delete")}
        />
      }
    />

    {action && <PublicationModerationDialog
      action={{ kind: action, property }}
      onClose={() => setAction(null)}
      onCloseAutoFocus={focusActions}
      onSuccess={onModerated}
    />}
  </>;
}
