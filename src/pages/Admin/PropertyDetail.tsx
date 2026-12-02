import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Pause, Play, Trash } from "lucide-react";
import { toast } from "sonner";
import HeaderUser from "../../components/HeaderUser";
import ManagedPropertyDetail from "../../components/ManagedPropertyDetail";
import PropertyChangeHistoryDialog from "../../components/PropertyChangeHistoryDialog";
import { PropertyDetailSkeleton } from "../../components/LoadingSkeletons";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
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
  const [detail, setDetail] = useState<AdminPropertyDetailResponse>();
  const property = detail?.property;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [action, setAction] = useState<AdminAction | null>(null);
  const [saving, setSaving] = useState(false);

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

  if (loading) return <div className="min-h-screen bg-background"><HeaderUser /><PropertyDetailSkeleton label="Cargando publicación..." /></div>;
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
      backTo={publicationsTab}
      statisticsTo="/admin"
      activity={detail?.activity}
      publisher={publisher}
    >
      <Card className="rounded-2xl border-border/80 bg-background shadow-md">
        <CardContent className="flex flex-col gap-3" aria-busy={saving}>
          <FieldError>{error}</FieldError>
          {property.publicationStatus !== "deleted" && <AdminPropertyEditor property={property} disabled={saving} onSaved={(updated) => {
            applyPropertyUpdate(updated);
            setError("");
            toast.success("Publicación actualizada.");
          }} />}
          <Button variant="outline" onClick={() => setHistoryOpen(true)} disabled={saving}>Historial de cambios</Button>
          {property.publicationStatus === "active" && <Button variant="outline" onClick={() => setAction("pause")} disabled={saving}><Pause className="size-4" aria-hidden="true" />Pausar publicación</Button>}
          {property.publicationStatus === "paused" && <Button variant="outline" onClick={() => setAction("reactivate")} disabled={saving}><Play className="size-4" aria-hidden="true" />Reactivar publicación</Button>}
          {property.publicationStatus !== "deleted" && <Button variant="destructive" className="admin-destructive-action" onClick={() => setAction("delete")} disabled={saving}><Trash className="size-4" aria-hidden="true" />Eliminar publicación</Button>}
        </CardContent>
      </Card>
    </ManagedPropertyDetail>

    <PropertyChangeHistoryDialog propertyId={property.id} open={historyOpen} onOpenChange={setHistoryOpen} loadHistory={adminService.propertyHistory} />
    <AlertDialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !saving) setAction(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{action === "delete" ? "Eliminar publicación" : action === "pause" ? "Pausar publicación" : "Reactivar publicación"}</AlertDialogTitle><AlertDialogDescription>Esta acción quedará registrada en el historial administrativo.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel><AlertDialogAction disabled={saving} className={action === "delete" ? "admin-destructive-action bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined} onClick={(event) => { event.preventDefault(); void runAction(); }}>{saving ? "Procesando..." : "Confirmar"}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}
