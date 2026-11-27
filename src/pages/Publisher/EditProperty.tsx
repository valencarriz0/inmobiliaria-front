import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import PropertyForm from "../../components/PropertyForm";
import BotonVolver from "../../components/BotonVolver";
import HeaderUser from "../../components/HeaderUser";
import { useProperty } from "../../hooks/use-property";
import { publisherPropertyService } from "../../services/publisherPropertyService";
import { Button } from "../../components/ui/button";
import { FormSkeleton } from "../../components/LoadingSkeletons";
import { publicationListPath } from "../../lib/publication-search";

export default function EditProperty() {
  const { id } = useParams();
  const { property, loading, error } = useProperty(id, "publisher");
  const navigate = useNavigate();
  const { state } = useLocation();

  if (loading) return <div className="min-h-screen bg-background">
    <HeaderUser />
    <main className="page-content"><FormSkeleton label="Cargando propiedad para editar..." /></main>
  </div>;
  if (error || !property || property.publicationStatus === "deleted") {
    const message = error ?? "Propiedad no encontrada";
    return (
      <div className="min-h-screen bg-background">
        <HeaderUser />
        <main className="page-content space-y-4">
          <p role="alert">{message}</p>
          <Button asChild><Link to={publicationListPath("/dashboard", state)}>Volver a mis propiedades</Link></Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <HeaderUser />
      <BotonVolver to={`/detailPublisher/${property.id}`} state={state} />
      <main className="page-content space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">Editar propiedad</h1>
          <p className="text-sm text-muted-foreground">
            Los ítems con <span className="text-destructive">*</span> son obligatorios
          </p>
        </div>
        <PropertyForm
          key={property.id}
          initialProperty={property}
          submitLabel="Guardar cambios"
          onCancel={() => navigate(`/detailPublisher/${property.id}`, { state })}
          onSubmit={async (input) => {
            const updated = await publisherPropertyService.update(property.id, input);
            navigate(`/detailPublisher/${updated.id}`, { state });
          }}
        />
      </main>
    </div>
  );
}
