import { ArrowRight, ChevronDown, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { consultationService } from "../services/consultationService";
import { notificationService } from "../services/notificationService";
import type { Consultation } from "../types/consultation";
import ConsultationCard from "./ConsultationCard";
import { Button } from "./ui/button";
import { Skeleton, SkeletonStatus } from "./ui/skeleton";

export default function PropertyConsultations({ propertyId }: { propertyId: string }) {
  const [result, setResult] = useState<Consultation[] | "error">();
  const [attempt, setAttempt] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(() => new Map<string, string>());
  const [markingIds, setMarkingIds] = useState(() => new Set<string>());

  useEffect(() => {
    const controller = new AbortController();
    void consultationService.publisher(propertyId, controller.signal).then((consultations) => {
      if (!controller.signal.aborted) setResult(consultations);
    }).catch(() => {
      if (!controller.signal.aborted) setResult("error");
    });
    return () => controller.abort();
  }, [propertyId, attempt]);

  useEffect(() => {
    let controller: AbortController;
    const loadNotifications = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      void notificationService.list(signal).then(({ notifications }) => {
        if (signal.aborted) return;
        const unread = new Map<string, string>();
        for (const notification of notifications) {
          if (notification.type === "new_consultation" && notification.consultationId && !notification.readAt) {
            unread.set(notification.consultationId, notification.id);
          }
        }
        setUnreadNotifications(unread);
      }).catch(() => undefined);
    };
    loadNotifications();
    window.addEventListener("inmuconnect:notifications-updated", loadNotifications);
    return () => {
      controller.abort();
      window.removeEventListener("inmuconnect:notifications-updated", loadNotifications);
    };
  }, []);

  const markConsultationSeen = async (consultationId: string) => {
    const notificationId = unreadNotifications.get(consultationId);
    if (!notificationId || markingIds.has(consultationId)) return;

    setMarkingIds((current) => new Set(current).add(consultationId));
    try {
      await notificationService.read(notificationId);
      setUnreadNotifications((current) => {
        const unread = new Map(current);
        unread.delete(consultationId);
        return unread;
      });
      window.dispatchEvent(new Event("inmuconnect:notifications-updated"));
      toast.success("Consulta marcada como vista.");
    } catch {
      toast.error("No se pudo marcar la consulta como vista. Volvé a intentarlo.");
    } finally {
      setMarkingIds((current) => {
        const pending = new Set(current);
        pending.delete(consultationId);
        return pending;
      });
    }
  };

  const count = Array.isArray(result) ? result.length : undefined;

  return (
    <section aria-label="Consultas de la propiedad" className="overflow-hidden rounded-xl border bg-card text-card-foreground">
      <details open className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-3">
            <MessageCircle className="size-5 shrink-0" aria-hidden="true" />
            Consultas recibidas{count !== undefined ? ` (${count})` : ""}
          </span>
          <ChevronDown className="size-5 shrink-0 group-open:rotate-180" aria-hidden="true" />
        </summary>

        <div className="border-t">
          {result === undefined ? (
            <SkeletonStatus label="Cargando consultas recibidas..." className="flex items-center gap-3 px-4 py-4 sm:px-5">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="w-full max-w-64 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-full" />
              </div>
            </SkeletonStatus>
          ) : result === "error" ? (
            <div className="flex flex-wrap items-center gap-x-3 px-4 py-3 text-sm sm:px-5">
              <p role="alert">No se pudieron cargar las consultas recibidas.</p>
              <Button type="button" variant="link" className="px-0" onClick={() => {
                setResult(undefined);
                setAttempt((current) => current + 1);
              }}>Reintentar</Button>
            </div>
          ) : result.length === 0 ? (
            <p className="px-4 py-4 text-sm text-muted-foreground sm:px-5">Todavía no recibiste consultas sobre esta propiedad.</p>
          ) : (
            <ul className="grid gap-2.5 px-4 py-3 sm:px-5">
              {result.slice(0, 3).map((consultation) => (
                <li key={consultation.id} className="min-w-0">
                  <ConsultationCard
                    consultation={consultation}
                    variant="property"
                    isNew={unreadNotifications.has(consultation.id)}
                    markingSeen={markingIds.has(consultation.id)}
                    onMarkSeen={() => void markConsultationSeen(consultation.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>

      <div className="flex justify-end border-t px-4 py-2 sm:px-5">
        <Button asChild variant="link" size="sm">
          <Link to="/dashboard?tab=consultations">Ver todas las consultas <ArrowRight aria-hidden="true" /></Link>
        </Button>
      </div>
    </section>
  );
}
