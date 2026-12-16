import { useCallback, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useProperties } from "../hooks/use-properties";
import { readPropertySearchValues, serializePropertySearchFilters, toPropertySearchFilters, updatePropertySearchValues } from "../lib/property-search";
import type { PublicPropertySort } from "../types/public-property";
import type { PropertySearchFilters, PropertySearchValues } from "../types/property-search";
import PaginationControls from "./PaginationControls";
import PropertyList from "./PropertyList";
import SearchBar from "./SearchBar";
import { Button } from "./ui/button";
import SortControl from "./SortControl";
import RecentProperties from "./RecentProperties";
import { searchAlertService } from "../services/searchAlertService";
import { PropertyGridSkeleton } from "./LoadingSkeletons";

const sortOptions = [["newest", "Más recientes"], ["price_asc", "Precio: menor a mayor"], ["price_desc", "Precio: mayor a menor"]] as const;

export default function PropertyCatalog({ viewerId, sessionLoading = false }: { viewerId?: string; sessionLoading?: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [clearVersion, setClearVersion] = useState(0);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const values = readPropertySearchValues(searchParams);
  const filters = toPropertySearchFilters(values);
  const changePage = useCallback((page: number, replace = false) => {
    setSearchParams((params) => updatePropertySearchValues(params, { page: page === 1 ? "" : String(page) }), { replace });
  }, [setSearchParams]);
  const { data, loading: fetching, error, refresh } = useProperties(filters, changePage, viewerId, sessionLoading);
  const loading = sessionLoading || fetching;
  const { properties = [], pagination } = data ?? {};
  const changeResultsPage = (page: number) => {
    changePage(page);
    resultsHeading.current?.focus({ preventScroll: true });
    resultsHeading.current?.scrollIntoView({ block: "start", behavior: "auto" });
  };
  const updateFilters = (changes: Partial<PropertySearchValues>, replace = false) => {
    const next = updatePropertySearchValues(searchParams, { ...changes, page: "" });
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace });
  };
  const clear = () => {
    setClearVersion((version) => version + 1);
    const next = serializePropertySearchFilters({}, searchParams);
    if (next.toString() !== searchParams.toString()) setSearchParams(next);
  };
  const changeSort = (sort: PublicPropertySort) => { if (filters) setSearchParams(serializePropertySearchFilters({ ...filters, sort, page: 1 }, searchParams)); };
  const saveAlert = async (criteria: PropertySearchFilters) => {
    await searchAlertService.create({ operationType: criteria.operationType ?? null, propertyType: criteria.propertyType ?? null, provinceId: criteria.provinceId ?? null, cityId: criteria.cityId ?? null, currency: criteria.currency ?? null, minPrice: criteria.minPrice ?? null, maxPrice: criteria.maxPrice ?? null });
  };

  return <>
    <SearchBar values={values} onChange={updateFilters} onClear={clear} clearVersion={clearVersion} onCreateAlert={viewerId ? saveAlert : undefined} />
    <section aria-labelledby="property-results-title" aria-busy={loading}>
      <h2
        ref={resultsHeading}
        id="property-results-title"
        tabIndex={-1}
        className={`text-3xl font-bold mb-4 font-[family-name:var(--font-grotesk)] text-center scroll-mt-20 ${viewerId ? "max-[1099px]:scroll-mt-32" : ""}`}
      >Propiedades disponibles</h2>
      {filters === undefined ? <p role="alert" className="text-center">La búsqueda tiene filtros inválidos. Revisá los campos indicados o limpiá los filtros.</p>
        : loading && properties.length === 0 ? <PropertyGridSkeleton />
          : error ? <div className="text-center space-y-4"><p role="alert">No se pudieron cargar las propiedades.</p><Button variant="outline" onClick={refresh}>Reintentar</Button></div>
            : properties.length === 0 ? <div className="text-center space-y-4 py-8"><p role="status">No encontramos propiedades que coincidan con los filtros seleccionados.</p><Button variant="outline" onClick={clear}>Limpiar filtros</Button></div>
              : <>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <p role="status" className="text-muted-foreground">{pagination && `${pagination.total} ${pagination.total === 1 ? "propiedad encontrada" : "propiedades encontradas"}`}</p>
                  <SortControl label="Ordenar propiedades" value={filters.sort ?? "newest"} options={sortOptions} onChange={changeSort} />
                </div>
                <PropertyList properties={properties} />
                {pagination && <PaginationControls label="Paginación" page={pagination.page} totalPages={pagination.totalPages} onPageChange={changeResultsPage} />}
              </>}
    </section>
    {!sessionLoading && <RecentProperties viewerId={viewerId} />}
  </>;
}
