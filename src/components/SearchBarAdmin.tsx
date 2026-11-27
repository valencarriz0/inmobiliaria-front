import { useEffect, useId, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { OPERATION_TYPES, PROPERTY_TYPES } from "../constants/property";
import { adminService } from "../services/adminService";
import type { AdminPublicationFilters, AdminUser } from "../types/admin";
import type { OperationType, PropertyType } from "../types/property";
import LocationOptionCombobox, { type LocationOption } from "./LocationOptionCombobox";
import PropertyLocationCombobox from "./PropertyLocationCombobox";
import { PublicationSearchForm, PublicationSearchInput, PublicationSearchSelect } from "./PublicationSearchControls";
import { Button } from "./ui/button";

const publisherOption = (user: AdminUser): LocationOption => ({ id: user.id, name: `${user.firstName} ${user.lastName} · ${user.email}` });

function PublisherFilter({ publisherId, onChange }: { publisherId: string; onChange: (id: string) => void }) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<LocationOption>();
  const [result, setResult] = useState<{ query: string; options: LocationOption[]; error?: string }>();
  const search = query.trim();
  const results = result?.query === search ? result : undefined;
  const loading = search.length >= 2 && !results;
  const selectedId = selected?.id;

  useEffect(() => {
    if (!publisherId || selectedId === publisherId) return;
    const controller = new AbortController();
    void adminService.users({ id: publisherId, role: "publisher", limit: "1" }, controller.signal).then(({ users }) => {
      if (!controller.signal.aborted && users[0]) setSelected(publisherOption(users[0]));
    }).catch(() => undefined);
    return () => controller.abort();
  }, [publisherId, selectedId]);

  useEffect(() => {
    if (search.length < 2) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      void adminService.users({ q: search, role: "publisher", limit: "20" }, controller.signal).then(({ users }) => {
        if (!controller.signal.aborted) setResult({ query: search, options: users.map(publisherOption) });
      }).catch(() => {
        if (!controller.signal.aborted) setResult({ query: search, options: [], error: "No se pudieron buscar publicadores. Probá de nuevo." });
      });
    }, 300);
    return () => { window.clearTimeout(timeout); controller.abort(); };
  }, [search]);

  return <LocationOptionCombobox id={id} name="publisher" label="Publicador" placeholder="Publicador"
    required={false} showLabel={false} options={results?.options ?? []} loading={loading}
    value={publisherId ? selected?.id === publisherId ? selected : { id: publisherId, name: "Publicador seleccionado" } : undefined}
    emptyMessage={search.length < 2 ? "Buscá por nombre o correo." : results?.error ?? "No encontramos publicadores."}
    inputProps={{ maxLength: 100, className: "h-12 text-sm" }} onSearch={setQuery}
    onChange={(option) => { setSelected(option); onChange(option?.id ?? ""); }} />;
}

export default function SearchBarAdmin({ text, onTextChange, filters, onChange, onClear }: {
  text: string;
  onTextChange: (text: string) => void;
  filters: Omit<AdminPublicationFilters, "q">;
  onChange: (filters: Omit<AdminPublicationFilters, "q">) => void;
  onClear: () => void;
}) {
  const advancedId = useId();
  const location = { province: "", city: "", provinceId: filters.provinceId, cityId: filters.cityId };
  const activeAdvancedCount = [filters.operationType, filters.propertyType, filters.provinceId || filters.cityId].filter(Boolean).length;
  const [expanded, setExpanded] = useState(activeAdvancedCount > 0);

  const clear = () => {
    setExpanded(false);
    onClear();
  };

  const advanced = <div id={advancedId} hidden={!expanded}>
    <div className="mt-3 grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]">
      <PropertyLocationCombobox value={location} onChange={({ provinceId, cityId }) => onChange({ ...filters, provinceId, cityId })} />
      <PublicationSearchSelect label="Categoría" emptyLabel="Todas las categorías" value={filters.operationType}
        options={Object.entries(OPERATION_TYPES) as [OperationType, string][]} onChange={(operationType) => onChange({ ...filters, operationType })} />
      <PublicationSearchSelect label="Tipo de inmueble" emptyLabel="Todos los tipos" value={filters.propertyType}
        options={Object.entries(PROPERTY_TYPES) as [PropertyType, string][]} onChange={(propertyType) => onChange({ ...filters, propertyType })} />
    </div>
  </div>;

  return <PublicationSearchForm label="Buscar publicaciones" columns="lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1.25fr)_minmax(0,.85fr)_auto_auto]"
    advanced={advanced} onClear={clear}>
    <PublicationSearchInput label="Título, dirección o ID" value={text} onChange={onTextChange} />
    <PublisherFilter publisherId={filters.publisherId} onChange={(publisherId) => onChange({ ...filters, publisherId })} />
    <PublicationSearchSelect label="Estado" emptyLabel="Todas" value={filters.status === "all" ? "" : filters.status}
      options={[["active", "Activas"], ["paused", "Pausadas"], ["deleted", "Eliminadas"]] as const} onChange={(status) => onChange({ ...filters, status: status || "all" })} />
    <Button type="button" variant="outline" className="col-span-full h-12 bg-background font-normal shadow-none lg:col-span-1" aria-expanded={expanded}
      aria-controls={advancedId} onClick={() => setExpanded(!expanded)}><SlidersHorizontal className="size-4" aria-hidden="true" /> Más filtros{activeAdvancedCount ? ` (${activeAdvancedCount})` : ""}</Button>
  </PublicationSearchForm>;
}
