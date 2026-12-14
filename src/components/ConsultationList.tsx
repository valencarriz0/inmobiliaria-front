import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { useLiveSearchText } from "../hooks/use-live-search-text";
import { useMarkConsultationSeen } from "../hooks/use-mark-consultation-seen";
import { useNotificationRefresh } from "../hooks/use-notification-refresh";
import { usePageRequest } from "../hooks/use-page-request";
import { consultationService, type ConsultationSort } from "../services/consultationService";
import type { Pagination } from "../types/pagination";
import PaginationControls from "./PaginationControls";
import type { Consultation } from "../types/consultation";
import ConsultationCard from "./ConsultationCard";
import { CardListSkeleton } from "./LoadingSkeletons";
import { SearchTextInput } from "./SearchTextInput";
import SortControl from "./SortControl";
import { Button } from "./ui/button";

interface ConsultationPage {
  consultations: Consultation[];
  pagination: Pagination;
  unreadCount?: number;
  propertyUnreadCount?: number;
  propertyTitle?: string;
}

const dateSortOptions = [["recent", "Más recientes"], ["oldest", "Más antiguas"]] as const;
const sentSortOptions = [...dateSortOptions, ["property", "Propiedad de A a Z"]] as const;
const receivedSortOptions = [...dateSortOptions, ["new", "Nuevas primero"]] as const;

function EmptyConsultations({ publisher, emptyMessage = "Todavía no recibiste consultas." }: { publisher: boolean; emptyMessage?: string }) {
  if (publisher) return <div className="publisher-empty-state">
    <MessageCircle size={22} aria-hidden="true" />
    <span>{emptyMessage}</span>
  </div>;

  return <div className="publisher-empty-state user-consultations-empty">
    <MessageCircle size={24} aria-hidden="true" />
    <h2>Todavía no realizaste consultas</h2>
    <p>Explorá las propiedades y contactá al publicador de la que te interese.</p>
    <Button asChild className="mt-1.5"><Link to="/">Explorar propiedades</Link></Button>
  </div>;
}

export default function ConsultationList({
  publisher = false, propertyId, onUnreadCountChange, heading,
}: {
  publisher?: boolean;
  propertyId?: string;
  onUnreadCountChange?: (count: number) => void;
  heading?: (summary: Pick<ConsultationPage, "propertyTitle" | "propertyUnreadCount" | "unreadCount">) => ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ConsultationSort>("recent");
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const applyQuery = useCallback((value: string) => {
    setQuery(value.slice(0, 200));
    setPage(1);
  }, []);
  const search = useLiveSearchText(query, applyQuery);
  const load = useCallback((signal: AbortSignal): Promise<ConsultationPage> => {
    const filters = { page, q: query, sort };
    return publisher ? consultationService.publisher({ ...filters, propertyId }, signal) : consultationService.mine(filters, signal);
  }, [page, propertyId, publisher, query, sort]);
  const { data, previousData, loading, error, refresh } = usePageRequest(load, {
    page, onPageChange: setPage,
    errorMessage: publisher ? "No se pudieron cargar las consultas recibidas." : "No se pudieron cargar tus consultas.",
  });
  const { mark, markingIds } = useMarkConsultationSeen();
  useNotificationRefresh(refresh, { enabled: publisher, poll: true });

  useEffect(() => {
    if (data?.unreadCount !== undefined) onUnreadCountChange?.(data.unreadCount);
  }, [data?.unreadCount, onUnreadCountChange]);

  const direction = publisher ? "recibidas" : "enviadas";
  const clearSearch = () => {
    search.reset();
    applyQuery("");
    inputRef.current?.focus();
  };

  const markSeen = async (id: string) => {
    setActionError("");
    try {
      await mark(id);
    } catch {
      setActionError("No se pudo marcar la consulta como vista.");
    }
  };

  return <>
    {heading?.(data ?? previousData ?? {})}
    {actionError && <p role="alert" className="publisher-inline-error">{actionError}</p>}
    {(previousData?.pagination.total || search.text || query || (loading && previousData)) ? (
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div role="search" aria-label={`Consultas ${direction}`} className="min-w-0 flex-[1_1_28rem]">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="w-full sm:max-w-md">
              <SearchTextInput
                ref={inputRef}
                label={`Buscar consultas ${direction}`}
                placeholder={publisher ? "Propiedad, nombre, correo o mensaje" : "Propiedad, ubicación o mensaje"}
                value={search.text}
                onChange={(value) => search.setText(value.slice(0, 200))}
              />
            </div>
            {search.text && <Button type="button" variant="outline" className="h-12 self-start" onClick={clearSearch}>Limpiar búsqueda</Button>}
          </div>
          {query && data && <p role="status" className="mt-2 text-sm text-muted-foreground">
            {data.pagination.total} {data.pagination.total === 1 ? "consulta encontrada" : "consultas encontradas"}
          </p>}
        </div>
        <div className="ml-auto sm:mt-1">
          <SortControl label={`Ordenar consultas ${direction}`} value={sort} options={publisher ? receivedSortOptions : sentSortOptions} onChange={(value) => { setSort(value); setPage(1); }} />
        </div>
      </div>
    ) : null}
    <div className="grid content-start gap-4">
      {loading ? <CardListSkeleton label="Cargando consultas..." /> : error ? (
        <div className="publisher-empty-state publisher-consultation-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={refresh}>Reintentar</button>
        </div>
      ) : data?.consultations.length ? data.consultations.map((consultation) => (
        <ConsultationCard
          key={consultation.id}
          consultation={consultation}
          publisher={publisher}
          isNew={Boolean(consultation.unreadNotificationId)}
          markingSeen={markingIds.has(consultation.unreadNotificationId ?? "")}
          onMarkSeen={() => { if (consultation.unreadNotificationId) void markSeen(consultation.unreadNotificationId); }}
        />
      )) : query ? (
        <p className="publisher-empty-state" role="status">No encontramos consultas que coincidan con la búsqueda.</p>
      ) : <EmptyConsultations publisher={publisher} emptyMessage={propertyId ? "Todavía no recibiste consultas sobre esta propiedad." : undefined} />}
    </div>
    {data && <PaginationControls label={`Paginación de consultas ${direction}`} page={page} totalPages={data.pagination.totalPages} onPageChange={setPage} />}
  </>;
}
