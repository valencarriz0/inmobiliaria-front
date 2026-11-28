import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { filterConsultations } from "../lib/consultation";
import type { Consultation } from "../types/consultation";
import ConsultationCard from "./ConsultationCard";
import { CardListSkeleton } from "./LoadingSkeletons";
import { SearchTextInput } from "./SearchTextInput";
import { Button } from "./ui/button";

type ConsultationListProps = {
  consultations: readonly Consultation[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  publisher?: boolean;
  newConsultationIds?: ReadonlySet<string>;
  onMarkSeen?: (consultationId: string) => void;
};

function EmptyConsultations({ publisher }: { publisher: boolean }) {
  if (publisher) return <div className="publisher-empty-state">
    <MessageCircle size={22} aria-hidden="true" />
    <span>Todavía no recibiste consultas.</span>
  </div>;

  return <div className="publisher-empty-state user-consultations-empty">
    <MessageCircle size={24} aria-hidden="true" />
    <h2>Todavía no realizaste consultas</h2>
    <p>Explorá las propiedades y contactá al publicador de la que te interese.</p>
    <Button asChild className="mt-1.5"><Link to="/">Explorar propiedades</Link></Button>
  </div>;
}

export default function ConsultationList({
  consultations, loading, error, onRetry, publisher = false, newConsultationIds, onMarkSeen,
}: ConsultationListProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const matches = useMemo(() => filterConsultations(consultations, query, publisher), [consultations, query, publisher]);
  const direction = publisher ? "recibidas" : "enviadas";
  const clearSearch = () => {
    setQuery("");
    inputRef.current?.focus();
  };

  return <>
    {!loading && !error && consultations.length > 0 && (
      <div role="search" aria-label={`Consultas ${direction}`} className="mb-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="w-full sm:max-w-md">
            <SearchTextInput
              ref={inputRef}
              label={`Buscar consultas ${direction}`}
              placeholder={publisher ? "Propiedad, nombre, correo o mensaje" : "Propiedad, ubicación o mensaje"}
              value={query}
              onChange={setQuery}
            />
          </div>
          {query && <Button type="button" variant="outline" className="h-12 self-start" onClick={clearSearch}>Limpiar búsqueda</Button>}
        </div>
        {query.trim() && matches.length > 0 && (
          <p role="status" className="mt-2 text-sm text-muted-foreground">{matches.length} de {consultations.length} consultas</p>
        )}
      </div>
    )}
    <div className="publisher-consultation-list publisher-consultation-grid">
      {loading ? <CardListSkeleton label="Cargando consultas..." variant="consultations" /> : error ? (
        <div className="publisher-empty-state publisher-consultation-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={onRetry}>Reintentar</button>
        </div>
      ) : matches.length ? matches.map((consultation) => (
        <ConsultationCard
          key={consultation.id}
          consultation={consultation}
          publisher={publisher}
          isNew={newConsultationIds?.has(consultation.id)}
          onMarkSeen={onMarkSeen && (() => onMarkSeen(consultation.id))}
        />
      )) : consultations.length ? (
        <p className="publisher-empty-state" role="status">No encontramos consultas que coincidan con la búsqueda.</p>
      ) : <EmptyConsultations publisher={publisher} />}
    </div>
  </>;
}
