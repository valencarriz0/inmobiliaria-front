import ManagedPropertyDetail from "../../components/ManagedPropertyDetail";
import PropertyConsultations from "../../components/PropertyConsultations";
import PublicationActionsMenu from "../../components/PublicationActionsMenu";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import HeaderUser from "../../components/HeaderUser";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useProperty } from "../../hooks/use-property";
import { publisherPropertyService } from "../../services/publisherPropertyService";
import { FieldError } from "../../components/ui/field-error";
import type { PublicationActivity, PublisherProperty } from "../../types/publisher-property";
import { getPublisherMetrics } from "../../services/publisherMetricsService";
import { publicationListPath } from "../../lib/publication-search";
import PropertyChangeHistory from "../../components/PropertyChangeHistory";
import { ManagedPropertyDetailSkeleton } from "../../components/LoadingSkeletons";

export default function PropertyDetailPublisher() {
  const { id } = useParams();
  const { state } = useLocation();
  const backTo = publicationListPath("/dashboard", state);
  const { property, loading, error, refresh } = useProperty(id, "publisher");

  if (loading) return <div className="min-h-screen bg-background"><HeaderUser /><ManagedPropertyDetailSkeleton /></div>;
  if (error || !property || property.publicationStatus === "deleted") {
    return (
      <div className="min-h-screen bg-background">
        <HeaderUser />
        <main className="page-content space-y-4">
          <h1 className="text-2xl font-semibold">Propiedad no disponible</h1>
          {error && <p role="alert">{error}</p>}
          <Button asChild><Link to={backTo}>Volver a mis propiedades</Link></Button>
        </main>
      </div>
    );
  }

  return <PublisherPropertyDetail key={property.id} property={property} refresh={refresh} backTo={backTo} />;
}

function PublisherPropertyDetail({ property, refresh, backTo }: { property: PublisherProperty; refresh: () => void; backTo: string }) {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string>();
  const inFlight = useRef(false);
  const actionsTrigger = useRef<HTMLButtonElement>(null);

  const [activity, setActivity] = useState<PublicationActivity | "loading" | undefined>("loading");
  useEffect(() => {
    let active = true;
    void getPublisherMetrics().then((result) => {
      if (active) setActivity(result.properties.find((item) => item.propertyId === property.id));
    }).catch(() => {
      if (active) setActivity(undefined);
    });
    return () => { active = false; };
  }, [property.id]);

  const runAction = async (action: "pause" | "reactivate" | "delete") => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setActionError(undefined);
    try {
      if (action === "delete") {
        await publisherPropertyService.remove(property.id);
        navigate(backTo);
      } else {
        if (action === "pause") await publisherPropertyService.pause(property.id);
        else await publisherPropertyService.reactivate(property.id);
        setPauseOpen(false);
        refresh();
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "No se pudo completar la operación. Intentá nuevamente.");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  const toggleStatus = () => {
    setActionError(undefined);
    if (property.publicationStatus === "active") setPauseOpen(true);
    else void runAction("reactivate");
  };

  const focusActions = (event: Event) => {
    event.preventDefault();
    actionsTrigger.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <ManagedPropertyDetail
        property={property}
        backTo={backTo}
        statisticsTo="/dashboard?tab=stats"
        activity={activity}
        activityPanels={<>
          <PropertyConsultations propertyId={property.id} />
          <PropertyChangeHistory propertyId={property.id} />
        </>}
        actionsBusy={saving}
        actionFeedback={<>
          {!deleteOpen && !pauseOpen && <FieldError>{actionError}</FieldError>}
          {saving && <p role="status" className="mt-1.5 text-sm">Guardando cambios...</p>}
        </>}
        actions={
          <PublicationActionsMenu
            status={property.publicationStatus}
            disabled={saving}
            triggerRef={actionsTrigger}
            onEdit={() => navigate(`/editProperty/${property.id}`, { state })}
            onStatusChange={toggleStatus}
            onDelete={() => { setActionError(undefined); setDeleteOpen(true); }}
          />
        }
      />

      {/* Modal Confirmación Eliminar */}
      <AlertDialog open={deleteOpen} onOpenChange={(open) => { if (!inFlight.current) setDeleteOpen(open); }}>
        <AlertDialogContent onCloseAutoFocus={focusActions}>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar propiedad?</AlertDialogTitle>
            <AlertDialogDescription>
              La publicación dejará de aparecer en el catálogo y en tus propiedades.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FieldError>{actionError}</FieldError>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={saving}
              onClick={(event) => { event.preventDefault(); void runAction("delete"); }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Modal Confirmación Pausar */}
      <AlertDialog open={pauseOpen} onOpenChange={(open) => { if (!inFlight.current) setPauseOpen(open); }}>
        <AlertDialogContent onCloseAutoFocus={focusActions}>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Pausar propiedad?</AlertDialogTitle>
            <AlertDialogDescription>
              No aparecerá en el catálogo mientras esté pausada. Podrás reactivarla desde tu panel.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FieldError>{actionError}</FieldError>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={saving}
              onClick={(event) => { event.preventDefault(); void runAction("pause"); }}
            >
              Pausar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
