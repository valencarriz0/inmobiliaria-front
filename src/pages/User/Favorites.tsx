import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import HeaderUser from "../../components/HeaderUser";
import BotonVolver from "../../components/BotonVolver";
import PropertyList from "../../components/PropertyList";
import SortControl from "../../components/SortControl";
import { Button } from "../../components/ui/button";
import { useAuth } from "../../hooks/use-auth";
import { getPublicPropertyById } from "../../services/publicPropertyService";
import type { PublicPropertySummary } from "../../types/public-property";
import { PropertyGridSkeleton } from "../../components/LoadingSkeletons";

const sortOptions = [["saved", "Últimos guardados"], ["price-asc", "Menor precio"], ["price-desc", "Mayor precio"]] as const;
type FavoriteSort = typeof sortOptions[number][0];

export default function Favorites() {
  const { favoriteIds, favoritesLoading, favoritesError, refreshFavorites } = useAuth();
  const [properties, setProperties] = useState<PublicPropertySummary[]>([]);
  const [sort, setSort] = useState<FavoriteSort>("saved");
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const load = async () => {
      if (favoriteIds.length === 0) {
        setProperties([]);
        setDetailsError(null);
        setDetailsLoading(false);
        return;
      }
      setDetailsLoading(true);
      setDetailsError(null);
      const results = await Promise.allSettled(favoriteIds.map((id) => getPublicPropertyById(id, controller.signal)));
      if (!active) return;
      const loaded = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      setProperties(loaded);
      if (loaded.length === 0) setDetailsError("No se pudieron cargar tus propiedades favoritas.");
      setDetailsLoading(false);
    };
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [favoriteIds, retry]);

  const loading = favoritesLoading || detailsLoading;
  const error = favoritesError ?? detailsError;
  const sortedProperties = sort === "saved" ? properties : [...properties].sort((first, second) => {
    const byCurrency = first.currency.localeCompare(second.currency);
    const byPrice = first.price - second.price;
    return byCurrency || (sort === "price-asc" ? byPrice : -byPrice);
  });
  const showCurrencyNote = sort !== "saved" && new Set(properties.map(({ currency }) => currency)).size > 1;
  const retryLoad = () => {
    void refreshFavorites();
    setRetry((value) => value + 1);
  };

  return <div className="min-h-screen bg-background">
    <HeaderUser />
    <BotonVolver fallbackTo="/" />
    <main className="page-content space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">Mis propiedades favoritas</h1>
          <p className="text-muted-foreground">Encontrá rápidamente las propiedades que guardaste.</p>
        </div>
        {!loading && !error && properties.length > 0 && <div className="space-y-1">
          <SortControl label="Ordenar favoritos" value={sort} options={sortOptions} onChange={setSort} />
          {showCurrencyNote && <p className="text-right text-xs text-muted-foreground">Precios ordenados por moneda.</p>}
        </div>}
      </div>
      {loading ? <PropertyGridSkeleton label="Cargando favoritos..." /> : error ? <div className="space-y-3">
        <p role="alert">{error}</p><Button variant="outline" onClick={retryLoad}>Reintentar</Button>
      </div> : properties.length > 0 ? <PropertyList properties={sortedProperties} /> : (
        <section className="flex flex-col items-center gap-4 py-8 text-center">
          <Heart className="h-10 w-10 fill-primary text-foreground" aria-hidden="true" />
          <h2 className="text-xl font-semibold">{favoriteIds.length ? "Tus favoritos no están disponibles por el momento" : "Todavía no guardaste propiedades"}</h2>
          <p className="text-muted-foreground">Explorá el catálogo y guardá las que más te interesen.</p>
          <Button asChild><Link to="/">Explorar propiedades</Link></Button>
        </section>
      )}
    </main>
  </div>;
}
