import { ArrowRight, ChevronRight, MessageCircle } from "lucide-react";
import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { consultationService } from "../services/consultationService";
import { useMarkConsultationSeen } from "../hooks/use-mark-consultation-seen";
import { useNotificationRefresh } from "../hooks/use-notification-refresh";
import { usePageRequest } from "../hooks/use-page-request";
import ConsultationCard from "./ConsultationCard";
import PaginationControls from "./PaginationControls";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Skeleton, SkeletonStatus } from "./ui/skeleton";

const pageSize = 3;

export default function PropertyConsultations({ propertyId }: { propertyId: string }) {
  const [page, setPage] = useState(1);
  const load = useCallback((signal: AbortSignal) => consultationService.publisher({ propertyId, page, limit: pageSize }, signal), [propertyId, page]);
  const { data, previousData, loading, error, refresh } = usePageRequest(load, {
    page, onPageChange: setPage, errorMessage: "No se pudieron cargar las consultas recibidas.",
  });
  useNotificationRefresh(refresh);
  const { mark, markingIds } = useMarkConsultationSeen();

  const markConsultationSeen = async (id: string) => {
    try {
      await mark(id);
      toast.success("Consulta marcada como vista.");
    } catch {
      toast.error("No se pudo marcar la consulta como vista. Volvé a intentarlo.");
    }
  };

  const count = (data ?? previousData)?.pagination.total;
  const consultationsPath = `/dashboard?${new URLSearchParams({ tab: "consultations", propertyId })}`;

  return (
    <Card role="region" aria-label="Consultas de la propiedad" className="gap-0 overflow-hidden rounded-[var(--tab-card-radius)] border-border bg-background py-0 shadow-[0_3px_14px_rgba(23,23,23,0.04)]">
      <details className="group">
        <Button asChild variant="ghost" className="h-auto w-full justify-start gap-3 rounded-none px-4 py-4 text-left hover:bg-muted focus-visible:ring-inset sm:px-6">
          <summary className="list-none [&::-webkit-details-marker]:hidden">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
              <MessageCircle className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="font-grotesk text-lg leading-tight font-semibold tracking-tight whitespace-normal">
              Consultas recibidas{count !== undefined ? ` (${count})` : ""}
            </span>
            <ChevronRight className="ml-auto text-foreground/60 group-open:rotate-90" aria-hidden="true" />
          </summary>
        </Button>

        <div className="border-t">
          {loading ? (
            <SkeletonStatus label="Cargando consultas recibidas..." className="flex items-center gap-3 px-4 py-4 sm:px-6">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="w-full max-w-64 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-full" />
              </div>
            </SkeletonStatus>
          ) : error ? (
            <div className="flex flex-wrap items-center gap-x-3 px-4 py-3 text-sm sm:px-6">
              <p role="alert">{error}</p>
              <Button type="button" variant="link" className="px-0" onClick={refresh}>Reintentar</Button>
            </div>
          ) : !data?.consultations.length ? (
            <p className="px-4 py-4 text-sm text-foreground/70 sm:px-6">Todavía no recibiste consultas sobre esta propiedad.</p>
          ) : (
            <div className="px-4 py-3 sm:px-6">
              <ul className="grid gap-2.5">
                {data.consultations.map((consultation) => (
                  <li key={consultation.id} className="min-w-0">
                    <ConsultationCard
                      consultation={consultation}
                      variant="property"
                      isNew={Boolean(consultation.unreadNotificationId)}
                      markingSeen={markingIds.has(consultation.unreadNotificationId ?? "")}
                      onMarkSeen={() => { if (consultation.unreadNotificationId) void markConsultationSeen(consultation.unreadNotificationId); }}
                    />
                  </li>
                ))}
              </ul>
              <PaginationControls
                label="Paginación de consultas de la propiedad"
                page={page}
                totalPages={data.pagination.totalPages}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>

        <div className="flex justify-end border-t px-4 py-2 sm:px-6">
          <Button asChild variant="link" size="sm">
            <Link to={consultationsPath}>Ver todas las consultas <ArrowRight aria-hidden="true" /></Link>
          </Button>
        </div>
      </details>
    </Card>
  );
}
