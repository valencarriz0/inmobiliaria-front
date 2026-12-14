import { ArrowRight, ArrowUpRight, ImageIcon, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { OPERATION_TYPES, PROPERTY_TYPES, PUBLICATION_STATUSES } from "../constants/property";
import { formatArea, formatLocation, formatPrice } from "../lib/formatters";
import type { PublicationActivity, PublisherProperty } from "../types/publisher-property";
import BotonVolver from "./BotonVolver";
import HeaderUser from "./HeaderUser";
import PropertyShareButton from "./PropertyShareButton";
import { Button } from "./ui/button";
import { neutralButtonHover } from "./ui/button-variants";
import { Card, CardContent, CardHeader } from "./ui/card";
import { Skeleton, SkeletonStatus } from "./ui/skeleton";
import "../pages/Publisher/HomePublisher.css";

interface ManagedPropertyDetailProps {
  property: PublisherProperty;
  backTo?: string;
  backFallbackTo?: string;
  statisticsTo: string;
  activity?: PublicationActivity | "loading";
  publisher?: { name: string; agencyName?: string };
  activityPanels: ReactNode;
  actions: ReactNode;
  actionsBusy?: boolean;
  actionFeedback?: ReactNode;
}

const updatedDateFormat = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeZone: "America/Argentina/Buenos_Aires",
});
const panelClass = "gap-0 rounded-[var(--tab-card-radius)] border-border bg-background p-4 shadow-[0_3px_14px_rgba(23,23,23,0.04)] sm:p-6";

export default function ManagedPropertyDetail({
  property, backTo, backFallbackTo, statisticsTo, activity, publisher, activityPanels, actions, actionsBusy, actionFeedback,
}: ManagedPropertyDetailProps) {
  const { location, publicationStatus } = property;
  const street = [location.street, location.number].filter(Boolean).join(" ");
  const address = [street, formatLocation(location)].filter(Boolean).join(", ");
  const updatedAt = Date.parse(property.updatedAt);
  const statusLabel = PUBLICATION_STATUSES[publicationStatus] ?? "Sin estado";
  const cover = property.images[0];

  const counts = activity === "loading" ? undefined : activity;
  const views = counts?.views ?? 0;
  const consultations = counts?.consultations ?? 0;
  const totalInteractions = views + consultations;
  const viewsShare = totalInteractions > 0 ? Math.round((views / totalInteractions) * 100) : 0;
  const consultationRate = views > 0 ? Math.round((consultations / views) * 100) : 0;
  const metrics = [
    ["Vistas", counts?.views ?? "—", "bg-primary"],
    ["Consultas", counts?.consultations ?? "—", "bg-accent/45"],
    ["Estado", statusLabel, "bg-muted-foreground"],
    ["Tasa de consulta", counts ? `${consultationRate}%` : "—", "bg-accent"],
  ] as const;

  return (
    <div className="min-h-screen bg-background">
      <HeaderUser />
      <BotonVolver to={backTo} fallbackTo={backFallbackTo} />
      <main className="page-content grid gap-4">
        <Card className={panelClass}>
          <header className="flex items-start gap-3 sm:gap-4">
            <div className="grid h-16 w-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-accent text-accent-foreground sm:h-24 sm:w-36">
              {cover ? <img src={cover} alt={`Imagen de ${property.title}`} className="size-full object-cover" />
                : <ImageIcon className="size-5" aria-hidden="true" />}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-grotesk text-xl leading-tight font-semibold tracking-tight wrap-anywhere sm:text-2xl">{property.title}</h1>
              <p className="mt-1 flex items-start gap-1.5 text-xs text-foreground/70 sm:text-sm">
                <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 wrap-anywhere">{address || "Ubicación no informada"}</span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <strong className="font-grotesk text-lg leading-tight font-semibold tabular-nums sm:text-xl">{formatPrice(property.price, property.currency)}</strong>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`publisher-status is-${publicationStatus} ${publicationStatus === "deleted" ? "bg-muted text-muted-foreground" : ""}`}>{statusLabel}</span>
                  <span className={`publisher-operation-badge is-${property.operationType}`}>{OPERATION_TYPES[property.operationType]}</span>
                </div>
              </div>
            </div>
          </header>

          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-3 sm:grid-cols-4">
            <div>
              <dt className="text-xs text-foreground/70">Tipo</dt>
              <dd className="mt-0.5 text-sm font-medium">{PROPERTY_TYPES[property.propertyType]}</dd>
            </div>
            <div>
              <dt className="text-xs text-foreground/70">Superficie</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums">{formatArea(property.totalArea)}</dd>
            </div>
            {property.propertyType !== "land" && <div>
              <dt className="text-xs text-foreground/70">Ambientes</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums">{property.rooms}</dd>
            </div>}
            {publisher ? (
              <div>
                <dt className="text-xs text-foreground/70">Publicador</dt>
                <dd className="mt-0.5 text-sm font-medium wrap-anywhere">
                  <span>{publisher.name}</span>
                  {publisher.agencyName && <span className="block text-xs font-normal text-foreground/70">{publisher.agencyName}</span>}
                </dd>
              </div>
            ) : (
              <div>
                <dt className="text-xs text-foreground/70">Actualizada</dt>
                <dd className="mt-0.5 text-sm font-medium">
                  {Number.isFinite(updatedAt)
                    ? <time dateTime={property.updatedAt}>{updatedDateFormat.format(updatedAt)}</time>
                    : "—"}
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-4" aria-busy={actionsBusy}>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {publicationStatus === "active" ? <>
                <PropertyShareButton property={property} />
                <Button asChild variant="outline" size="sm" className={neutralButtonHover}>
                  <Link to={`/detail/${encodeURIComponent(property.id)}`}>
                    Ver en el catálogo <ArrowUpRight aria-hidden="true" />
                  </Link>
                </Button>
              </> : <span className="text-sm text-foreground/70">Fuera del catálogo</span>}
              {actions}
            </div>
            {actionFeedback}
          </div>
        </Card>

        <Card className={panelClass}>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2 px-0">
            <h2 className="font-grotesk text-lg leading-tight font-semibold tracking-tight">Actividad de la publicación</h2>
            <Button asChild variant="ghost" size="sm" className={neutralButtonHover}>
              <Link to={statisticsTo}>Ver estadísticas <ArrowRight aria-hidden="true" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="mt-3 px-0">
            {activity === "loading" ? (
              <SkeletonStatus label="Cargando actividad de la publicación..." className="space-y-4">
                <Skeleton className="h-3 w-full rounded-full" />
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-5 w-full" />)}
                </div>
              </SkeletonStatus>
            ) : (
              <>
                {counts ? (
                  <div
                    className="flex h-3 overflow-hidden rounded-full bg-muted"
                    role="img"
                    aria-label={totalInteractions > 0 ? `${views} vistas y ${consultations} consultas registradas` : "Sin interacciones registradas"}
                  >
                    {totalInteractions > 0 && (
                      <>
                        <span className="h-full bg-primary" style={{ width: `${viewsShare}%` }} />
                        <span className="h-full bg-accent/45" style={{ width: `${100 - viewsShare}%` }} />
                      </>
                    )}
                  </div>
                ) : <p className="text-sm text-foreground/70">La actividad de esta publicación no está disponible.</p>}
                <dl className="mt-4 grid gap-x-6 gap-y-3 text-sm min-[420px]:grid-cols-2 lg:grid-cols-4">
                  {metrics.map(([label, value, color]) => (
                    <div key={label} className="flex min-w-0 items-center justify-between gap-2">
                      <dt className="flex min-w-0 items-center gap-2 text-foreground/70">
                        <span className={`size-2.5 shrink-0 rounded-full ${color}`} aria-hidden="true" />{label}
                      </dt>
                      <dd className="font-semibold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
          </CardContent>
        </Card>

        {activityPanels}
      </main>
    </div>
  );
}
