import ManagedPropertyDetail from "../../components/ManagedPropertyDetail";
import PropertyConsultations from "../../components/PropertyConsultations";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../components/ui/button";
import { Card, CardContent } from "../../components/ui/card";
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
import { Pause, Play, Pencil, Trash } from "lucide-react";
import HeaderUser from "../../components/HeaderUser";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useProperty } from "../../hooks/use-property";
import { publisherPropertyService } from "../../services/publisherPropertyService";
import { FieldError } from "../../components/ui/field-error";
import type { PublicationActivity, PublisherProperty } from "../../types/publisher-property";
import { getPublisherMetrics } from "../../services/publisherMetricsService";
import { publicationListPath } from "../../lib/publication-search";
import PropertyChangeHistoryDialog from "../../components/PropertyChangeHistoryDialog";
import { PropertyDetailSkeleton } from "../../components/LoadingSkeletons";

export default function PropertyDetailPublisher() {
  const { id } = useParams();
  const { state } = useLocation();
  const backTo = publicationListPath("/dashboard", state);
  const { property, loading, error, refresh } = useProperty(id, "publisher");

  if (loading) return <div className="min-h-screen bg-background"><HeaderUser /><PropertyDetailSkeleton /></div>;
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
  const [historyOpen, setHistoryOpen] = useState(false);
  const inFlight = useRef(false);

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

  return (
    <>
      <ManagedPropertyDetail
        property={property}
        backTo={backTo}
        statisticsTo="/dashboard?tab=stats"
        activity={activity}
        expandableDescription
        belowDescription={<PropertyConsultations propertyId={property.id} />}
      >
        <Card className="space-y-3">
          <CardContent className="flex flex-col gap-3" aria-busy={saving}>
            {!deleteOpen && !pauseOpen && <FieldError>{actionError}</FieldError>}
            {saving && <p role="status" className="text-sm">Guardando cambios...</p>}
            <Button
              variant="outline"
              className="w-full flex items-center justify-center"
              onClick={toggleStatus}
              disabled={saving}
            >
              {property.publicationStatus === "active" ? (
                <>
                  <Pause className="h-4 w-4 mr-2" /> Pausar publicación
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" /> Activar publicación
                </>
              )}
            </Button>
            <Button variant="outline" className="w-full" onClick={() => setHistoryOpen(true)} disabled={saving}>Historial de cambios</Button>
            <Button
              className="w-full"
              disabled={saving}
              onClick={() => navigate(`/editProperty/${property.id}`, { state })}
            >
              <Pencil className="h-4 w-4 mr-2" /> Editar publicación
            </Button>

            <Button
              variant="destructive"
              className="w-full flex items-center justify-center"
              onClick={() => { setActionError(undefined); setDeleteOpen(true); }}
              disabled={saving}
            >
              <Trash className="h-4 w-4 mr-2" /> Eliminar publicación
            </Button>
          </CardContent>
        </Card>
      </ManagedPropertyDetail>
      <PropertyChangeHistoryDialog propertyId={property.id} open={historyOpen} onOpenChange={setHistoryOpen} />

      {/* Modal Confirmación Eliminar */}
      <AlertDialog open={deleteOpen} onOpenChange={(open) => { if (!inFlight.current) setDeleteOpen(open); }}>
        <AlertDialogContent>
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
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
        <AlertDialogContent>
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
