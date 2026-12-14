import { useCallback, useState } from "react";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import HeaderUser from "../../components/HeaderUser";
import BotonVolver from "../../components/BotonVolver";
import PropertyList from "../../components/PropertyList";
import SortControl from "../../components/SortControl";
import { Button } from "../../components/ui/button";
import { useAuth } from "../../hooks/use-auth";
import { favoriteService } from "../../services/favoriteService";
import { usePageRequest } from "../../hooks/use-page-request";
import PaginationControls from "../../components/PaginationControls";
import { PropertyGridSkeleton } from "../../components/LoadingSkeletons";

const sortOptions = [["saved", "Últimos guardados"], ["price-asc", "Menor precio"], ["price-desc", "Mayor precio"]] as const;
type FavoriteSort = typeof sortOptions[number][0];

export default function Favorites() {
  const { user, favoriteRevision } = useAuth();
  return <FavoriteList key={user?.id} favoriteRevision={favoriteRevision} />;
}

function FavoriteList({ favoriteRevision }: { favoriteRevision: number }) {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<FavoriteSort>("saved");
  const load = useCallback((signal: AbortSignal) => favoriteService.list({ page, sort }, signal), [page, sort]);
  const { data, previousData, loading, error, refresh } = usePageRequest(load, {
    page, onPageChange: setPage, errorMessage: "No se pudieron cargar tus propiedades favoritas.", version: favoriteRevision,
  });
  const properties = data?.favorites ?? [];

  return <div className="min-h-screen bg-background">
    <HeaderUser />
    <BotonVolver fallbackTo="/" />
    <main className="page-content space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">Mis propiedades favoritas</h1>
          <p className="text-muted-foreground">Encontrá rápidamente las propiedades que guardaste.</p>
        </div>
        {Boolean((data ?? previousData)?.pagination.total) && <div className="space-y-1">
          <SortControl label="Ordenar favoritos" value={sort} options={sortOptions} onChange={(value) => { setSort(value); setPage(1); }} />
          {sort !== "saved" && <p className="text-right text-xs text-muted-foreground">Precios ordenados por moneda.</p>}
        </div>}
      </div>
      {loading ? <PropertyGridSkeleton label="Cargando favoritos..." /> : error ? <div className="space-y-3">
        <p role="alert">{error}</p><Button variant="outline" onClick={refresh}>Reintentar</Button>
      </div> : properties.length > 0 ? <>
        <p role="status" className="text-sm text-muted-foreground">{data?.pagination.total} {data?.pagination.total === 1 ? "propiedad guardada" : "propiedades guardadas"}</p>
        <PropertyList properties={properties} />
        <PaginationControls label="Paginación de favoritos" page={page} totalPages={data?.pagination.totalPages ?? 0} onPageChange={setPage} />
      </> : (
        <section className="flex flex-col items-center gap-4 py-8 text-center">
          <Heart className="h-10 w-10 fill-primary text-foreground" aria-hidden="true" />
          <h2 className="text-xl font-semibold">Todavía no guardaste propiedades</h2>
          <p className="text-muted-foreground">Explorá el catálogo y guardá las que más te interesen.</p>
          <Button asChild><Link to="/">Explorar propiedades</Link></Button>
        </section>
      )}
    </main>
  </div>;
}
