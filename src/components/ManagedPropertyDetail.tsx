import { ArrowRight, MapPin, Navigation } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { OPERATION_TYPES, PUBLICATION_STATUSES } from "../constants/property";
import { formatCharacteristics, formatLocation, formatPrice } from "../lib/formatters";
import { hasValidCoordinates } from "../lib/geocoding";
import type { PublicationActivity, PublisherProperty } from "../types/publisher-property";
import BotonVolver from "./BotonVolver";
import ExpandablePropertyDescription from "./ExpandablePropertyDescription";
import HeaderUser from "./HeaderUser";
import PropertyGallery from "./PropertyGallery";
import PropertyMap from "./maps/PropertyMap";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Skeleton, SkeletonStatus } from "./ui/skeleton";

interface ManagedPropertyDetailProps {
  property: PublisherProperty;
  backTo: string;
  statisticsTo: string;
  activity?: PublicationActivity | "loading";
  publisher?: { name: string; agencyName?: string };
  expandableDescription?: boolean;
  belowDescription?: ReactNode;
  children: ReactNode;
}

const descriptionClassName = "whitespace-pre-wrap break-words leading-relaxed text-muted-foreground";

export default function ManagedPropertyDetail({
  property, backTo, statisticsTo, activity, publisher, expandableDescription, belowDescription, children,
}: ManagedPropertyDetailProps) {
  const { location, latitude, longitude } = property;
  const locationName = formatLocation(location);
  const fullAddress = [location.street, location.number, locationName].filter(Boolean).join(", ");
  const operationColor = property.operationType === "rent" ? "bg-primary"
    : property.operationType === "sale" ? "bg-secondary" : "bg-tertiary";
  const counts = activity === "loading" ? undefined : activity;
  const views = counts?.views ?? 0;
  const consultations = counts?.consultations ?? 0;
  const totalInteractions = views + consultations;
  const viewsShare = totalInteractions > 0 ? Math.round((views / totalInteractions) * 100) : 0;
  const consultationRate = views > 0 ? Math.round((consultations / views) * 100) : 0;
  const metrics = [
    ["Vistas", counts?.views ?? "—", "bg-primary"],
    ["Consultas", counts?.consultations ?? "—", "bg-accent/45"],
    ["Estado", PUBLICATION_STATUSES[property.publicationStatus] ?? "Sin estado", "bg-muted-foreground"],
    ["Tasa de consulta", counts ? `${consultationRate}%` : "—", "bg-accent"],
  ] as const;

  return (
    <div className="min-h-screen bg-background">
      <HeaderUser />
      <BotonVolver to={backTo} />
      <main className="page-content grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <div>
            <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
              <h1 className="min-w-0 break-words text-3xl font-bold">{property.title}</h1>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold text-primary-foreground ${operationColor}`}>
                {OPERATION_TYPES[property.operationType]}
              </span>
            </div>
            <p className="mt-2 flex items-center gap-1 text-muted-foreground">
              <MapPin className="size-4 shrink-0" aria-hidden="true" />{locationName || "Ubicación no informada"}
            </p>
          </div>

          <PropertyGallery property={property} />

          <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
            <div className="flex flex-wrap gap-3 text-sm">
              {formatCharacteristics(property).map((item) => (
                <span key={item} className="rounded-full bg-tertiary px-3 py-1 text-tertiary-foreground">{item}</span>
              ))}
            </div>
            <strong className="text-3xl font-bold text-foreground">{formatPrice(property.price, property.currency)}</strong>
          </div>

          <section>
            <h2 className="mb-2 text-xl font-semibold">Descripción</h2>
            {expandableDescription ? (
              <ExpandablePropertyDescription description={property.description} className={descriptionClassName} />
            ) : <p className={descriptionClassName}>{property.description}</p>}
          </section>

          {belowDescription}
        </div>

        <aside className="min-w-0 space-y-6">
          <Card className="gap-0 overflow-hidden rounded-2xl border-border/80 bg-background py-0 shadow-md">
            <CardHeader className="flex flex-wrap items-center justify-between gap-3 px-5 py-5">
              <div>
                <CardTitle className="text-lg">Actividad de la publicación</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">Interacciones registradas</p>
              </div>
              <Link to={statisticsTo} className="group inline-flex items-center gap-1 text-sm font-semibold text-foreground">
                Ver estadísticas
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              {activity === "loading" ? (
                <SkeletonStatus label="Cargando actividad de la publicación..." className="space-y-5">
                  <Skeleton className="h-3 w-full rounded-full" />
                  <div className="grid grid-cols-2 gap-4">{[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-5 w-full" />)}</div>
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
                  ) : <p className="text-sm text-muted-foreground">La actividad de esta publicación no está disponible.</p>}
                  <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
                    {metrics.map(([label, value, color]) => (
                      <div key={label} className="flex min-w-0 items-center justify-between gap-2">
                        <dt className="flex items-center gap-2 text-muted-foreground">
                          <span className={`size-2.5 shrink-0 rounded-full ${color}`} aria-hidden="true" />{label}
                        </dt>
                        <dd className="font-semibold tabular-nums">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
              {publisher && (
                <div className="mt-5 border-t border-border pt-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Publicador</p>
                  <p className="mt-1 break-words font-semibold">{publisher.name}</p>
                  {publisher.agencyName && <p className="break-words text-sm text-muted-foreground">{publisher.agencyName}</p>}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="gap-0 overflow-hidden bg-background py-0 shadow-md">
            {hasValidCoordinates(latitude, longitude) ? (
              <PropertyMap latitude={latitude} longitude={longitude} displayName={locationName} className="h-[21rem] rounded-none" />
            ) : (
              <div className="grid h-56 place-items-center bg-muted px-6 text-center">
                <div>
                  <MapPin className="mx-auto mb-3 size-8 text-foreground" aria-hidden="true" />
                  <p className="text-sm text-muted-foreground">La ubicación exacta todavía no está disponible.</p>
                </div>
              </div>
            )}
            <CardContent className="flex items-center gap-3 px-5 py-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-foreground">
                <Navigation className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Dirección</p>
                <p className="break-words text-sm font-semibold">{fullAddress || "Ubicación no informada"}</p>
              </div>
            </CardContent>
          </Card>
          {children}
        </aside>
      </main>
    </div>
  );
}
