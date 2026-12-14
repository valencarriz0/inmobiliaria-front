import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import HeaderUser from "../../components/HeaderUser";
import BotonVolver from "../../components/BotonVolver";
import PropertyList from "../../components/PropertyList";
import { Button } from "../../components/ui/button";
import { getPropertyViewHistory } from "../../services/propertyViewHistoryService";
import PaginationControls from "../../components/PaginationControls";
import { usePageRequest } from "../../hooks/use-page-request";
import { PropertyGridSkeleton } from "../../components/LoadingSkeletons";

export default function PropertyViewHistory() {
  const [page, setPage] = useState(1);
  const load = useCallback((signal: AbortSignal) => getPropertyViewHistory(page, 12, signal), [page]);
  const { data, loading, error, refresh } = usePageRequest(load, {
    page, onPageChange: setPage, errorMessage: "No se pudieron cargar las propiedades vistas.",
  });
  const history = data?.history ?? [];

  return <div className="min-h-screen bg-background">
    <HeaderUser />
    <BotonVolver fallbackTo="/" />
    <main className="page-content space-y-6">
      <div className="space-y-2"><h1 className="text-3xl font-bold">Propiedades vistas</h1><p className="text-muted-foreground">Las propiedades públicas que consultaste recientemente.</p></div>
      {loading ? <PropertyGridSkeleton label="Cargando propiedades vistas..." /> : error ? <div className="space-y-3"><p role="alert">{error}</p><Button variant="outline" onClick={refresh}>Reintentar</Button></div>
        : history.length ? <>
          <PropertyList properties={history.map(({ property }) => property)} />
          <PaginationControls label="Paginación de propiedades vistas" page={page} totalPages={data?.pagination.totalPages ?? 0} onPageChange={setPage} />
        </> : (
          <section className="space-y-4 py-8 text-center">
            <h2 className="text-xl font-semibold">Todavía no viste propiedades.</h2>
            <Button asChild><Link to="/">Explorar propiedades</Link></Button>
          </section>
        )}
    </main>
  </div>;
}
