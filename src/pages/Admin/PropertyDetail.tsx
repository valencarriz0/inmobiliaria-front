import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import HeaderUser from "../../components/HeaderUser";
import ManagedPropertyDetail from "../../components/ManagedPropertyDetail";
import PropertyChangeHistory from "../../components/PropertyChangeHistory";
import PublicationActionsMenu from "../../components/PublicationActionsMenu";
import { ManagedPropertyDetailSkeleton } from "../../components/LoadingSkeletons";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import { FieldError } from "../../components/ui/field-error";
import { mapPublisherProperty } from "../../lib/publisher-property";
import { publicationListPath } from "../../lib/publication-search";
import { adminService } from "../../services/adminService";
import type { AdminPropertyDetailResponse, AdminUpdatedProperty } from "../../types/admin";
import AdminPropertyEditor from "./AdminPropertyEditor";

type AdminAction = "pause" | "reactivate" | "delete";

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
  const [editing, setEditing] = useState(false);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [action, setAction] = useState<AdminAction | null>(null);
  const [saving, setSaving] = useState(false);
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

  function applyPropertyUpdate(updated: AdminUpdatedProperty) {
    setDetail((current) => current && {
      ...current,
      property: {
        ...current.property,
        ...updated,
        publisherId: current.property.publisherId,
        publisher: current.property.publisher,
      },
    });
    setHistoryRevision((revision) => revision + 1);
  }

  const runAction = async () => {
    if (!property || !action || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = action === "pause"
        ? await adminService.pauseProperty(property.id)
        : action === "reactivate"
          ? await adminService.reactivateProperty(property.id)
          : await adminService.deleteProperty(property.id);
      if (action === "delete") navigate(publicationsTab);
      else applyPropertyUpdate(result.property);
      setAction(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo completar la operación.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="min-h-screen bg-background"><HeaderUser /><ManagedPropertyDetailSkeleton /></div>;
  if (!property) return <div className="min-h-screen bg-background"><HeaderUser /><main className="page-content"><p role="alert">{error || "Publicación no encontrada."}</p><Button className="mt-4" variant="outline" onClick={() => void load()}>Reintentar</Button></main></div>;

  const agencyName = property.publisher?.agencyName?.trim();
  const fullName = [property.publisher?.firstName?.trim(), property.publisher?.lastName?.trim()].filter(Boolean).join(" ");
  const publisher = {
    name: fullName || agencyName || "Nombre no disponible",
    agencyName: fullName && agencyName !== fullName ? agencyName : undefined,
  };

  return <>
    <ManagedPropertyDetail
      property={mapPublisherProperty(property)}
      backTo={userDetailPath ? undefined : publicationsTab}
      backFallbackTo={userDetailPath}
      statisticsTo="/admin"
      activity={detail?.activity}
      publisher={publisher}
      activityPanels={<PropertyChangeHistory key={historyRevision} propertyId={property.id} loadHistory={adminService.propertyHistory} />}
      actionsBusy={saving}
      actionFeedback={!action && <FieldError>{error}</FieldError>}
      actions={
        <PublicationActionsMenu
          status={property.publicationStatus}
          disabled={saving}
          triggerRef={actionsTrigger}
          onEdit={() => setEditing(true)}
          onStatusChange={() => setAction(property.publicationStatus === "active" ? "pause" : "reactivate")}
          onDelete={() => setAction("delete")}
        />
      }
    />

    {editing && <AdminPropertyEditor
      property={property}
      onClose={() => setEditing(false)}
      onCloseAutoFocus={focusActions}
      onSaved={(updated) => {
        applyPropertyUpdate(updated);
        setError("");
        toast.success("Publicación actualizada.");
      }}
    />}
    <AlertDialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !saving) setAction(null); }}>
      <AlertDialogContent onCloseAutoFocus={focusActions}>
        <AlertDialogHeader><AlertDialogTitle>{action === "delete" ? "Eliminar publicación" : action === "pause" ? "Pausar publicación" : "Reactivar publicación"}</AlertDialogTitle><AlertDialogDescription>Esta acción quedará registrada en el historial administrativo.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel><AlertDialogAction disabled={saving} variant={action === "delete" ? "destructive" : "default"} onClick={(event) => { event.preventDefault(); void runAction(); }}>{saving ? "Procesando..." : "Confirmar"}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
