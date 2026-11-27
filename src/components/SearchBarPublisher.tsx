import { OPERATION_TYPES } from "../constants/property";
import type { PublisherFilters } from "../lib/publisher-properties";
import type { OperationType } from "../types/property";
import { PublicationSearchForm, PublicationSearchInput, PublicationSearchSelect } from "./PublicationSearchControls";

export default function SearchBarPublisher({ text, onTextChange, filters, onChange, onClear }: {
  text: string;
  onTextChange: (text: string) => void;
  filters: Omit<PublisherFilters, "query">;
  onChange: (filters: Omit<PublisherFilters, "query">) => void;
  onClear: () => void;
}) {
  return <PublicationSearchForm label="Buscar mis publicaciones" columns="lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]" onClear={onClear}>
    <PublicationSearchInput label="Título o dirección" value={text} onChange={onTextChange} />
    <PublicationSearchSelect label="Estado" emptyLabel="Todas" value={filters.status === "all" ? "" : filters.status}
      options={[["active", "Activas"], ["paused", "Pausadas"]] as const} onChange={(status) => onChange({ ...filters, status: status || "all" })} />
    <PublicationSearchSelect label="Categoría" emptyLabel="Todas las categorías" value={filters.operationType ?? ""}
      options={Object.entries(OPERATION_TYPES) as [OperationType, string][]} onChange={(operationType) => onChange({ ...filters, operationType })} />
  </PublicationSearchForm>;
}
